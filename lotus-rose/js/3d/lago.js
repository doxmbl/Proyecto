/*
  Clima A, el lago del loto. Lee en el DOM dónde están las piezas de la base y pone la escena 3D
  en los mismos sitios; luego mueve la hora del día, el viento y el momento de la portada.

  Contrato de un clima: medir(), actualizar(t, dt, viento), calidad(nivel), tocar(x, y),
  quieto() y destruir().
*/
import { colorEn } from '../dia.js';
import { escucharToques } from '../toques.js';
import { THREE, texturaRuido, aColor, suave, material, malla } from './comun.js';
import { crearRojos, crearArboles, enOvalos, uniformesSacudida } from './clima-comun.js';
import { crearAgua } from './lago-agua.js';
import { crearFlora } from './lago-flora.js';
import { crearSauce } from './lago-sauce.js';
import { crearLuz } from './lago-luz.js';

/* Dónde monta el motor este clima y qué espera antes de medir. */
export const MONTAJE = {
  seccion: '#inicio',
  ancla: '.lago',
  imagenes: { montes: '.lago__montes', sauce: '.lago__sauce', orilla: '.lago__orilla' },
  fuente: '400 64px Italiana',
};

const ALTURA = 3; // de la cámara sobre el agua
const ELEVACION = Math.tan((27 * Math.PI) / 180); // con la que se mira el loto central

/* Caja de un elemento respecto a la sección, sin contar las animaciones (transform). */
function caja(nodo, raiz) {
  let x = 0;
  let y = 0;
  for (let n = nodo; n && n !== raiz; n = n.offsetParent) {
    x += n.offsetLeft;
    y += n.offsetTop;
  }
  return { x, y, w: nodo.offsetWidth, h: nodo.offsetHeight };
}

/* Cada palabra del h1 con su sitio y su línea base: en pantallas estrechas puede partirse en dos. */
function medirNombre(h1, origen) {
  const texto = h1.firstChild;
  const estilo = window.getComputedStyle(h1);
  const em = parseFloat(estilo.fontSize);
  const g = document.createElement('canvas').getContext('2d');
  g.font = `400 ${em}px Italiana, serif`;
  const medida = g.measureText('H');
  const sube = medida.fontBoundingBoxAscent || em * 0.9;
  const baja = medida.fontBoundingBoxDescent || em * 0.25;
  const rango = document.createRange();
  const palabras = [];
  texto.textContent.replace(/\S+/g, (palabra, desde) => {
    rango.setStart(texto, desde);
    rango.setEnd(texto, desde + palabra.length);
    const r = rango.getBoundingClientRect();
    palabras.push({ texto: palabra, x: r.left - origen.left, y: r.top - origen.top, w: r.width, h: r.height,
      base: r.top - origen.top + (r.height * sube) / (sube + baja) });
    return palabra;
  });
  return {
    palabras,
    em,
    x0: Math.min(...palabras.map((p) => p.x)),
    x1: Math.max(...palabras.map((p) => p.x + p.w)),
    y0: Math.min(...palabras.map((p) => p.y)),
    y1: Math.max(...palabras.map((p) => p.y + p.h)),
  };
}

export function crearLago({ escena, camara, seccion, ancla, imagenes, movil }) {
  const grupo = new THREE.Group();
  escena.add(grupo);
  const ruido = texturaRuido();
  const vector = () => ({ value: new THREE.Vector3() });
  const comunes = {
    uTam: { value: new THREE.Vector2(1, 1) },
    uTiempo: { value: 0 },
    uViento: { value: 0.5 },
    uDia: { value: 0 },
    uRuido: { value: ruido },
    uTinte: vector(),
    uSuelo: vector(),
    uHorizonte: vector(),
    uMedio: vector(),
    uCenit: vector(),
    uNiebla: vector(),
    ...uniformesSacudida(),
  };
  const sombra = { value: new THREE.Vector4() };
  const tinteDia = new THREE.Vector3(1.02, 0.99, 0.97);
  const ctx = { grupo, comunes, imagenes, movil, sombra };
  const agua = crearAgua(ctx);
  const flora = crearFlora(ctx);
  const sauce = crearSauce(ctx);
  const luz = crearLuz(ctx);
  const partes = [agua, flora, sauce, luz];
  /* En directo, los pétalos del flamboyán llegan hasta aquí. */
  let petalosRojos = null;
  const rojos = crearRojos({
    comunes,
    movil,
    poner(geometria, opciones, orden) {
      petalosRojos = malla(geometria, material(opciones), orden);
      grupo.add(petalosRojos);
      return petalosRojos;
    },
  }, 18);
  /* El sauce responde al toque: se sacude y suelta hojas. */
  let zonas = [];
  const hojasSueltas = [];
  const arboles = crearArboles({
    comunes,
    poner(geometria, opciones, orden) {
      const objeto = malla(geometria, material(opciones), orden);
      grupo.add(objeto);
      hojasSueltas.push(objeto);
      return objeto;
    },
  }, { movil, orden: 19, buscar: (x, y) => enOvalos(zonas, x, y) });

  let reloj = 0; // segundos que se ha visto la escena: marca el momento de la portada
  let gota = 0;
  let onda = 4.5;
  let base = { x: 0, y: 0 };
  let ultimoT = -1;
  let densidad = 1;

  function medir() {
    const origen = ancla.getBoundingClientRect();
    const de = (selector) => caja(seccion.querySelector(selector), seccion);
    const loto = de('.lago__loto');
    const montes = de('.lago__montes');
    const lagoAgua = de('.lago__agua');
    const P = {
      W: ancla.clientWidth,
      H: ancla.clientHeight,
      hor: lagoAgua.y + 2,
      altura: ALTURA,
      loto,
      montes,
      capullos: de('.lago__capullos'),
      orilla: de('.lago__orilla'),
      sauce: de('.lago__sauce'),
      nombre: medirNombre(seccion.querySelector('h1'), origen),
    };
    /* Base del loto central, en el mismo punto que en arte/a/loto.webp. */
    base = { x: loto.x + (loto.w * 130) / 260, y: loto.y + (loto.h * 136) / 160 };
    P.base = base;
    P.f = Math.max(280, (base.y - P.hor) / ELEVACION);
    P.solX = P.W * 0.8;
    const s = P.sauce.w / 420;
    zonas = [
      { tipo: 'sauce', x: P.sauce.x + 110 * s, y: P.sauce.y + 170 * s, rx: 165 * s, ry: 230 * s, radio: 280 * s },
      { tipo: 'sauce', x: P.sauce.x + 16 * s, y: P.sauce.y + 440 * s, rx: 52 * s, ry: 260 * s, radio: 300 * s,
        mueve: [P.sauce.x + 100 * s, P.sauce.y + 200 * s] },
    ];
    /* Punto del agua que cae en el píxel (x, y). porPx: unidades de mundo por píxel a esa distancia. */
    P.enAgua = (x, y) => {
      const d = (P.f * ALTURA) / Math.max(8, y - P.hor);
      return { x: ((x - P.W / 2) * d) / P.f, z: -d, porPx: d / P.f };
    };

    /* Cámara horizontal con el centro óptico desplazado: su horizonte es el del dibujo. */
    const cerca = 0.1;
    const k = cerca / P.f;
    camara.position.set(0, ALTURA, 0);
    camara.projectionMatrix.makePerspective((-P.W / 2) * k, (P.W / 2) * k, P.hor * k, -(P.H - P.hor) * k, cerca, 2000);
    camara.projectionMatrixInverse.copy(camara.projectionMatrix).invert();
    camara.updateMatrixWorld();

    comunes.uTam.value.set(P.W, P.H);
    sombra.value.set((P.nombre.x0 + P.nombre.x1) / 2, (P.nombre.y0 + P.nombre.y1) / 2,
      (P.nombre.x1 - P.nombre.x0) / 2 + 14, (P.nombre.y1 - P.nombre.y0) / 2 + 8);
    partes.forEach((p) => p.medir(P));
    rojos.medir({ W: P.W, H: P.H, chico: Math.max(0.74, Math.min(1.3, Math.min(P.W, P.H) / 560)) });
  }

  function pintarHora(t) {
    if (t === ultimoT) return;
    ultimoT = t;
    const colores = colorEn(t);
    aColor(colores.suelo, comunes.uSuelo.value);
    aColor(colores.horizonte, comunes.uHorizonte.value);
    aColor(colores.medio, comunes.uMedio.value);
    aColor(colores.cenit, comunes.uCenit.value);
    aColor(colores.niebla, comunes.uNiebla.value);
    const dia = suave(0, 0.11, t);
    comunes.uDia.value = dia;
    /* En el último minuto de la noche todo tira a lila; al salir el sol, a su color. */
    comunes.uTinte.value.set(0.95, 0.86, 0.95).lerp(tinteDia, dia);
  }

  function animar(t) {
    rojos.mirar();
    const abre = 1 - (1 - Math.min(1, Math.max(0, (reloj - 0.15) / 2.6))) ** 3;
    const lento = Math.min(1, reloj / 24);
    flora.uAbre.value.set(
      0.06 + 0.9 * abre + Math.sin(comunes.uTiempo.value * 0.55) * 0.025,
      0.02 + 0.2 * suave(0, 0.12, t) + 0.14 * lento,
      0.3 + 0.3 * suave(0, 0.12, t) + 0.14 * lento,
    );
    luz.actualizar(reloj, t, densidad);
    flora.uBrillo.value = suave(0.5, 1.5, reloj) * (0.75 - 0.65 * suave(2.4, 5, reloj));
  }

  const dejarDeOir = escucharToques(seccion, ancla, {
    toque: (x, y) => arboles.tocar(x, y),
    pasar: (x, y) => ancla.contains(seccion.querySelector('.lienzo3d')) && arboles.pasar(x, y),
  });

  return {
    medir,
    actualizar(t, dt, viento) {
      reloj += dt;
      comunes.uTiempo.value += dt;
      comunes.uViento.value += (viento - comunes.uViento.value) * Math.min(1, dt * 2);
      pintarHora(t);
      animar(t);
      /* La flor deja una onda al abrirse; luego cae alguna gota de vez en cuando. */
      if (gota === 0 && reloj > 1.1) {
        gota = 1;
        agua.tocar(base.x, base.y + 6, 1);
      }
      onda -= dt;
      if (onda <= 0) {
        onda = 4 + Math.random() * 4;
        const { x: ancho, y: alto } = comunes.uTam.value;
        agua.tocar(ancho * (0.15 + Math.random() * 0.7), base.y + (alto - base.y) * (Math.random() - 0.7), 0.45);
      }
    },
    /* Instante fijo: loto abierto y nombre ya escrito. */
    quieto(t) {
      reloj = 30;
      gota = 1;
      comunes.uTiempo.value = 40;
      arboles.borrar();
      pintarHora(t);
      animar(t);
    },
    tocar: (x, y) => agua.tocar(x, y, 1),
    calidad(nivel, densidadReal) {
      densidad = densidadReal;
      partes.forEach((p) => p.calidad(nivel));
      rojos.calidad(nivel);
    },
    info: () => ({ momento: reloj > 6 ? 'fin' : 'escribiendo', ondas: agua.ondas(), rojos: rojos.cuantos(), ...arboles.info() }),
    destruir() {
      dejarDeOir();
      hojasSueltas.forEach((o) => { o.geometry.dispose(); o.material.dispose(); });
      partes.forEach((p) => p.destruir());
      petalosRojos.geometry.dispose();
      petalosRojos.material.dispose();
      ruido.dispose();
      escena.remove(grupo);
    },
  };
}
