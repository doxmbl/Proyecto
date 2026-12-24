/*
  Banco de pruebas de un clima suelto, sobre la página real: hace lo mismo que motor.js (lienzo,
  bucle, calidad, pausa y desmontaje) para uno de js/3d/clima-*.js. No se publica: Playwright lo
  sirve en /__banco/ con page.route.
*/
import { THREE } from '/js/3d/comun.js';
import { NIVELES, indiceDeNivel } from '/js/3d/calidad.js';
import { horaActual, viento, quieto, alCambiarMovimiento } from '/js/estado.js';

export async function montar({ modulo, fabrica, nivel = 'alta', movil }) {
  const mod = await import(modulo);
  const { MONTAJE } = mod;
  const seccion = document.querySelector(MONTAJE.seccion);
  const ancla = seccion.querySelector(MONTAJE.ancla);
  const lienzo = document.createElement('canvas');
  lienzo.className = 'lienzo3d';
  lienzo.setAttribute('aria-hidden', 'true');
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, preserveDrawingBuffer: true });
  const fallos = [];
  renderer.debug.onShaderError = (gl, programa, vertice, fragmento) => {
    fallos.push(`${gl.getShaderInfoLog(vertice)} ${gl.getShaderInfoLog(fragmento)}`);
    console.error('3D: un shader no compiló', gl.getShaderInfoLog(vertice), gl.getShaderInfoLog(fragmento));
  };
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera();
  ancla.appendChild(lienzo);
  const imagenes = {};
  for (const [nombre, selector] of Object.entries(MONTAJE.imagenes)) {
    imagenes[nombre] = seccion.querySelector(selector);
    await imagenes[nombre].decode();
  }
  const clima = mod[fabrica]({ escena, camara, seccion, ancla, imagenes, movil: movil ?? window.innerWidth < 768 });
  const limpiezas = [];
  let anterior = 0;
  let cuadros = 0;
  let enPantalla = true;
  let corriendo = false;
  let indice = indiceDeNivel(nivel);
  const densidad = () => Math.min(window.devicePixelRatio || 1, NIVELES[indice].densidad);
  const dibujar = () => { renderer.render(escena, camara); cuadros += 1; };
  const foto = () => { clima.quieto(horaActual()); dibujar(); };

  function ajustar() {
    renderer.setPixelRatio(densidad());
    renderer.setSize(ancla.clientWidth, ancla.clientHeight, false);
    clima.medir();
    clima.calidad(NIVELES[indice], densidad());
    if (quieto()) foto();
    else { clima.actualizar(horaActual(), 0, viento(0)); dibujar(); }
  }
  function cuadro(ahora) {
    const ms = anterior ? ahora - anterior : 16;
    anterior = ahora;
    clima.actualizar(horaActual(), Math.min(0.1, ms / 1000), viento(ahora / 1000));
    dibujar();
  }
  function revisarBucle() {
    const debe = enPantalla && !document.hidden && !quieto();
    if (debe === corriendo) return;
    corriendo = debe;
    anterior = 0;
    renderer.setAnimationLoop(debe ? cuadro : null);
  }
  ajustar();
  seccion.classList.add('con-clima');
  const mirando = new IntersectionObserver((e) => { enPantalla = e[e.length - 1].isIntersecting; revisarBucle(); });
  mirando.observe(ancla);
  limpiezas.push(() => mirando.disconnect());
  const toque = (e) => {
    const r = ancla.getBoundingClientRect();
    if (!quieto()) clima.tocar(e.clientX - r.left, e.clientY - r.top);
  };
  seccion.addEventListener('pointerdown', toque, { passive: true });
  limpiezas.push(() => seccion.removeEventListener('pointerdown', toque));
  window.addEventListener('resize', ajustar);
  limpiezas.push(() => window.removeEventListener('resize', ajustar));
  limpiezas.push(alCambiarMovimiento((parado) => { revisarBucle(); if (parado) requestAnimationFrame(foto); }));
  const alBajar = () => { if (quieto() && enPantalla) requestAnimationFrame(foto); };
  window.addEventListener('scroll', alBajar, { passive: true });
  limpiezas.push(() => window.removeEventListener('scroll', alBajar));
  revisarBucle();

  return {
    fallos,
    datos: () => ({
      llamadas: renderer.info.render.calls, triangulos: renderer.info.render.triangles,
      geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures,
      cuadros, corriendo, ...clima.info(),
    }),
    ajustar,
    calidad(nombre) { indice = indiceDeNivel(nombre); ajustar(); },
    /* Desmonta y dice lo que queda en la tarjeta gráfica (debe ser nada). */
    destruir() {
      renderer.setAnimationLoop(null);
      limpiezas.forEach((quitar) => quitar());
      clima.destruir();
      const resto = { geometrias: renderer.info.memory.geometries, texturas: renderer.info.memory.textures, hijos: escena.children.length };
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
      seccion.classList.remove('con-clima');
      return resto;
    },
  };
}
