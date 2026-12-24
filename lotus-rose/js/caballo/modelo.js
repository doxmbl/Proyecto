/*
  Modelo opcional del caballo (modelos/caballo.glb). Solo se importa con caballo3D: true.
  La silueta dibujada se ve siempre primero: el modelo la sustituye cuando ya hay un fotograma.

  El caballo (corcel.js) decide el aire y el lado según el scroll y los escribe en su hueco
  (data-aire, data-mira). Aquí solo se leen y se pasa con suavidad de una animación a otra.

  Un solo contexto WebGL: se pinta en un lienzo aparte y se copia a un lienzo 2D en cada hueco
  [data-caballo], así el recorrido y el encuadre son los mismos que con el dibujo.
*/
import * as THREE from '../../vendor/three/0.188.0/three.mjs';
import { GLTFLoader } from '../../vendor/three/0.188.0/examples/jsm/loaders/GLTFLoader.mjs';
import { LIENZO } from './trazos.js';
import { quieto, alCambiarMovimiento } from '../estado.js';

const RUTA = new URL('../../modelos/caballo.glb', import.meta.url).href;
const PESO_MAXIMO = 1000000; // bytes
const ESPERA = 10000; // ms
const HOLGURA = 0.88; // parte del encuadre que ocupa el modelo
const SUELO = (LIENZO.alto - 362) / LIENZO.alto; // el mismo suelo que el dibujo
const SUAVE = 0.14; // s: cuánto tarda una animación en dejar paso a otra
const VUELTA = 0.28; // s: media vuelta

/* Palabras con las que se reconoce cada aire, en español o en inglés, de la mejor a la peor. */
const NOMBRES = {
  reposo: ['reposo', 'idle', 'standing', 'stand'],
  paso: ['paso', 'caminar', 'walk', 'walking'],
  galope: ['galope', 'galopar', 'gallop', 'galloping', 'canter', 'run', 'running'],
  tumbado: ['tumbado', 'lying', 'laying', 'lie', 'sleep', 'sleeping'],
};
/* "Gallop_Jump" o "Idle_HitReact" no son un galope ni un reposo. */
const OTRA_COSA = ['jump', 'jumping', 'hit', 'react', 'attack', 'kick', 'headbutt', 'death', 'die', 'eating', 'turn', 'to', 'start', 'stop',
  'end', 'back', 'backward', 'backwards', 'left', 'right', 'fall'];

/* "HorseArmature|Idle_2" son las palabras ['idle']. */
const palabrasDe = (nombre) => String(nombre).split('|').pop().replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
  .split(/[^a-z]+/).filter(Boolean);

/* { reposo, paso, galope, tumbado }: la animación de cada aire, o null. Con varias, la de nombre más corto. */
export function elegirClips(clips) {
  const utiles = clips.map((clip) => ({ clip, palabras: palabrasDe(clip.name) }))
    .filter(({ palabras }) => !palabras.some((p) => OTRA_COSA.includes(p)));
  const salida = {};
  Object.entries(NOMBRES).forEach(([aire, nombres]) => {
    const orden = ({ clip, palabras }) => nombres.findIndex((n) => palabras.includes(n)) * 1000 + clip.name.length;
    const hallados = utiles.filter(({ palabras }) => nombres.some((n) => palabras.includes(n))).sort((a, b) => orden(a) - orden(b));
    salida[aire] = hallados.length ? hallados[0].clip : null;
  });
  return salida;
}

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
  /* Por las dos caras: crin y cola suelen ser láminas, y al darse la vuelta desaparecerían. */
  const perla = new THREE.MeshToonMaterial({ color: 0xfbf7f4, gradientMap: tonos, side: THREE.DoubleSide });
  modelo.traverse((nodo) => {
    if (!nodo.isMesh) return;
    [].concat(nodo.material).forEach((m) => m.dispose());
    nodo.material = perla;
    nodo.frustumCulled = false; // el esqueleto lo saca de la caja con la que se descartaría
  });
}

/* La caja del modelo tal como está ahora, con la postura que le da su esqueleto. */
function cajaDe(modelo) {
  modelo.updateWorldMatrix(true, true);
  modelo.traverse((nodo) => { if (nodo.isSkinnedMesh) nodo.computeBoundingBox(); });
  return new THREE.Box3().setFromObject(modelo);
}

/*
  Las animaciones con su peso: suman 1 y se cruzan al cambiar de aire. Si falta alguna, la más
  parecida: paso por galope y al revés; sin tumbado, descansa de pie.
*/
function crearAires(modelo, clips) {
  const mezclador = new THREE.AnimationMixer(modelo);
  const acciones = {};
  const pesos = {};
  Object.entries(clips).forEach(([aire, clip]) => {
    if (!clip) return;
    acciones[aire] = mezclador.clipAction(clip).play();
    pesos[aire] = 0;
  });
  const suplente = { paso: 'galope', galope: 'paso', tumbado: 'reposo' };
  /* `k`: cuánto se acerca al aire pedido, de 0 a 1 (de golpe). */
  function ir(aire, k) {
    const cual = [aire, suplente[aire], 'reposo'].find((a) => acciones[a]);
    Object.keys(acciones).forEach((nombre) => {
      const meta = nombre === cual ? 1 : 0;
      const peso = pesos[nombre] + (meta - pesos[nombre]) * k;
      pesos[nombre] = Math.abs(meta - peso) < 0.01 ? meta : peso;
      acciones[nombre].setEffectiveWeight(pesos[nombre]);
    });
  }
  ir('reposo', 1);
  mezclador.setTime(0);
  return { mezclador, acciones, ir };
}

/*
  Vista de lado. glTF mira hacia +Z por convención: el eje lo gira a la izquierda, como el dibujo, o a
  la derecha. El reposo marca el tamaño y el suelo; si el galope se estira más, se aleja la cámara.
*/
function encuadrar(modelo, { mezclador, acciones, ir }) {
  const suelto = cajaDe(modelo);
  if (suelto.isEmpty()) throw new Error('el modelo no tiene ninguna malla');
  const centro = suelto.getCenter(new THREE.Vector3());
  const eje = new THREE.Group();
  modelo.position.x -= centro.x;
  modelo.position.z -= centro.z;
  eje.add(modelo);
  eje.rotation.y = -Math.PI / 2;

  const lejos = (caja) => Math.max(-caja.min.x, caja.max.x) * 2;
  const reposo = cajaDe(modelo);
  const todo = reposo.clone();
  Object.keys(acciones).forEach((aire) => {
    ir(aire, 1);
    const { duration } = acciones[aire].getClip();
    for (let i = 0; i < 6; i += 1) {
      mezclador.setTime((duration * i) / 6);
      todo.union(cajaDe(modelo));
    }
  });
  ir('reposo', 1);
  mezclador.setTime(0);

  const proporcion = LIENZO.ancho / LIENZO.alto;
  const suelo = reposo.min.y;
  const natural = Math.max(lejos(reposo), (reposo.max.y - suelo) * proporcion) / HOLGURA;
  const estirado = Math.max(lejos(todo), ((todo.max.y - suelo) * proporcion) / (1 - SUELO)) * 1.02;
  /* Con tope: una animación que se va de su sitio no puede dejar el caballo diminuto. */
  const ancho = Math.max(natural, Math.min(estirado, natural * 1.5));
  const alto = ancho / proporcion;
  const abajo = suelo - alto * SUELO;
  const hondo = todo.getSize(new THREE.Vector3()).length() + 1;
  const camara = new THREE.OrthographicCamera(-ancho / 2, ancho / 2, abajo + alto, abajo, 0, hondo * 2);
  camara.position.z = hondo;
  return { eje, camara };
}

export async function ponerModelo() {
  const huecos = Array.from(document.querySelectorAll('[data-caballo]'));
  const gltf = await leer(await descargar());

  const escena = new THREE.Scene();
  vestir(gltf.scene);
  const aires = crearAires(gltf.scene, elegirClips(gltf.animations));
  const { mezclador, acciones } = aires;
  const { eje, camara } = encuadrar(gltf.scene, aires);
  const sol = new THREE.DirectionalLight(0xfff1e0, 2);
  sol.position.set(-1, 2, 1.5);
  escena.add(eje, new THREE.AmbientLight(0xb9a2db, 1.6), sol);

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
  let guia = null; // el hueco cuyo aire se sigue: el que se ve
  let mira = 1; // 1 a la izquierda, -1 a la derecha

  const aLaVista = () => copias.filter((c) => c.hueco.offsetHeight > 0 && c.aLaVista);

  /* Va hacia el aire y el lado que pide el recorrido. Al pasar a otro caballo, de golpe. */
  function seguir(dt) {
    const [primero] = aLaVista();
    if (!primero) return;
    const { hueco } = primero;
    const deGolpe = dt === null || hueco !== guia;
    guia = hueco;
    aires.ir(hueco.getAttribute('data-aire') || 'reposo', deGolpe ? 1 : 1 - Math.exp(-dt / SUAVE));
    const lado = hueco.getAttribute('data-mira') === 'derecha' ? -1 : 1;
    const giro = deGolpe ? 2 : (2 / VUELTA) * dt;
    mira += Math.max(-giro, Math.min(giro, lado - mira));
    eje.rotation.y = (-Math.PI / 2) * mira;
  }

  function dibujar() {
    const conSitio = aLaVista();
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
    const dt = anterior ? Math.min(0.1, (ahora - anterior) / 1000) : 0;
    anterior = ahora;
    seguir(dt);
    mezclador.update(dt);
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
    seguir(null);
    mezclador.setTime(0);
    dibujar();
  };
  const repintar = () => {
    if (quieto()) reposar();
    else dibujar();
  };

  dibujar();
  copias.forEach(({ hueco, lienzo }) => {
    hueco.appendChild(lienzo);
    hueco.classList.add('con-modelo');
    if (acciones.paso || acciones.galope) hueco.classList.add('modelo-anda');
  });
  if (quieto()) reposar();

  const dejarDeOir = alCambiarMovimiento((parado) => {
    revisarBucle();
    if (parado) reposar();
  });
  const alRedimensionar = () => {
    revisarBucle();
    repintar();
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
      repintar();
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
      hueco.classList.remove('con-modelo', 'modelo-anda');
      lienzo.remove();
    });
    renderer.dispose();
  });

  revisarBucle();
}
