/*
  Motor 3D: un solo lienzo y un solo contexto WebGL para los cinco climas, con su bucle, calidad y
  limpieza. El lienzo vive dentro de la escena del clima que más se ve (así se desplaza con la
  página sin retrasos). Los demás climas montados dejan en su sitio una foto de su último
  fotograma, en un lienzo 2D: al cambiar de uno a otro no hay cortes ni parpadeos. El clima que no
  está montado enseña la base. Si algo falla, se desmonta todo y queda la base, que es el diseño
  completo.
*/
import { THREE } from './comun.js';
import { NIVELES, indiceDeNivel, crearMonitor, trasVentanaLenta } from './calidad.js';
import { horaActual, viento, quieto, alCambiarMovimiento, quitarExtras } from '../estado.js';

/* Cuánto más tiene que verse otra escena para llevarse el lienzo: evita el ir y venir en el borde. */
const MARGEN_CAMBIO = 24;

const esperar = (img) => (img.decode ? img.decode() : Promise.resolve()).catch(() => {
  if (!img.complete || !img.naturalWidth) throw new Error(`no cargó ${img.src}`);
});

/* Píxeles de alto de un elemento que están ahora en pantalla. */
function aLaVista(nodo) {
  const r = nodo.getBoundingClientRect();
  return Math.max(0, Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0));
}

export function crearMotor({ forzada }) {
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

  const climas = new Map();
  let activo = null;
  let nivel = forzada ? indiceDeNivel(forzada) : 0;
  let destruido = false;
  let corriendo = false;
  let anterior = 0;
  let cuadros = 0;
  let pedidoDeRevision = 0;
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
      clima: activo.clave, nivel: NIVELES[nivel].nombre, llamadas: renderer.info.render.calls,
      geometrias: geometries, texturas: textures, cuadros,
    }, activo.clima.info(), { clima: activo.clave });
    Object.keys(datos).forEach((k) => { lienzo.dataset[k] = String(datos[k]); });
  }

  function dibujar() {
    renderer.render(activo.escena, activo.camara);
    cuadros += 1;
    if (cuadros < 3 || cuadros % 10 === 0) informar();
  }

  /* Ajusta el lienzo a una escena. Solo vuelve a medir el clima si cambió el tamaño o el nivel. */
  function ajustar(entrada) {
    const { ancla, clima } = entrada;
    renderer.setPixelRatio(densidad());
    renderer.setSize(ancla.clientWidth, ancla.clientHeight, false);
    const medida = `${ancla.clientWidth}x${ancla.clientHeight}x${densidad()}x${nivel}`;
    if (entrada.medida === medida) return;
    entrada.medida = medida;
    clima.medir();
    clima.calidad(NIVELES[nivel], densidad());
    /* Al volver a montar un clima ya visto no se repite su entrada (el lago al amanecer). */
    if (entrada.yaVisto) clima.quieto(horaActual());
    entrada.yaVisto = false;
  }

  function marcar3d() {
    document.documentElement.classList.toggle('con-3d', Boolean(document.querySelector('.lugar.con-clima')));
  }

  function soltarFoto(entrada) {
    if (!entrada.foto) return;
    entrada.foto.width = 0; // libera la memoria sin esperar al recolector
    entrada.foto.height = 0;
    entrada.foto.remove();
    entrada.foto = null;
  }

  /*
    Copia lo recién dibujado a un lienzo 2D y lo deja en la escena. Tiene que llamarse en la misma
    tarea que el render: después el navegador ya ha vaciado el lienzo WebGL.
  */
  function dejarFoto(entrada) {
    soltarFoto(entrada);
    const foto = document.createElement('canvas');
    foto.className = 'foto3d';
    foto.setAttribute('aria-hidden', 'true');
    foto.width = lienzo.width;
    foto.height = lienzo.height;
    const g = foto.getContext('2d');
    if (!g) return;
    g.drawImage(lienzo, 0, 0);
    entrada.ancla.appendChild(foto);
    entrada.foto = foto;
    entrada.seccion.classList.add('con-clima');
    marcar3d();
  }

  /* Pone al día el clima activo y lo pinta. */
  function repintar() {
    ajustar(activo);
    if (quieto()) activo.clima.quieto(horaActual());
    else activo.clima.actualizar(horaActual(), 0, viento(0));
    dibujar();
  }

  /* El lienzo se muda a otra escena; donde estaba queda la foto. */
  function activar(entrada) {
    if (activo === entrada) return;
    if (activo) {
      repintar();
      dejarFoto(activo);
    }
    activo = entrada;
    Object.keys(lienzo.dataset).forEach((k) => { if (k !== 'bucle') delete lienzo.dataset[k]; });
    repintar();
    informar();
    entrada.ancla.appendChild(lienzo);
    soltarFoto(entrada);
    anterior = 0;
    if (monitor) monitor.reiniciar();
    /* La base se retira cuando ya hay un fotograma bueno en el lienzo. */
    if (!entrada.seccion.classList.contains('con-clima')) {
      window.requestAnimationFrame(() => {
        if (destruido || climas.get(entrada.clave) !== entrada || fallo) return;
        entrada.seccion.classList.add('con-clima');
        marcar3d();
      });
    }
  }

  /*
    Un clima montado fuera de pantalla deja ya su foto, con la hora con la que se le verá llegar:
    cuando asoma, está puesto. El lienzo vuelve enseguida al clima activo.
  */
  function retratar(entrada) {
    const deAbajo = entrada.seccion.getBoundingClientRect().top > 0;
    ajustar(entrada);
    entrada.clima.quieto(deAbajo ? entrada.horas[0] : entrada.horas[1]);
    renderer.render(entrada.escena, entrada.camara);
    const nueva = !entrada.seccion.classList.contains('con-clima');
    dejarFoto(entrada);
    /* Si ya asomaba (llegó tarde), entra con un fundido en lugar de aparecer de golpe. */
    if (nueva && entrada.foto && aLaVista(entrada.ancla) > 0) entrada.foto.classList.add('foto3d--entra');
    if (activo) repintar();
  }

  function desmontar(entrada) {
    climas.delete(entrada.clave);
    entrada.limpiezas.forEach((quitar) => quitar());
    if (activo === entrada) {
      activo = null;
      lienzo.remove();
    }
    soltarFoto(entrada);
    entrada.seccion.classList.remove('con-clima');
    entrada.clima.destruir(); // suelta los lienzos de las texturas aunque alguien guarde el motor
    marcar3d();
  }

  function destruir() {
    if (destruido) return;
    destruido = true;
    renderer.setAnimationLoop(null);
    [pedidoDeRevision, pedidoDeMedida, pedidoDeFoto].forEach((p) => window.cancelAnimationFrame(p));
    limpiezas.forEach((quitar) => quitar());
    Array.from(climas.values()).forEach(desmontar);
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
      quitarExtras();
      const siguiente = trasVentanaLenta(nivel, fps);
      if (siguiente === null) {
        rendirse(); // ni en calidad baja llega al mínimo
        return;
      }
      if (siguiente === nivel) return;
      nivel = siguiente;
      repintar();
      informar();
    },
  });

  function cuadro(ahora) {
    const ms = anterior ? ahora - anterior : 16;
    anterior = ahora;
    const dt = Math.min(0.1, ms / 1000);
    activo.clima.actualizar(horaActual(), dt, viento(ahora / 1000));
    dibujar();
    /* Hay piezas que salen más tarde: su shader se compila entonces y también puede fallar. */
    if (fallo) {
      rendirse();
      return;
    }
    if (monitor) monitor.cuadro(Math.min(ms, 500));
  }

  /* El bucle solo corre con una escena a la vista, la pestaña activa y el movimiento permitido. */
  function revisarBucle() {
    if (destruido) return;
    const debe = Boolean(activo) && aLaVista(activo.ancla) > 0 && !document.hidden && !quieto();
    lienzo.dataset.bucle = debe ? 'si' : 'no';
    if (debe === corriendo) return;
    corriendo = debe;
    anterior = 0;
    if (monitor) monitor.reiniciar();
    renderer.setAnimationLoop(debe ? cuadro : null);
  }

  function fotoQuieta() {
    activo.clima.quieto(horaActual());
    dibujar();
    informar();
  }

  /* Espera un fotograma: el cielo ya habrá apuntado la hora que toca. */
  function pedirFoto() {
    window.cancelAnimationFrame(pedidoDeFoto);
    pedidoDeFoto = window.requestAnimationFrame(() => {
      if (!destruido && activo && quieto()) fotoQuieta();
    });
  }

  /* Lleva el lienzo a la escena que más se ve. */
  function elegir() {
    let mejor = null;
    let vista = 0;
    climas.forEach((entrada) => {
      const alto = aLaVista(entrada.ancla);
      if (alto > vista) {
        mejor = entrada;
        vista = alto;
      }
    });
    if (mejor && mejor !== activo && (!activo || vista > aLaVista(activo.ancla) + MARGEN_CAMBIO)) activar(mejor);
    /* Se soltó el activo y no hay ninguno a la vista: el lienzo se queda en otro ya montado. */
    else if (!activo && climas.size) activar(climas.values().next().value);
  }

  function revisar() {
    if (destruido) return;
    elegir();
    revisarBucle();
    if (fallo) rendirse();
  }

  function pedirRevision() {
    window.cancelAnimationFrame(pedidoDeRevision);
    pedidoDeRevision = window.requestAnimationFrame(revisar);
  }

  /* Un cambio de tamaño: el activo se vuelve a encajar y las fotos viejas se rehacen. */
  const remedir = () => {
    window.cancelAnimationFrame(pedidoDeMedida);
    pedidoDeMedida = window.requestAnimationFrame(() => {
      if (destruido) return;
      /* Cambiar el tamaño borra el lienzo: se repinta ya, también con el bucle en marcha, o parpadea. */
      if (activo) repintar();
      climas.forEach((entrada) => { if (entrada !== activo && entrada.foto) retratar(entrada); });
      revisar();
    });
  };

  const tamanos = window.ResizeObserver ? new window.ResizeObserver((entradas) => {
    let cambio = false;
    entradas.forEach(({ target }) => {
      climas.forEach((entrada) => {
        if (entrada.ancla !== target) return;
        /* El primer aviso llega al empezar a observar: no hay que medir dos veces. */
        const nueva = `${target.clientWidth}x${target.clientHeight}`;
        if (entrada.firma && nueva !== entrada.firma) cambio = true;
        entrada.firma = nueva;
      });
    });
    if (cambio) remedir();
  }) : null;
  if (tamanos) limpiezas.push(() => tamanos.disconnect());
  else oir(window, 'resize', remedir);

  const mirando = window.IntersectionObserver ? new window.IntersectionObserver(() => {
    revisar();
    /* En pausa y de un salto (menú), el scroll avisa antes de que la escena cuente como visible. */
    if (quieto()) pedirFoto();
  }) : null;
  if (mirando) limpiezas.push(() => mirando.disconnect());

  /* Contexto perdido (memoria, app en segundo plano): se vuelve a la base y no se insiste. */
  oir(lienzo, 'webglcontextlost', (evento) => {
    evento.preventDefault();
    rendirse();
  });
  oir(document, 'visibilitychange', revisarBucle);
  limpiezas.push(alCambiarMovimiento((parado) => {
    if (destruido) return;
    revisarBucle();
    if (parado) pedirFoto();
  }));
  /* Con el movimiento pausado el color cambia por sección: se repinta la foto. */
  oir(window, 'scroll', () => {
    pedirRevision();
    if (quieto()) pedirFoto();
  }, { passive: true });

  /* `clave` identifica el clima; `fabrica` lo construye y `montaje` dice dónde va. */
  async function montar(clave, fabrica, montaje, horas, yaVisto) {
    const seccion = document.querySelector(montaje.seccion);
    const ancla = seccion.querySelector(montaje.ancla);
    const imagenes = {};
    Object.entries(montaje.imagenes).forEach(([nombre, selector]) => { imagenes[nombre] = seccion.querySelector(selector); });
    await Promise.all([montaje.fuente ? document.fonts.load(montaje.fuente) : null, ...Object.values(imagenes).map(esperar)]);
    if (destruido || climas.has(clave)) return;

    const entrada = {
      clave, seccion, ancla, horas, yaVisto, foto: null, medida: '', firma: '', limpiezas: [],
      escena: new THREE.Scene(), camara: new THREE.PerspectiveCamera(), clima: null,
    };
    try {
      entrada.clima = fabrica({ escena: entrada.escena, camara: entrada.camara, seccion, ancla, imagenes, movil });
      climas.set(clave, entrada);

      /* Toques sobre la escena (las ondas del lago). Pasivo: nunca frena el desplazamiento con el dedo. */
      const tocar = (evento) => {
        if (quieto() || activo !== entrada) return;
        const r = ancla.getBoundingClientRect();
        entrada.clima.tocar(evento.clientX - r.left, evento.clientY - r.top);
      };
      seccion.addEventListener('pointerdown', tocar, { passive: true });
      entrada.limpiezas.push(() => seccion.removeEventListener('pointerdown', tocar, { passive: true }));
      /* Con dos escenas a la vista, la tocada se lleva el lienzo: su respuesta tiene que moverse. */
      const traer = () => {
        if (!quieto() && activo !== entrada && aLaVista(ancla) > 0) activar(entrada);
      };
      seccion.addEventListener('click', traer, { passive: true });
      entrada.limpiezas.push(() => seccion.removeEventListener('click', traer, { passive: true }));
      if (tamanos) {
        tamanos.observe(ancla);
        entrada.limpiezas.push(() => tamanos.unobserve(ancla));
      }
      if (mirando) {
        mirando.observe(ancla);
        entrada.limpiezas.push(() => mirando.unobserve(ancla));
      }

      elegir();
      if (entrada !== activo) retratar(entrada);
      if (fallo || renderer.getContext().isContextLost()) throw new Error('el primer fotograma no salió bien');
    } catch (error) {
      if (fallo || renderer.getContext().isContextLost()) rendirse();
      else if (entrada.clima) {
        desmontar(entrada);
        revisar(); // si era el activo, el bucle no puede seguir sin él
      }
      throw error;
    }
    /* Construir una escena es un parón suelto: no cuenta como que el equipo va lento. */
    anterior = 0;
    if (monitor) monitor.reiniciar();
    revisarBucle();
  }

  return {
    montar,
    desmontar(clave) {
      const entrada = climas.get(clave);
      if (!entrada || destruido) return;
      desmontar(entrada);
      revisar();
    },
    tiene: (clave) => climas.has(clave),
    destruir,
    rendido: () => rendido,
  };
}
