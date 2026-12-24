/*
  Motor 3D: un solo lienzo, bucle, calidad y limpieza. Cada clima dice dónde va el lienzo (dentro
  de su escena, para desplazarse con la página sin retrasos) y cumple el contrato de lago.js.
  Si algo falla, se desmonta y queda la base, que es el diseño completo.
*/
import { THREE } from './comun.js';
import { crearLago } from './lago.js';
import { NIVELES, indiceDeNivel, crearMonitor, trasVentanaLenta } from './calidad.js';
import { horaActual, viento, quieto, alCambiarMovimiento } from '../estado.js';

const esperar = (img) => (img.decode ? img.decode() : Promise.resolve()).catch(() => {
  if (!img.complete || !img.naturalWidth) throw new Error(`no cargó ${img.src}`);
});

export async function crearMotor({ forzada }) {
  const seccion = document.getElementById('inicio');
  const ancla = seccion.querySelector('.lago');
  const imagenes = {
    montes: seccion.querySelector('.lago__montes'),
    sauce: seccion.querySelector('.lago__sauce'),
    orilla: seccion.querySelector('.lago__orilla'),
  };
  await Promise.all([document.fonts.load('400 64px Italiana'), ...Object.values(imagenes).map(esperar)]);

  const movil = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  const lienzo = document.createElement('canvas');
  lienzo.className = 'lienzo3d';
  lienzo.setAttribute('aria-hidden', 'true');

  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true });
  let fallo = false;
  renderer.debug.onShaderError = (gl, programa, vertice, fragmento) => {
    fallo = true;
    console.error('3D: un shader no compiló', gl.getShaderInfoLog(vertice), gl.getShaderInfoLog(fragmento));
  };
  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera();

  let nivel = forzada ? indiceDeNivel(forzada) : 0;
  let clima = null;
  let destruido = false;
  let enPantalla = true;
  let corriendo = false;
  let anterior = 0;
  let cuadros = 0;
  let pedidoDeMedida = 0;
  let pedidoDeFoto = 0;
  let rendido = false; // se apagó por el equipo, no por una preferencia: no se vuelve a montar
  const limpiezas = [];
  const oir = (objetivo, tipo, oyente, opciones) => {
    objetivo.addEventListener(tipo, oyente, opciones);
    limpiezas.push(() => objetivo.removeEventListener(tipo, oyente, opciones));
  };

  const densidad = () => Math.min(window.devicePixelRatio || 1, NIVELES[nivel].densidad);

  function informar() {
    const { geometries, textures } = renderer.info.memory;
    const datos = Object.assign({
      nivel: NIVELES[nivel].nombre, llamadas: renderer.info.render.calls,
      geometrias: geometries, texturas: textures, cuadros,
    }, clima.info());
    Object.keys(datos).forEach((k) => { lienzo.dataset[k] = String(datos[k]); });
  }

  function dibujar() {
    renderer.render(escena, camara);
    cuadros += 1;
    if (cuadros < 3 || cuadros % 10 === 0) informar();
  }

  function destruir() {
    if (destruido) return;
    destruido = true;
    renderer.setAnimationLoop(null);
    window.cancelAnimationFrame(pedidoDeMedida);
    window.cancelAnimationFrame(pedidoDeFoto);
    limpiezas.forEach((quitar) => quitar());
    if (clima) clima.destruir();
    clima = null; // suelta los lienzos de las texturas aunque alguien guarde el motor
    renderer.dispose();
    renderer.forceContextLoss();
    lienzo.remove();
    document.documentElement.classList.remove('con-3d');
  }

  /* El equipo no puede con ello: queda la base y no se insiste. */
  function rendirse() {
    rendido = true;
    destruir();
  }

  const monitor = forzada ? null : crearMonitor({
    alBajar(fps) {
      const siguiente = trasVentanaLenta(nivel, fps);
      if (siguiente === null) {
        rendirse(); // ni en calidad baja llega al mínimo
        return;
      }
      if (siguiente === nivel) return;
      nivel = siguiente;
      ajustarTamano();
      informar();
    },
  });

  function cuadro(ahora) {
    const ms = anterior ? ahora - anterior : 16;
    anterior = ahora;
    const dt = Math.min(0.1, ms / 1000);
    clima.actualizar(horaActual(), dt, viento(ahora / 1000));
    dibujar();
    /* Hay piezas que salen más tarde: su shader se compila entonces y también puede fallar. */
    if (fallo) {
      rendirse();
      return;
    }
    if (monitor) monitor.cuadro(Math.min(ms, 500));
  }

  /* El bucle solo corre con la escena a la vista, la pestaña activa y el movimiento permitido. */
  function revisarBucle() {
    if (destruido) return;
    const debe = enPantalla && !document.hidden && !quieto();
    if (debe === corriendo) return;
    corriendo = debe;
    anterior = 0;
    if (monitor) monitor.reiniciar();
    renderer.setAnimationLoop(debe ? cuadro : null);
    lienzo.dataset.bucle = debe ? 'si' : 'no';
  }

  function fotoQuieta() {
    clima.quieto(horaActual());
    dibujar();
    informar();
  }

  /* Espera un fotograma: el cielo ya habrá apuntado la hora que toca. */
  function pedirFoto() {
    window.cancelAnimationFrame(pedidoDeFoto);
    pedidoDeFoto = window.requestAnimationFrame(() => {
      if (!destruido && quieto()) fotoQuieta();
    });
  }

  function ajustarTamano() {
    if (destruido) return;
    renderer.setPixelRatio(densidad());
    renderer.setSize(ancla.clientWidth, ancla.clientHeight, false);
    clima.medir();
    clima.calidad(NIVELES[nivel], densidad());
    /* Cambiar el tamaño borra el lienzo: se repinta ya, también con el bucle en marcha, o parpadea. */
    if (quieto()) fotoQuieta();
    else {
      clima.actualizar(horaActual(), 0, viento(0));
      dibujar();
    }
  }

  try {
    ancla.appendChild(lienzo);
    clima = crearLago({ escena, camara, seccion, ancla, imagenes, movil });
    ajustarTamano();
    if (fallo || renderer.getContext().isContextLost()) throw new Error('el primer fotograma no salió bien');
  } catch (error) {
    destruir();
    throw error;
  }

  /* Contexto perdido (memoria, app en segundo plano): se vuelve a la base y no se insiste. */
  oir(lienzo, 'webglcontextlost', (evento) => {
    evento.preventDefault();
    rendirse();
  });
  oir(document, 'visibilitychange', revisarBucle);
  /* Ondas al tocar el agua. Pasivo: nunca frena el desplazamiento con el dedo. */
  oir(seccion, 'pointerdown', (evento) => {
    if (quieto()) return;
    const r = ancla.getBoundingClientRect();
    clima.tocar(evento.clientX - r.left, evento.clientY - r.top);
  }, { passive: true });

  if (window.IntersectionObserver) {
    const mirando = new window.IntersectionObserver((entradas) => {
      enPantalla = entradas[entradas.length - 1].isIntersecting;
      revisarBucle();
      /* En pausa y de un salto (menú), el scroll avisa antes de que la escena cuente como visible. */
      if (enPantalla && quieto()) pedirFoto();
    });
    mirando.observe(ancla);
    limpiezas.push(() => mirando.disconnect());
  }

  const remedir = () => {
    window.cancelAnimationFrame(pedidoDeMedida);
    pedidoDeMedida = window.requestAnimationFrame(ajustarTamano);
  };
  if (window.ResizeObserver) {
    let firma = '';
    const tamanos = new window.ResizeObserver(() => {
      /* El primer aviso llega al empezar a observar: no hay que medir dos veces. */
      const nueva = `${ancla.clientWidth}x${ancla.clientHeight}`;
      if (firma && nueva !== firma) remedir();
      firma = nueva;
    });
    tamanos.observe(ancla);
    limpiezas.push(() => tamanos.disconnect());
  } else oir(window, 'resize', remedir);

  limpiezas.push(alCambiarMovimiento((parado) => {
    if (destruido) return;
    revisarBucle();
    if (parado) pedirFoto();
  }));
  /* Con el movimiento pausado el color cambia por sección: se repinta la foto. */
  oir(window, 'scroll', () => {
    if (quieto() && enPantalla) pedirFoto();
  }, { passive: true });

  revisarBucle();
  /* La base se retira cuando ya hay un fotograma bueno en el lienzo. */
  window.requestAnimationFrame(() => {
    if (!destruido) document.documentElement.classList.add('con-3d');
  });

  return { destruir, rendido: () => rendido };
}
