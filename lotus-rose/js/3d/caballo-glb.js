/*
  Modelo opcional del caballo (modelos/caballo.glb). Solo se importa con caballo3D: true.
  La silueta dibujada se ve siempre primero: el modelo la sustituye cuando ya hay un fotograma.

  Un solo contexto WebGL: se pinta en un lienzo aparte y se copia a un lienzo 2D en cada hueco
  [data-caballo], así el recorrido y el encuadre son los mismos que con el dibujo.
*/
import { THREE } from './comun.js';
import { GLTFLoader } from '../../vendor/three/0.188.0/examples/jsm/loaders/GLTFLoader.mjs';
import { LIENZO } from '../caballo/trazos.js';
import { quieto, alCambiarMovimiento } from '../estado.js';

const RUTA = new URL('../../modelos/caballo.glb', import.meta.url).href;
const PESO_MAXIMO = 1000000; // bytes
const ESPERA = 10000; // ms
const HOLGURA = 0.88; // parte del encuadre que ocupa el modelo
const SUELO = (LIENZO.alto - 362) / LIENZO.alto; // el mismo suelo que el dibujo

async function descargar() {
  const corte = new AbortController();
  const reloj = window.setTimeout(() => corte.abort(), ESPERA);
  try {
    const respuesta = await window.fetch(RUTA, { signal: corte.signal });
    if (!respuesta.ok) throw new Error('no se encontró el archivo');
    const bytes = await respuesta.arrayBuffer();
    if (bytes.byteLength > PESO_MAXIMO) throw new Error('pesa más de 1 MB');
    return bytes;
  } catch (error) {
    throw error.name === 'AbortError' ? new Error('tardó más de 10 segundos') : error;
  } finally {
    window.clearTimeout(reloj);
  }
}

async function leer(bytes) {
  try {
    return await new GLTFLoader().parseAsync(bytes, '');
  } catch (error) {
    throw new Error('el archivo no es un GLB que se pueda leer');
  }
}

/* Perla mate en tres tonos (dirección, sección 5): un solo material para todo el modelo. */
function vestir(modelo) {
  const tonos = new THREE.DataTexture(new Uint8Array([70, 160, 255]), 3, 1, THREE.RedFormat);
  tonos.needsUpdate = true;
  const perla = new THREE.MeshToonMaterial({ color: 0xfbf7f4, gradientMap: tonos });
  modelo.traverse((nodo) => {
    if (!nodo.isMesh) return;
    [].concat(nodo.material).forEach((m) => m.dispose());
    nodo.material = perla;
  });
}

/* Vista de lado, mirando a la izquierda: glTF mira hacia +Z por convención. */
function encuadrar(modelo) {
  modelo.rotation.y = -Math.PI / 2;
  modelo.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(modelo);
  if (caja.isEmpty()) throw new Error('el modelo no tiene ninguna malla');
  const medida = caja.getSize(new THREE.Vector3());
  const centro = caja.getCenter(new THREE.Vector3());
  const proporcion = LIENZO.ancho / LIENZO.alto;
  const ancho = Math.max(medida.x, medida.y * proporcion) / HOLGURA;
  const alto = ancho / proporcion;
  const abajo = caja.min.y - alto * SUELO - centro.y;
  const camara = new THREE.OrthographicCamera(-ancho / 2, ancho / 2, abajo + alto, abajo, 0, medida.z + 2);
  camara.position.set(centro.x, centro.y, caja.max.z + 1);
  return camara;
}

export async function ponerModelo() {
  const huecos = Array.from(document.querySelectorAll('[data-caballo]'));
  const gltf = await leer(await descargar());

  const escena = new THREE.Scene();
  vestir(gltf.scene);
  const camara = encuadrar(gltf.scene);
  const sol = new THREE.DirectionalLight(0xfff1e0, 2);
  sol.position.set(-1, 2, 1.5);
  escena.add(gltf.scene, new THREE.AmbientLight(0xb9a2db, 1.6), sol);

  /* De momento solo el reposo: paso y galope se conectan cuando se apruebe la animación. */
  const mezclador = new THREE.AnimationMixer(gltf.scene);
  const reposo = THREE.AnimationClip.findByName(gltf.animations, 'reposo');
  if (reposo) mezclador.clipAction(reposo).play();

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(1);
  const densidad = Math.min(window.devicePixelRatio || 1, 1.5);
  const copias = huecos.map((hueco) => {
    const lienzo = document.createElement('canvas');
    lienzo.className = 'caballo-modelo';
    lienzo.setAttribute('aria-hidden', 'true');
    return { hueco, lienzo, aLaVista: true };
  });

  let anterior = 0;
  let corriendo = false;
  let destruido = false;
  let vigia = null;

  function dibujar() {
    const conSitio = copias.filter((c) => c.hueco.offsetHeight > 0 && c.aLaVista);
    if (!conSitio.length) return;
    const alto = Math.round(Math.max(...conSitio.map((c) => c.hueco.offsetHeight)) * densidad);
    const ancho = Math.round((alto * LIENZO.ancho) / LIENZO.alto);
    if (renderer.domElement.width !== ancho || renderer.domElement.height !== alto) renderer.setSize(ancho, alto, false);
    renderer.render(escena, camara);
    conSitio.forEach(({ hueco, lienzo }) => {
      const w = Math.round(hueco.offsetWidth * densidad);
      const h = Math.round(hueco.offsetHeight * densidad);
      if (lienzo.width !== w || lienzo.height !== h) {
        lienzo.width = w;
        lienzo.height = h;
      }
      const g = lienzo.getContext('2d');
      g.clearRect(0, 0, w, h);
      g.drawImage(renderer.domElement, 0, 0, w, h);
    });
  }

  function cuadro(ahora) {
    mezclador.update(anterior ? Math.min(0.1, (ahora - anterior) / 1000) : 0);
    anterior = ahora;
    dibujar();
  }

  /* Solo se mueve con algún hueco a la vista, la pestaña activa y el movimiento permitido. */
  function revisarBucle() {
    if (destruido) return;
    const debe = !document.hidden && !quieto() && copias.some((c) => c.aLaVista && c.hueco.offsetHeight > 0);
    if (debe === corriendo) return;
    corriendo = debe;
    anterior = 0;
    renderer.setAnimationLoop(debe ? cuadro : null);
  }

  const reposar = () => {
    mezclador.setTime(0);
    dibujar();
  };

  dibujar();
  copias.forEach(({ hueco, lienzo }) => {
    hueco.appendChild(lienzo);
    hueco.classList.add('con-modelo');
  });
  if (quieto()) reposar();

  const dejarDeOir = alCambiarMovimiento((parado) => {
    revisarBucle();
    if (parado) reposar();
  });
  const alRedimensionar = () => {
    revisarBucle();
    dibujar();
  };
  document.addEventListener('visibilitychange', revisarBucle);
  window.addEventListener('resize', alRedimensionar);
  if (window.IntersectionObserver) {
    vigia = new window.IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        const copia = copias.find((c) => c.hueco === e.target);
        copia.aLaVista = e.isIntersecting;
      });
      revisarBucle();
      dibujar();
    });
    copias.forEach((c) => vigia.observe(c.hueco));
  }

  /* Contexto perdido: vuelve el dibujo y no se insiste. */
  renderer.domElement.addEventListener('webglcontextlost', (evento) => {
    evento.preventDefault();
    destruido = true;
    renderer.setAnimationLoop(null);
    dejarDeOir();
    if (vigia) vigia.disconnect();
    document.removeEventListener('visibilitychange', revisarBucle);
    window.removeEventListener('resize', alRedimensionar);
    copias.forEach(({ hueco, lienzo }) => {
      hueco.classList.remove('con-modelo');
      lienzo.remove();
    });
    renderer.dispose();
  });

  revisarBucle();
}
