/*
  Lo que comparten el bosque (B) y el túnel (C): registro de piezas para liberar la memoria, hora
  del día, pintura en lienzos, láminas que se mecen y pétalos. Como en comun.js, todo se coloca en
  píxeles CSS del lienzo, con el origen arriba a la izquierda.

  Las texturas pintadas van con el alfa premultiplicado: así los bordes de pétalos y animales no
  sacan un halo oscuro al reducirse.
*/
import { colorEn } from '../dia.js';
import {
  THREE, GLSL_PANTALLA, aColor, material, malla, texturaRuido, lienzo,
} from './comun.js';

export const acotar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* Todo lo que se crea pasa por aquí y destruir() no deja nada en la tarjeta gráfica. */
export function crearBase(escena) {
  const grupo = new THREE.Group();
  escena.add(grupo);
  const mallas = [];
  const texturas = [];
  const vector = () => ({ value: new THREE.Vector3() });
  const ruido = texturaRuido();
  texturas.push(ruido);
  const comunes = {
    uTam: { value: new THREE.Vector2(1, 1) },
    uTiempo: { value: 0 },
    uViento: { value: 0.5 },
    uDeriva: { value: 0 }, // viento acumulado: lo que ya han viajado los pétalos
    uRuido: { value: ruido },
    uTinte: vector(),
    uNiebla: vector(),
  };
  let ultimoT = -1;

  return {
    grupo,
    comunes,
    poner(geometria, opciones, orden) {
      const objeto = malla(geometria, material(opciones), orden);
      grupo.add(objeto);
      mallas.push(objeto);
      return objeto;
    },
    pintado(ancho, alto, dibujar) {
      const dibujo = lienzo(ancho, alto);
      dibujar(dibujo.getContext('2d'), dibujo.width, dibujo.height);
      const textura = new THREE.CanvasTexture(dibujo);
      textura.colorSpace = THREE.NoColorSpace;
      textura.premultiplyAlpha = true;
      texturas.push(textura);
      return textura;
    },
    hora(t) {
      if (t === ultimoT) return;
      ultimoT = t;
      const colores = colorEn(t);
      aColor(colores.niebla, comunes.uNiebla.value);
      /* La luz de la hora tiñe un poco todo: en los vados acompaña al cielo. */
      comunes.uTinte.value.set(1, 1, 1).lerp(comunes.uNiebla.value, 0.22).multiplyScalar(1.02);
    },
    avanzar(dt, viento) {
      comunes.uTiempo.value += dt;
      comunes.uViento.value += (viento - comunes.uViento.value) * Math.min(1, dt * 2);
      comunes.uDeriva.value += comunes.uViento.value * dt;
    },
    destruir() {
      mallas.forEach((m) => { m.geometry.dispose(); m.material.dispose(); });
      texturas.forEach((t) => t.dispose());
      mallas.length = 0;
      texturas.length = 0;
      escena.remove(grupo);
    },
  };
}

/* ───── Láminas instanciadas: racimos de flores que cuelgan o se asientan y el viento mece ───── */
const VERTICE_LAMINAS = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aSitio; // x, y del punto de apoyo, ancho, alto
attribute vec4 aExtra; // giro, celda, fase, flexibilidad en píxeles
attribute vec3 aAire;  // brillo, bruma, apoyo (0 arriba, 1 abajo)
uniform float uTiempo, uViento;
uniform vec2 uCeldas;
varying vec2 vUv;
varying vec2 vAire;
void main() {
  float lejos = position.y - aAire.z;
  vec2 p = vec2(position.x * aSitio.z, lejos * aSitio.w);
  p.x += (sin(uTiempo * 1.3 + aExtra.z + position.y * 1.7) * 0.7 + sin(uTiempo * 0.53 + aExtra.z * 2.1) * 0.3)
         * aExtra.w * lejos * lejos * (0.35 + uViento);
  float giro = aExtra.x + sin(uTiempo * 0.9 + aExtra.z * 3.0) * 0.035 * (0.3 + uViento) * step(0.001, aExtra.w);
  p = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * p;
  float col = mod(aExtra.y, uCeldas.x);
  float fila = floor(aExtra.y / uCeldas.x);
  vUv = vec2((col + position.x + 0.5) / uCeldas.x, 1.0 - (fila + position.y) / uCeldas.y);
  vAire = aAire.xy;
  gl_Position = aPantalla(aSitio.xy + p);
}
`;
const FRAGMENTO_LAMINAS = /* glsl */`
uniform sampler2D uMapa;
uniform vec3 uTinte, uNiebla;
varying vec2 vUv;
varying vec2 vAire;
void main() {
  vec4 c = texture(uMapa, vUv);
  if (c.a < 0.012) discard;
  c.rgb *= uTinte * vAire.x;
  c.rgb = mix(c.rgb, uNiebla * c.a, vAire.y);
  gl_FragColor = c;
}
`;

/* Tira vertical de `tramos` cortes, de y = 0 (arriba) a y = 1: se puede curvar con el viento. */
export function tira(tramos) {
  const g = new THREE.InstancedBufferGeometry();
  const pos = [];
  const indices = [];
  for (let i = 0; i <= tramos; i += 1) {
    pos.push(-0.5, i / tramos, 0, 0.5, i / tramos, 0);
    if (i < tramos) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(indices);
  return g;
}

export function geometriaLaminas(lista, tramos = 4) {
  const g = tira(tramos);
  const sitio = [];
  const extra = [];
  const aire = [];
  lista.forEach((l) => {
    sitio.push(l.x, l.y, l.w, l.h);
    extra.push(l.giro || 0, l.celda || 0, l.fase || 0, l.flex || 0);
    aire.push(l.brillo === undefined ? 1 : l.brillo, l.bruma || 0, l.apoyo === undefined ? 0.5 : l.apoyo);
  });
  g.setAttribute('aSitio', new THREE.InstancedBufferAttribute(new Float32Array(sitio), 4));
  g.setAttribute('aExtra', new THREE.InstancedBufferAttribute(new Float32Array(extra), 4));
  g.setAttribute('aAire', new THREE.InstancedBufferAttribute(new Float32Array(aire), 3));
  g.instanceCount = lista.length;
  return g;
}

export function crearLaminas(base, textura, celdas, orden) {
  const { comunes } = base;
  return base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_LAMINAS,
    fragmentShader: FRAGMENTO_LAMINAS,
    premultipliedAlpha: true,
    uniforms: {
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte,
      uNiebla: comunes.uNiebla, uMapa: { value: textura }, uCeldas: { value: new THREE.Vector2(...celdas) },
    },
  }, orden);
}

/* ───── Una sola figura (animal, detalle) que se mueve desde JavaScript ───── */
const VERTICE_FIGURA = /* glsl */`
${GLSL_PANTALLA}
uniform vec4 uSitio; // x, y del punto de apoyo, ancho, alto
uniform vec4 uPose;  // giro, espejo (1 o -1), apoyo x, apoyo y
uniform vec2 uCeldas;
uniform float uCelda;
varying vec2 vUv, vPx;
void main() {
  vec2 p = vec2((position.x + 0.5 - uPose.z) * uSitio.z * uPose.y, (position.y - uPose.w) * uSitio.w);
  p = mat2(cos(uPose.x), sin(uPose.x), -sin(uPose.x), cos(uPose.x)) * p;
  vPx = uSitio.xy + p;
  float col = mod(uCelda, uCeldas.x);
  float fila = floor(uCelda / uCeldas.x);
  vUv = vec2((col + position.x + 0.5) / uCeldas.x, 1.0 - (fila + position.y) / uCeldas.y);
  gl_Position = aPantalla(vPx);
}
`;
const FRAGMENTO_FIGURA = /* glsl */`
uniform sampler2D uMapa;
uniform vec3 uTinte;
uniform float uCorte, uAlfa;
varying vec2 vUv, vPx;
void main() {
  vec4 c = texture(uMapa, vUv);
  if (c.a < 0.012) discard;
  c.rgb *= uTinte;
  gl_FragColor = c * uAlfa * (1.0 - smoothstep(uCorte - 2.0, uCorte + 2.0, vPx.y));
}
`;

export function crearFigura(base, textura, orden, celdas = [1, 1]) {
  const { comunes } = base;
  const uniforms = {
    uTam: comunes.uTam,
    uTinte: comunes.uTinte,
    uMapa: { value: textura },
    uSitio: { value: new THREE.Vector4() },
    uPose: { value: new THREE.Vector4(0, 1, 0.5, 0.5) },
    uCeldas: { value: new THREE.Vector2(...celdas) },
    uCelda: { value: 0 },
    uCorte: { value: 1e5 },
    uAlfa: { value: 1 },
  };
  const g = tira(1);
  g.instanceCount = 1;
  const objeto = base.poner(g, {
    vertexShader: VERTICE_FIGURA, fragmentShader: FRAGMENTO_FIGURA, premultipliedAlpha: true, uniforms,
  }, orden);
  return {
    objeto,
    sitio: uniforms.uSitio.value,
    poner({ x, y, w, h, giro = 0, espejo = 1, apoyoX = 0.5, apoyoY = 0.5, celda = 0, corte = 1e5, alfa = 1 }) {
      uniforms.uSitio.value.set(x, y, w, h);
      uniforms.uPose.value.set(giro, espejo, apoyoX, apoyoY);
      uniforms.uCelda.value = celda;
      uniforms.uCorte.value = corte;
      uniforms.uAlfa.value = alfa;
    },
  };
}

/* ───── Pétalos: caen girando con el viento, o se quedan asentados en el suelo ───── */
const VERTICE_PETALOS = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aEsquina;
attribute vec4 aCae;  // x, y de salida, velocidad de caída, tamaño
attribute vec4 aGiro; // fase, giro por segundo, ritmo de la vuelta, tono
uniform float uTiempo, uDeriva, uDesde, uRango;
varying vec2 vUv;
varying float vTono, vCara, vAlfa;
void main() {
  float mueve = step(0.001, aCae.z);
  float y = mix(aCae.y, uDesde + mod(aCae.y + uTiempo * aCae.z, uRango), mueve);
  float x = aCae.x;
  if (mueve > 0.5) x = mod(aCae.x + uDeriva * (16.0 + aCae.w * 2.5) + sin(uTiempo * 0.9 + aGiro.x) * 16.0 + 30.0, uTam.x + 60.0) - 30.0;
  float g = aGiro.x + uTiempo * aGiro.y * mueve;
  float vuelta = mix(0.3 + 0.2 * sin(aGiro.x * 7.0), cos(uTiempo * aGiro.z + aGiro.x * 3.0), mueve);
  vec2 l = aEsquina * aCae.w;
  l.y *= 0.3 + 0.7 * abs(vuelta);
  l = mat2(cos(g), sin(g), -sin(g), cos(g)) * l;
  vUv = aEsquina;
  vTono = aGiro.w;
  vCara = vuelta;
  /* Entran y salen de la franja sin aparecer de golpe. */
  vAlfa = mix(1.0, smoothstep(0.0, 40.0, y - uDesde) * (1.0 - smoothstep(uRango - 60.0, uRango, y - uDesde)), mueve);
  gl_Position = aPantalla(vec2(x, y) + l);
}
`;
export const GLSL_PETALO = /* glsl */`
/* Forma de pétalo con muesca en la punta; uv de -1 a 1. */
float petalo(vec2 q, float muesca) {
  float ancho = 0.74 * sqrt(max(0.0, 1.0 - q.x * q.x)) * (0.5 + 0.5 * smoothstep(-1.0, 0.5, q.x));
  float d = min(ancho - abs(q.y), 0.94 - muesca * max(0.0, 0.3 - abs(q.y)) - q.x);
  return smoothstep(0.0, 0.14, d);
}
`;
const FRAGMENTO_PETALOS = /* glsl */`
uniform vec3 uTinte, uColorA, uColorB, uColorC;
uniform float uMuesca;
varying vec2 vUv;
varying float vTono, vCara, vAlfa;
${GLSL_PETALO}
void main() {
  float a = petalo(vUv, uMuesca) * vAlfa;
  if (a < 0.02) discard;
  vec3 c = mix(uColorA, uColorB, smoothstep(-0.9, 0.7, vUv.x + (vTono - 0.5) * 0.8));
  c = mix(c, uColorC, step(0.72, vTono) * 0.7);
  c *= vCara < 0.0 ? 0.88 : 1.05;
  c *= 1.0 - 0.12 * smoothstep(0.0, 0.5, vUv.y);
  gl_FragColor = vec4(c * uTinte, a * 0.96);
}
`;

export function geometriaPetalos(lista) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
  g.setAttribute('aEsquina', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const cae = [];
  const giro = [];
  lista.forEach((p) => {
    cae.push(p.x, p.y, p.vel || 0, p.tam);
    giro.push(p.fase, p.giro || 0, p.ritmo || 0, p.tono);
  });
  g.setAttribute('aCae', new THREE.InstancedBufferAttribute(new Float32Array(cae), 4));
  g.setAttribute('aGiro', new THREE.InstancedBufferAttribute(new Float32Array(giro), 4));
  g.instanceCount = lista.length;
  return g;
}

const rgb = (hex) => ({ value: aColor(hex) });

export function crearPetalos(base, { colores, muesca }, orden) {
  const { comunes } = base;
  const rango = { uDesde: { value: 0 }, uRango: { value: 100 } };
  const objeto = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PETALOS,
    fragmentShader: FRAGMENTO_PETALOS,
    uniforms: Object.assign({
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uDeriva: comunes.uDeriva, uTinte: comunes.uTinte,
      uColorA: rgb(colores[0]), uColorB: rgb(colores[1]), uColorC: rgb(colores[2]), uMuesca: { value: muesca },
    }, rango),
  }, orden);
  return { objeto, desde: rango.uDesde, rango: rango.uRango };
}

/* ───── Trazos de lienzo que usan varios dibujos ───── */
export function degradado(g, x0, y0, x1, y1, paradas) {
  const d = g.createLinearGradient(x0, y0, x1, y1);
  paradas.forEach(([o, c]) => d.addColorStop(o, c));
  return d;
}

export function radial(g, x, y, r0, r1, paradas) {
  const d = g.createRadialGradient(x, y, r0, x, y, r1);
  paradas.forEach(([o, c]) => d.addColorStop(o, c));
  return d;
}

/* Hoja almendrada con su nervio. */
export function hoja(g, x, y, giro, largo, color, nervio = 'rgba(232, 244, 220, 0.55)') {
  g.save();
  g.translate(x, y);
  g.rotate(giro);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(largo * 0.34, largo * 0.34, 0, largo);
  g.quadraticCurveTo(-largo * 0.34, largo * 0.34, 0, 0);
  g.fill();
  g.strokeStyle = nervio;
  g.lineWidth = Math.max(0.6, largo * 0.045);
  g.beginPath();
  g.moveTo(0, largo * 0.1);
  g.quadraticCurveTo(largo * 0.05, largo * 0.5, 0, largo * 0.86);
  g.stroke();
  g.restore();
}

/* Óvalo relleno (cuerpos de animales: varios, con volumen por degradado). */
export function ovalo(g, x, y, rx, ry, relleno, giro = 0) {
  g.fillStyle = relleno;
  g.beginPath();
  g.ellipse(x, y, rx, ry, giro, 0, Math.PI * 2);
  g.fill();
}
