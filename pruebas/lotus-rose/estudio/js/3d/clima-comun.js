/*
  Lo que comparten los climas B a E: registro de piezas para liberar la memoria, hora del día,
  pintura en lienzos, láminas que se mecen, pétalos, lomas y cortezas. Como en comun.js, todo se
  coloca en píxeles CSS del lienzo, con el origen arriba a la izquierda.

  Las texturas pintadas van con el alfa premultiplicado: así los bordes de pétalos y animales no
  sacan un halo oscuro al reducirse.
*/
import { colorEn } from '../dia.js';
import { quieto } from '../estado.js';
import {
  THREE, GLSL_PANTALLA, aColor, material, malla, texturaRuido, lienzo, azarCon, cambiarGeometria,
} from './comun.js';

export const acotar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/*
  Sacudida de un árbol tocado: lo que está cerca del punto oscila y se calma en un segundo y medio.
  uSacude: x, y, radio, instante. uSacudeMas: fuerza, destello (solo el árbol de la noche).
*/
export const uniformesSacudida = () => ({
  uSacude: { value: new THREE.Vector4(0, 0, 1, -100) },
  uSacudeMas: { value: new THREE.Vector2() },
});
export const GLSL_SACUDIDA = /* glsl */`
uniform vec4 uSacude;
uniform vec2 uSacudeMas;
float cercaSacudida(vec2 q) { return 1.0 - smoothstep(0.55, 1.0, distance(q, uSacude.xy) / max(uSacude.z, 1.0)); }
float sacudida(vec2 q, float t) {
  float e = t - uSacude.w;
  if (e < 0.0 || e > 1.6) return 0.0;
  return sin(e * 17.0) * exp(-e * 3.0) * uSacudeMas.x * cercaSacudida(q);
}
float destello(vec2 q, float t) {
  float e = t - uSacude.w;
  if (e < 0.0 || e > 2.4) return 0.0;
  /* La luz prende donde se toca y recorre la copa como una onda. */
  float d = distance(q, uSacude.xy) / max(uSacude.z, 1.0);
  float frente = (d - e * 1.15) * 2.8;
  float onda = exp(-frente * frente) * (1.0 - smoothstep(1.2, 2.2, d)) * exp(-e * 0.7);
  float foco = exp(-d * d * 5.0) * exp(-e * 1.9);
  return smoothstep(0.0, 0.12, e) * (1.0 - smoothstep(1.8, 2.4, e)) * (onda + foco * 0.8) * uSacudeMas.y;
}
`;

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
    ...uniformesSacudida(),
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

/* Reflejo pintado en el agua (E): la misma geometría, volcada bajo `uLinea` y algo aplastada. */
export const GLSL_REFLEJO = /* glsl */`
uniform float uLinea;
vec2 reflejar(vec2 q, float t) {
  return vec2(q.x + sin(q.y * 0.23 + t * 1.3) * 2.4, uLinea + (uLinea - q.y) * 0.32);
}
`;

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
varying float vDestello;
${GLSL_SACUDIDA}
#ifdef REFLEJO
${GLSL_REFLEJO}
#endif
void main() {
  float lejos = position.y - aAire.z;
  vec2 p = vec2(position.x * aSitio.z, lejos * aSitio.w);
  p.x += (sin(uTiempo * 1.3 + aExtra.z + position.y * 1.7) * 0.7 + sin(uTiempo * 0.53 + aExtra.z * 2.1) * 0.3)
         * aExtra.w * lejos * lejos * (0.35 + uViento);
  float giro = aExtra.x + sin(uTiempo * 0.9 + aExtra.z * 3.0) * 0.035 * (0.3 + uViento) * step(0.001, aExtra.w);
  float tiembla = sacudida(aSitio.xy, uTiempo);
  giro += tiembla * 0.1;
  p = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * p;
  p.x += tiembla * 7.0;
  vDestello = destello(aSitio.xy, uTiempo);
  float col = mod(aExtra.y, uCeldas.x);
  float fila = floor(aExtra.y / uCeldas.x);
  vUv = vec2((col + position.x + 0.5) / uCeldas.x, 1.0 - (fila + position.y) / uCeldas.y);
  vAire = aAire.xy;
  vec2 q = aSitio.xy + p;
#ifdef REFLEJO
  q = reflejar(q, uTiempo);
#endif
  gl_Position = aPantalla(q);
}
`;
const FRAGMENTO_LAMINAS = /* glsl */`
uniform sampler2D uMapa;
uniform vec3 uTinte, uNiebla;
varying vec2 vUv;
varying vec2 vAire;
varying float vDestello;
void main() {
  vec4 c = texture(uMapa, vUv);
  if (c.a < 0.012) discard;
  c.rgb *= uTinte * vAire.x;
  c.rgb = mix(c.rgb, uNiebla * c.a, vAire.y);
  c.rgb += vec3(1.0, 0.74, 0.36) * vDestello * 0.5 * c.a;
#ifdef REFLEJO
  c *= 0.46;
#endif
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

/* Con `linea` (uniform) la malla es el reflejo en el agua de unas láminas. */
export function crearLaminas(base, textura, celdas, orden, linea) {
  const { comunes } = base;
  return base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_LAMINAS,
    fragmentShader: FRAGMENTO_LAMINAS,
    premultipliedAlpha: true,
    defines: linea ? { REFLEJO: 1 } : {},
    uniforms: Object.assign({
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte,
      uNiebla: comunes.uNiebla, uMapa: { value: textura }, uCeldas: { value: new THREE.Vector2(...celdas) },
      uSacude: comunes.uSacude, uSacudeMas: comunes.uSacudeMas,
    }, linea ? { uLinea: linea } : {}),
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

/* ───── Árboles que responden: se sacuden y sueltan sus hojas o flores desde donde se tocan ───── */
export const HOJAS = {
  sauce: { a: '#8CC790', b: '#F1FBD6', muesca: 0, ancho: 0.5, tam: 1.3 },
  cerezo: { a: '#D4487F', b: '#FFD6E4', muesca: 0.6, ancho: 1 },
  roble: { a: '#4F7044', b: '#BCCB7A', muesca: 0, ancho: 0.78 },
  glicina: { a: '#5A34A8', b: '#C9A6F2', muesca: 0.15, ancho: 0.95, tam: 1.2 },
  jacaranda: { a: '#7E62BC', b: '#E2D2F6', muesca: 0.1, ancho: 0.9 },
  flamboyan: { a: '#B3202C', b: '#FF8A52', muesca: 0.35, ancho: 0.8 },
  luz: { a: '#FFCE78', b: '#FFF8E6', muesca: 0.4, ancho: 0.85, luz: 1, tam: 1.15 },
};
const VIDA_HOJA = 4.2; // s
export const MAX_HOJAS = { escritorio: 72, movil: 24 };

/* Todo el vuelo se calcula en la tarjeta: desde JavaScript solo se apunta dónde y cuándo nacen. */
const VERTICE_CAIDA = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aEsquina;
attribute vec4 aNace;   // x, y, instante, tamaño
attribute vec4 aSale;   // velocidad x, velocidad y, fase, giro
attribute vec4 aColorA; // color, muesca
attribute vec4 aColorB; // color, ancho
attribute float aLuz;
uniform float uTiempo, uViento;
varying vec2 vUv;
varying vec4 vColorA, vColorB;
varying float vAlfa, vLuz;
void main() {
  float e = uTiempo - aNace.z;
  float viva = step(0.0, e) * step(e, ${VIDA_HOJA.toFixed(1)});
  e = max(e, 0.0);
  float freno = (1.0 - exp(-e * 3.0)) / 3.0;
  vec2 p = aNace.xy + aSale.xy * freno;
  p.x += (14.0 + 52.0 * uViento) * e * e * 0.32 + sin(e * 2.5 + aSale.z) * 20.0 * min(e, 1.0);
  p.y += (80.0 + 26.0 * sin(aSale.z * 3.0)) * (e - (1.0 - exp(-e * 2.0)) / 2.0);
  float g = aSale.z + e * aSale.w;
  float halo = 1.0 + aLuz * 1.1;
  vec2 l = aEsquina * aNace.w * halo * viva;
  l.y *= mix(0.35 + 0.65 * abs(cos(e * 4.2 + aSale.z)), 1.0, aLuz * 0.6);
  p += mat2(cos(g), sin(g), -sin(g), cos(g)) * l;
  vUv = aEsquina * halo;
  vColorA = aColorA;
  vColorB = aColorB;
  vLuz = aLuz;
  vAlfa = viva * smoothstep(0.0, 0.07, e) * (1.0 - smoothstep(${(VIDA_HOJA - 1).toFixed(1)}, ${VIDA_HOJA.toFixed(1)}, e));
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_CAIDA = /* glsl */`
uniform vec3 uTinte;
varying vec2 vUv;
varying vec4 vColorA, vColorB;
varying float vAlfa, vLuz;
${GLSL_PETALO}
void main() {
  float forma = petalo(vec2(vUv.x, vUv.y / vColorB.a), vColorA.a);
  float a = max(forma, exp(-dot(vUv, vUv) * 1.5) * 0.7 * vLuz) * vAlfa;
  if (a < 0.02) discard;
  vec3 c = mix(vColorA.rgb, vColorB.rgb, smoothstep(-0.9, 0.8, vUv.x));
  c *= 1.0 - 0.14 * smoothstep(0.0, 0.4, vUv.y);
  gl_FragColor = vec4(c * mix(uTinte, vec3(1.0), vLuz), a);
}
`;

/* Un grupo fijo de `max` hojas que se reutiliza en círculo: tocar mucho no crea nada nuevo. */
function crearCaida(base, orden, max) {
  const { comunes } = base;
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
  g.setAttribute('aEsquina', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const atributos = { aNace: 4, aSale: 4, aColorA: 4, aColorB: 4, aLuz: 1 };
  Object.entries(atributos).forEach(([nombre, tam]) => {
    atributos[nombre] = new THREE.InstancedBufferAttribute(new Float32Array(max * tam), tam);
    g.setAttribute(nombre, atributos[nombre]);
  });
  const { aNace, aSale, aColorA, aColorB, aLuz } = atributos;
  const colores = new Map(Object.values(HOJAS).map((h) => [h, [aColor(h.a), aColor(h.b)]]));
  g.instanceCount = max;
  const objeto = base.poner(g, {
    vertexShader: VERTICE_CAIDA,
    fragmentShader: FRAGMENTO_CAIDA,
    uniforms: { uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte },
  }, orden);
  let siguiente = 0;
  const borrar = () => {
    for (let i = 0; i < max; i += 1) aNace.setXYZW(i, 0, 0, -100, 0);
    aNace.needsUpdate = true;
    objeto.visible = false;
  };
  borrar();
  return {
    borrar,
    soltar(x, y, cuantas, hoja, escala) {
      const [a, b] = colores.get(hoja);
      for (let i = 0; i < cuantas; i += 1) {
        const rumbo = (i / cuantas) * Math.PI * 2 + Math.random();
        const fuerza = 30 + Math.random() * 70;
        aNace.setXYZW(siguiente, x + Math.cos(rumbo) * 14, y + Math.sin(rumbo) * 12, comunes.uTiempo.value + (i / cuantas) * 0.45 - 0.04,
          (8.5 + Math.random() * 4) * escala * (hoja.tam || 1));
        aSale.setXYZW(siguiente, Math.cos(rumbo) * fuerza, Math.sin(rumbo) * fuerza * 0.7 - 35, Math.random() * 6.28, (Math.random() - 0.5) * 6);
        aColorA.setXYZW(siguiente, a.x, a.y, a.z, hoja.muesca);
        aColorB.setXYZW(siguiente, b.x, b.y, b.z, hoja.ancho);
        aLuz.setX(siguiente, hoja.luz || 0);
        siguiente = (siguiente + 1) % max;
      }
      Object.values(atributos).forEach((atributo) => { atributo.needsUpdate = true; });
      objeto.visible = true;
    },
    vivas() {
      let n = 0;
      for (let i = 0; i < max; i += 1) {
        const edad = comunes.uTiempo.value - aNace.getZ(i);
        if (edad > -0.1 && edad < VIDA_HOJA) n += 1;
      }
      return n;
    },
  };
}

/*
  `buscar(x, y)` dice qué árbol hay en ese punto: { tipo, clave, radio, mueve } o null. `mueve`
  cambia de sitio la sacudida (el roble: se toca el tronco y tiembla la rama).
*/
export function crearArboles(base, { movil, orden, buscar }) {
  const { comunes } = base;
  const max = movil ? MAX_HOJAS.movil : MAX_HOJAS.escritorio;
  const caida = crearCaida(base, orden, max);
  const escala = movil ? 0.9 : 1;
  let sacudidas = 0;
  let encima = null;
  let pasada = -100;

  function sacudir(x, y, arbol, fuerza, cuantas) {
    const [sx, sy] = arbol.mueve || [x, y];
    comunes.uSacude.value.set(sx, sy, arbol.radio, comunes.uTiempo.value);
    comunes.uSacudeMas.value.set(fuerza, arbol.tipo === 'luz' ? fuerza : 0);
    caida.soltar(x, y, cuantas, HOJAS[arbol.tipo], escala);
  }

  return {
    tocar(x, y) {
      const arbol = buscar(x, y);
      if (!arbol) return false;
      sacudir(x, y, arbol, 1, movil ? 8 : 16);
      sacudidas += 1;
      return true;
    },
    /* El cursor por la copa: un temblor leve y una o dos hojas, sin repetir a cada píxel. */
    pasar(x, y) {
      const arbol = buscar(x, y);
      const desde = comunes.uTiempo.value - pasada;
      if (arbol && desde > (arbol.clave === encima ? 2.6 : 0.9)) {
        sacudir(x, y, arbol, 0.45, Math.random() < 0.5 ? 1 : 2);
        pasada = comunes.uTiempo.value;
      }
      encima = arbol && arbol.clave;
      return Boolean(arbol);
    },
    borrar() {
      caida.borrar();
      comunes.uSacude.value.w = -100;
      pasada = -100;
    },
    info: () => ({ hojas: caida.vivas(), sacudidas }),
  };
}

/* El primer óvalo { x, y, rx, ry } que contiene el punto, con su número como clave. */
export function enOvalos(lista, x, y) {
  const i = lista.findIndex((o) => ((x - o.x) / o.rx) ** 2 + ((y - o.y) / o.ry) ** 2 <= 1);
  return i < 0 ? null : Object.assign({ clave: i }, lista[i]);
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

/* ───── Lomas (D y E): el perfil se calcula aquí para poder plantar cosas encima ───── */

/* Curva suave por los puntos [x, y], dados en partes del ancho y del alto. */
export function perfilPor(puntos, W, H) {
  const p = puntos.map(([x, y]) => [x * W, y * H]);
  const en = (i) => p[acotar(i, 0, p.length - 1)];
  return (x) => {
    let i = 0;
    while (i < p.length - 2 && x > p[i + 1][0]) i += 1;
    const u = acotar((x - p[i][0]) / (p[i + 1][0] - p[i][0]));
    const [a, b, c, d] = [en(i - 1)[1], p[i][1], p[i + 1][1], en(i + 2)[1]];
    return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  };
}

/*
  Malla de una loma desde su perfil hasta abajo. aHondo: píxeles bajo la cresta; aLuz: cuánto mira
  la ladera hacia la luz que está en `solX`.
*/
export function geometriaLoma(perfil, W, H, solX) {
  const pos = [];
  const hondo = [];
  const luz = [];
  const indices = [];
  const filas = [-1.5, 0, 5, 16, 46];
  const columnas = Math.ceil((W + 24) / 9);
  for (let c = 0; c <= columnas; c += 1) {
    const x = -12 + ((W + 24) * c) / columnas;
    const y = perfil(x);
    const ladera = (perfil(x + 7) - perfil(x - 7)) / 14;
    const mira = acotar(0.45 + ladera * Math.sign(solX - x) * 2.6);
    filas.concat(Math.max(60, H + 4 - y)).forEach((f) => {
      pos.push(x, y + f, 0);
      hondo.push(f);
      luz.push(mira);
    });
    if (c < columnas) {
      const n = filas.length + 1;
      for (let f = 0; f < n - 1; f += 1) {
        const a = c * n + f;
        indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aHondo', new THREE.Float32BufferAttribute(hondo, 1));
  g.setAttribute('aLuz', new THREE.Float32BufferAttribute(luz, 1));
  g.setIndex(indices);
  return g;
}

const VERTICE_LOMA = /* glsl */`
${GLSL_PANTALLA}
attribute float aHondo, aLuz;
varying float vHondo, vLuz;
varying vec2 vPx;
void main() { vHondo = aHondo; vLuz = aLuz; vPx = position.xy; gl_Position = aPantalla(position.xy); }
`;
const FRAGMENTO_LOMA = /* glsl */`
uniform vec2 uTam, uSol;
uniform vec3 uArriba, uAbajo, uBruma, uFilo, uTinte;
uniform float uFondo, uCuanta, uFuerza;
uniform sampler2D uRuido;
varying float vHondo, vLuz;
varying vec2 vPx;
void main() {
  float grano = texture(uRuido, vPx / vec2(150.0, 90.0)).r;
  float hierba = texture(uRuido, vec2((vPx.x + vPx.y * 0.35) / 34.0, vPx.y / 70.0)).g;
  vec3 c = mix(uArriba, uAbajo, smoothstep(0.0, uFondo, vHondo + (grano - 0.5) * 26.0));
  c *= 0.93 + 0.10 * grano + 0.07 * hierba;
  /* La luz entra por el lado del sol: baña la cresta cercana y perfila las laderas que la miran. */
  float lado = exp(-pow((vPx.x - uSol.x) / (uTam.x * 0.46 + 140.0), 2.0));
  c = mix(c, uFilo, lado * 0.26 * uFuerza * (1.0 - smoothstep(0.0, 70.0, vHondo)));
  c = mix(c, uFilo, exp(-max(vHondo, 0.0) / 3.5) * vLuz * (0.35 + 0.6 * lado) * uFuerza);
  /* La bruma del pie separa esta loma de la siguiente. */
  c = mix(c, uBruma, uCuanta * smoothstep(uFondo * 0.25, uFondo * 1.1, vHondo + (grano - 0.5) * 34.0));
  gl_FragColor = vec4(c * uTinte, smoothstep(-1.5, 0.6, vHondo));
}
`;

/* `uSol` es compartido con el clima: la luz se mueve sin rehacer las lomas. */
export function crearLoma(base, { arriba, abajo, bruma, filo, cuanta = 0, fuerza = 1, sol }, orden) {
  const { comunes } = base;
  const uFondo = { value: 100 };
  const objeto = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_LOMA,
    fragmentShader: FRAGMENTO_LOMA,
    uniforms: {
      uTam: comunes.uTam, uTinte: comunes.uTinte, uRuido: comunes.uRuido, uSol: sol, uFondo,
      uArriba: rgb(arriba), uAbajo: rgb(abajo), uBruma: rgb(bruma), uFilo: rgb(filo),
      uCuanta: { value: cuanta }, uFuerza: { value: fuerza },
    },
  }, orden);
  return { objeto, fondo: uFondo };
}

/* ───── Troncos y ramas (D y E): cintas con la luz por el lado que mire a ella ───── */
const VERTICE_TRONCO = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta; // lado, avance, rama, clase
varying vec4 vCinta;
varying vec2 vPx;
void main() { vCinta = aCinta; vPx = position.xy; gl_Position = aPantalla(position.xy); }
`;
const FRAGMENTO_TRONCO = /* glsl */`
uniform vec3 uOscuro, uMedio, uFilo, uTinte;
uniform vec2 uLuz; // hacia la luz, en coordenadas de ventana (y hacia arriba)
uniform sampler2D uRuido;
varying vec4 vCinta;
varying vec2 vPx;
void main() {
  float l = vCinta.x;
  /* El lado crece a lo ancho de la cinta: su pendiente en pantalla dice hacia dónde mira cada borde. */
  vec2 n = vec2(dFdx(l), dFdy(l));
  float cara = l * dot(n / max(length(n), 1e-5), uLuz);
  float veta = texture(uRuido, vec2(l * 0.55 + vCinta.z * 0.29, vCinta.y * 2.4 + vCinta.z * 0.13)).g;
  vec3 c = mix(uOscuro, uMedio, smoothstep(-0.7, 0.3, cara + (veta - 0.5) * 0.9));
  c *= 0.82 + 0.36 * smoothstep(0.3, 0.68, veta);
  c = mix(c, uFilo, smoothstep(0.35, 0.95, cara) * 0.85);
  gl_FragColor = vec4(c * uTinte, 1.0 - smoothstep(0.84, 1.0, abs(l)));
}
`;

export function crearTroncos(base, { oscuro, medio, filo, luz }, orden) {
  const { comunes } = base;
  return base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_TRONCO,
    fragmentShader: FRAGMENTO_TRONCO,
    uniforms: {
      uTam: comunes.uTam, uTinte: comunes.uTinte, uRuido: comunes.uRuido,
      uOscuro: rgb(oscuro), uMedio: rgb(medio), uFilo: rgb(filo), uLuz: { value: new THREE.Vector2(...luz).normalize() },
    },
  }, orden);
}

/* Matas de hierba o pétalos en vuelo comparten la franja de cuatro vértices por pieza. */
export function cuadroInstanciado(atributos, cuantos) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
  g.setAttribute('aEsquina', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  Object.entries(atributos).forEach(([nombre, { datos, tam }]) => {
    g.setAttribute(nombre, new THREE.InstancedBufferAttribute(new Float32Array(datos), tam));
  });
  g.instanceCount = cuantos;
  return g;
}

/* ───── Hierba al viento (D y E): briznas en cintas; el dato a de cada una dice cuánta luz le da ───── */
const VERTICE_PASTO = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta;
uniform float uTiempo, uViento;
varying vec4 vCinta;
void main() {
  vCinta = aCinta;
  vec2 p = position.xy;
  p.x += (sin(uTiempo * 1.6 + aCinta.w + p.x * 0.025) - 0.5 * uViento) * aCinta.y * aCinta.y * (1.0 + 6.0 * uViento);
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_PASTO = /* glsl */`
uniform vec3 uTinte, uRaiz, uPunta, uEncendida;
varying vec4 vCinta;
void main() {
  vec3 punta = mix(uPunta, uEncendida, vCinta.z);
  vec3 c = mix(uRaiz, punta, smoothstep(0.1, 1.0, vCinta.y)) * (1.0 + 0.12 * vCinta.x);
  gl_FragColor = vec4(c * uTinte, 1.0);
}
`;

export function crearPasto(base, { raiz, punta, encendida }, orden) {
  const { comunes } = base;
  return base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PASTO,
    fragmentShader: FRAGMENTO_PASTO,
    uniforms: {
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte,
      uRaiz: rgb(raiz), uPunta: rgb(punta), uEncendida: rgb(encendida),
    },
  }, orden);
}

/*
  ───── Pétalos rojos del directo: nacen en el flamboyán de D y el viento los lleva a todos los climas ─────
  Solo se ven con el directo encendido y nunca con el movimiento parado.
*/
const VERTICE_ROJOS = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aEsquina;
attribute vec4 aNace; // x, y, desfase, tamaño
attribute vec4 aSale; // velocidad x, velocidad y, fase, giro
uniform float uTiempo, uViento;
varying vec2 vUv;
varying float vAlfa;
void main() {
  float edad = mod(uTiempo + aNace.z, 11.0);
  vec2 p = aNace.xy + aSale.xy * edad
         + vec2(-20.0 * uViento * edad + sin(edad * 1.7 + aSale.z) * 14.0, sin(edad * 1.1 + aSale.z * 2.0) * 9.0);
  float g = aSale.z + edad * aSale.w;
  vec2 l = aEsquina * aNace.w;
  l.y *= 0.35 + 0.65 * abs(cos(edad * 2.4 + aSale.z));
  p += mat2(cos(g), sin(g), -sin(g), cos(g)) * l;
  vUv = aEsquina;
  vAlfa = smoothstep(0.0, 0.5, edad) * (1.0 - smoothstep(9.0, 11.0, edad));
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_ROJOS = /* glsl */`
uniform vec3 uTinte;
varying vec2 vUv;
varying float vAlfa;
${GLSL_PETALO}
void main() {
  float a = petalo(vUv, 0.3) * vAlfa;
  if (a < 0.02) discard;
  vec3 c = mix(vec3(0.70, 0.125, 0.17), vec3(0.90, 0.36, 0.32), smoothstep(-0.6, 0.9, vUv.x));
  gl_FragColor = vec4(c * uTinte, a);
}
`;

/*
  `poner` añade la malla a la escena y la libera al desmontar. Fuera de D llegan de lejos: pocos,
  más pequeños y repartidos por todo el ancho, para acompañar sin competir con el clima.
*/
export function crearRojos({ comunes, poner, movil }, orden) {
  const objeto = poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_ROJOS,
    fragmentShader: FRAGMENTO_ROJOS,
    uniforms: { uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte },
  }, orden);
  objeto.visible = false;
  let cuantos = 0;
  let particulas = 1;
  const ajustar = () => { objeto.geometry.instanceCount = Math.ceil(cuantos * particulas); };
  return {
    /* `copa`: de dónde salen en D ({ x, y, ancho, alto }). Sin ella, llegan con el viento. */
    medir({ W, H, chico }, copa) {
      const azar = azarCon(79);
      cuantos = Math.round((copa ? 84 : 30) / (movil ? 3 : 1));
      const nace = [];
      const sale = [];
      for (let i = 0; i < cuantos; i += 1) {
        if (copa) nace.push(copa.x + azar.entre(-0.45, 0.45) * copa.ancho, copa.y + azar.entre(-0.14, 0.2) * copa.alto);
        else nace.push(azar.entre(0.16, 1.12) * W, azar.entre(-0.04, 0.62) * H);
        nace.push(azar.entre(0, 11), copa ? azar.entre(4, 7.5) * chico : azar.entre(3.4, 6) * chico);
        sale.push(azar.entre(-0.075, -0.018) * W, (copa ? azar.entre(-0.024, 0.012) : azar.entre(0.008, 0.034)) * H,
          azar.entre(0, 6.28), azar.entre(-2.4, 2.4));
      }
      cambiarGeometria(objeto, cuadroInstanciado({ aNace: { datos: nace, tam: 4 }, aSale: { datos: sale, tam: 4 } }, cuantos));
      ajustar();
    },
    mirar() { objeto.visible = document.documentElement.classList.contains('en-directo') && !quieto(); },
    calidad(nivel) {
      particulas = nivel.particulas;
      ajustar();
    },
    cuantos: () => (objeto.visible ? objeto.geometry.instanceCount : 0),
  };
}
