/*
  Clima E, el árbol de la noche: cielo con estrellas, aurora rosada en cortinas y alguna estrella
  fugaz; lomas lejanas en bruma; un baniano gigante de tronco trenzado, raíces que brillan, raíces
  aéreas y copa de siete lóbulos (el loto del amanecer, invertido), sobre una isla que se refleja en
  el agua. La luz sube de las raíces al tronco y a la copa. Comparte encuadre con las pinturas de arte/e/ (se hornean de aquí):
  el árbol se describe en las mismas coordenadas de 800 x 700.

  Las redes son las luciérnagas que ya están en el HTML; aquí solo suben chispas.

  Contrato de un clima: medir(), actualizar(t, dt, viento), calidad(nivel), tocar(x, y),
  quieto(t), info() y destruir().
*/
import { escucharToques } from '../toques.js';
import {
  THREE, GLSL_PANTALLA, aColor, cintas, cuadros, cambiarGeometria, azarCon, cubica,
} from './comun.js';
import {
  acotar, crearBase, crearLaminas, geometriaLaminas, perfilPor, geometriaLoma, crearLoma, crearPasto,
  crearRojos, cuadroInstanciado, GLSL_REFLEJO, radial, hoja, ovalo, crearArboles, enOvalos,
} from './clima-comun.js';

/* Dónde monta el integrador este clima. */
export const MONTAJE = { seccion: '#redes', ancla: '.escena', imagenes: {} };

/* ═════ Dibujos ═════ */

const FOLLAJES = [
  ['#3F2466', '#5A347C', '#7A4A94', '#9C62AA'],
  ['#74397F', '#A45494', '#CC76AA', '#EC9CC0'],
  ['#B75E98', '#E184B0', '#F4A6C0', '#FBD3E2'],
  ['#EE9DBE', '#F9CBDA', '#FFEFF2', '#FFE6D2'],
];

/* Macizo de hojas y flores que dan luz: las de arriba más claras, borde desflecado. */
function pintarFollaje(g, cx, cy, tonos, semilla, claro) {
  const azar = azarCon(semilla);
  g.fillStyle = radial(g, cx, cy, 8, 120, [[0, `rgba(244, 166, 192, ${claro ? 0.34 : 0.12})`], [1, 'rgba(244, 166, 192, 0)']]);
  g.fillRect(cx - 128, cy - 128, 256, 256);
  const nudos = Array.from({ length: 10 }, (_, i) => (i === 0 ? [0, 0, 62] : [
    Math.cos(i * 0.7 + azar()) * azar.entre(34, 66), Math.sin(i * 0.7 + azar()) * azar.entre(26, 52), azar.entre(24, 42),
  ]));
  Array.from({ length: 250 }, () => {
    const [nx, ny, nr] = nudos[Math.floor(azar() * nudos.length)];
    const a = azar() * Math.PI * 2;
    const d = Math.sqrt(azar()) * nr;
    const x = nx + Math.cos(a) * d;
    const y = ny + Math.sin(a) * d * 0.85;
    return { x, y, luz: acotar(0.5 - y / 150 - (Math.sin(a) * d) / nr * 0.34 + azar.entre(-0.16, 0.16)), a };
  }).sort((p, q) => p.luz - q.luz).forEach((f) => {
    const color = tonos[Math.min(3, Math.floor(f.luz * 4))];
    hoja(g, cx + f.x, cy + f.y, f.a - Math.PI / 2 + azar.entre(-0.6, 0.6), azar.entre(12, 21), color, 'rgba(255, 236, 244, 0.22)');
  });
  for (let i = 0; i < 26; i += 1) {
    const a = azar() * Math.PI * 2;
    const d = Math.sqrt(azar()) * 76;
    const x = cx + Math.cos(a) * d;
    const y = cy + Math.sin(a) * d * 0.7 - 8;
    const r = azar.entre(3, 5.4);
    for (let k = 0; k < 5; k += 1) {
      const b = (k / 5) * Math.PI * 2 + i;
      ovalo(g, x + Math.cos(b) * r * 0.75, y + Math.sin(b) * r * 0.75, r * 0.62, r * 0.46, tonos[3], b);
    }
    ovalo(g, x, y, r * 0.4, r * 0.4, '#FFE9B8');
  }
}

function atlasFollaje(g) {
  [[128, 128], [384, 128], [128, 384], [384, 384]].forEach(([x, y], i) => pintarFollaje(g, x, y, FOLLAJES[i], 17 + i * 13, i > 1));
}

/* ═════ Shaders propios ═════ */

const VERTICE_PLANO = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aUv;
varying vec2 vPx, vUv;
void main() { vPx = position.xy; vUv = aUv; gl_Position = aPantalla(position.xy); }
`;

/* Cortinas estrechas de aurora, con estrías que se mueven despacio. */
const FRAGMENTO_AURORA = /* glsl */`
uniform vec2 uTam;
uniform float uTiempo;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  float y = vPx.y / uTam.y;
  float alto = smoothstep(0.0, 0.2, y) * (1.0 - smoothstep(0.32, 0.64, y));
  float luz = 0.0;
  for (int i = 0; i < 4; i++) {
    float f = float(i);
    float centro = uTam.x * (i == 0 ? 0.08 : (i == 1 ? 0.25 : (i == 2 ? 0.76 : 0.93)));
    /* Ondulación larga y lenta: una cortina, no un zigzag. */
    float onda = sin(vPx.y / 190.0 + uTiempo * 0.16 + f * 2.3) * 16.0 + sin(vPx.y / 420.0 - uTiempo * 0.09 + f) * 22.0;
    float dx = (vPx.x - centro - onda - (y - 0.3) * uTam.x * 0.07) / (14.0 + uTam.x * (i == 2 ? 0.038 : 0.026));
    float estrias = 0.5 + 0.9 * smoothstep(0.34, 0.72, texture(uRuido, vec2((vPx.x - onda - (y - 0.3) * uTam.x * 0.07) / 58.0 + f * 0.5, uTiempo * 0.011)).g);
    float largo = 0.65 + 0.7 * texture(uRuido, vec2(vPx.x / 260.0 + f * 0.3, vPx.y / 520.0 - uTiempo * 0.006)).r;
    luz += exp(-dx * dx * 2.2) * estrias * largo * (i == 1 || i == 3 ? 0.7 : 1.0);
  }
  vec3 c = mix(vec3(0.62, 0.50, 0.86), vec3(0.96, 0.62, 0.76), smoothstep(0.08, 0.38, y));
  gl_FragColor = vec4(c, clamp(luz * alto * 0.4, 0.0, 0.62));
}
`;

/* Una estrella fugaz cada ocho segundos, cada vez por otro sitio. */
const FRAGMENTO_FUGAZ = /* glsl */`
uniform vec2 uTam;
uniform float uTiempo;
varying vec2 vPx;
void main() {
  float ciclo = 8.0;
  float k = floor((uTiempo + 6.5) / ciclo);
  float t = fract((uTiempo + 6.5) / ciclo) * ciclo;
  if (t > 1.25) discard;
  float azar = fract(sin(k * 91.7) * 43758.5453);
  float lado = azar > 0.5 ? 1.0 : -1.0;
  vec2 dir = normalize(vec2(lado, 0.42));
  vec2 nace = vec2(uTam.x * (lado > 0.0 ? 0.04 + azar * 0.3 : 0.66 + azar * 0.3), uTam.y * (0.05 + fract(azar * 7.3) * 0.16));
  vec2 punta = nace + dir * t * min(uTam.x * 0.55, 620.0);
  vec2 q = vPx - punta;
  float atras = clamp(-dot(q, dir), 0.0, 110.0);
  float d = length(q + dir * atras);
  float cola = 1.0 - atras / 110.0;
  float a = (exp(-d * d / (0.6 + 2.2 * cola)) * cola + exp(-dot(q, q) / 14.0)) * smoothstep(0.0, 0.2, t) * (1.0 - smoothstep(0.75, 1.25, t));
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.96, 0.74, 0.86), vec3(1.0, 0.97, 0.88), cola), min(a, 1.0));
}
`;

/* Resplandor alrededor de la copa y sobre las raíces; respira muy despacio. */
const FRAGMENTO_HALO = /* glsl */`
uniform float uTiempo;
uniform vec4 uCopa, uPie; // centro y radios
varying vec2 vPx;
void main() {
  float a = exp(-dot((vPx - uCopa.xy) / uCopa.zw, (vPx - uCopa.xy) / uCopa.zw) * 2.1) * (0.46 + 0.07 * sin(uTiempo * 0.7));
  float b = exp(-dot((vPx - uPie.xy) / uPie.zw, (vPx - uPie.xy) / uPie.zw) * 2.4) * (0.42 + 0.08 * sin(uTiempo * 1.1 + 2.0));
  float t = a + b;
  if (t < 0.008) discard;
  gl_FragColor = vec4(mix(vec3(0.96, 0.56, 0.76), vec3(0.98, 0.80, 0.62), b / t), t);
}
`;

/* El agua: casi quieta, con trazos horizontales de la luz del árbol. */
const FRAGMENTO_AGUA = /* glsl */`
uniform vec2 uTam;
uniform float uTiempo, uLinea, uCentro;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  float borde = uLinea + (texture(uRuido, vec2(vPx.x / 130.0, 0.27)).r - 0.5) * 9.0 + sin(vPx.x / 90.0) * 2.0;
  float dy = vPx.y - borde;
  if (dy < -1.0) discard;
  float k = clamp(dy / max(1.0, uTam.y - uLinea), 0.0, 1.0);
  vec3 c = mix(vec3(0.165, 0.122, 0.33), vec3(0.082, 0.063, 0.18), k);
  float hondo = 1.0 / (0.3 + k);
  float onda = texture(uRuido, vec2(vPx.x / 260.0 + sin(uTiempo * 0.2 + k * 9.0) * 0.02, hondo * 2.3 + uTiempo * 0.011)).g;
  float trazo = smoothstep(0.60, 0.74, onda);
  float cerca = exp(-pow((vPx.x - uCentro) / (uTam.x * 0.2 + 90.0 + dy * 0.7), 2.0));
  c = mix(c, vec3(0.45, 0.31, 0.62), trazo * 0.45);
  c = mix(c, vec3(0.96, 0.62, 0.76), trazo * cerca * 0.55 * (1.0 - k * 0.5));
  c += vec3(0.95, 0.76, 0.50) * cerca * smoothstep(0.66, 0.80, onda) * 0.35;
  c = mix(c, vec3(0.56, 0.36, 0.64), (1.0 - smoothstep(0.0, 7.0, dy)) * (0.4 + 0.4 * cerca));
  gl_FragColor = vec4(c, smoothstep(-1.0, 1.0, dy));
}
`;

/*
  Hebras del árbol: volumen redondo por el ancho y una luz que viaja. aCinta = (lado, avance,
  inicio, tramo): inicio + avance * tramo es el camino desde la punta de la raíz hasta la copa.
*/
const VERTICE_HEBRA = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta;
uniform float uTiempo;
varying vec4 vCinta;
#ifdef REFLEJO
${GLSL_REFLEJO}
#endif
void main() {
  vCinta = aCinta;
  vec2 q = position.xy;
#ifdef REFLEJO
  q = reflejar(q, uTiempo);
#endif
  gl_Position = aPantalla(q);
}
`;
const FRAGMENTO_HEBRA = /* glsl */`
uniform vec3 uOscuro, uMedio, uFilo, uLuzViva;
uniform float uTiempo, uBrillo, uAlfa, uPulso, uAlPie;
uniform sampler2D uRuido;
varying vec4 vCinta;
void main() {
  float l = vCinta.x;
  float camino = vCinta.z + vCinta.y * vCinta.w;
  float veta = texture(uRuido, vec2(l * 0.4 + vCinta.z * 3.1, vCinta.y * 2.2 + vCinta.w)).g;
  float redondo = sqrt(max(0.0, 1.0 - l * l));
  vec3 c = mix(uOscuro, uMedio, smoothstep(0.1, 1.0, redondo * (0.55 + 0.9 * veta)));
  /* La luz de la copa perfila un solo borde: da volumen. */
  c = mix(c, uFilo, smoothstep(0.45, 0.92, l) * 0.62);
  /* La luz nace del suelo: el pie del tronco se enciende y hacia arriba queda en sombra. */
  c = mix(c, vec3(0.98, 0.66, 0.60), exp(-pow((camino - 0.29) / 0.09, 2.0)) * uAlPie * (0.25 + 0.75 * redondo));
  float pulso = exp(-pow((fract(camino * 1.45 - uTiempo * 0.17) - 0.5) * 7.0, 2.0));
  c = mix(c, uLuzViva, clamp(uBrillo + pulso * uPulso, 0.0, 1.0) * redondo);
  float a = (1.0 - smoothstep(0.82, 1.0, abs(l))) * uAlfa;
#ifdef REFLEJO
  a *= 0.5;
#endif
  gl_FragColor = vec4(c, a);
}
`;

/* Relleno de cada lóbulo: un pétalo de loto, con nervios y el borde difuminado (no una burbuja). */
const FRAGMENTO_LOBULO = /* glsl */`
uniform float uTiempo;
uniform sampler2D uRuido;
varying vec4 vCinta;
void main() {
  float l = abs(vCinta.x);
  float u = vCinta.y;
  float veta = texture(uRuido, vec2(vCinta.x * 0.7 + vCinta.z * 0.37, u * 0.8 + vCinta.z * 0.11)).r;
  vec3 c = mix(vec3(0.27, 0.16, 0.46), vec3(0.70, 0.36, 0.66), smoothstep(0.1, 0.8, u + (veta - 0.5) * 0.5));
  c = mix(c, vec3(0.97, 0.68, 0.80), smoothstep(0.68, 1.0, u));
  float nervios = pow(0.5 + 0.5 * cos(vCinta.x * 15.0), 6.0) * (1.0 - l) * u;
  c = mix(c, vec3(1.0, 0.84, 0.90), nervios * 0.4);
  float pulso = exp(-pow((fract((0.75 + u * 0.25) * 1.45 - uTiempo * 0.17) - 0.5) * 7.0, 2.0));
  c += vec3(0.16, 0.10, 0.08) * pulso;
  float a = 0.56 * (1.0 - smoothstep(0.35, 1.0, l + (veta - 0.5) * 0.35));
#ifdef REFLEJO
  a *= 0.42;
#endif
  gl_FragColor = vec4(c, a);
}
`;

const VERTICE_ESTRELLAS = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aEsquina;
attribute vec4 aEstrella; // x, y, tamaño, fase
uniform float uTiempo;
varying vec2 vUv;
varying float vLuz, vTono;
void main() {
  vUv = aEsquina;
  vTono = step(0.7, fract(aEstrella.w * 3.7));
  vLuz = 0.55 + 0.45 * sin(uTiempo * (0.6 + fract(aEstrella.w) * 1.4) + aEstrella.w * 7.0);
  gl_Position = aPantalla(aEstrella.xy + aEsquina * aEstrella.z);
}
`;
const FRAGMENTO_ESTRELLAS = /* glsl */`
varying vec2 vUv;
varying float vLuz, vTono;
void main() {
  float r = length(vUv);
  float cruz = max(0.0, 1.0 - abs(vUv.x * vUv.y) * 26.0) * max(0.0, 1.0 - r);
  float a = (1.0 - smoothstep(0.18, 0.42, r) + cruz * 0.6) * vLuz;
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.98, 0.97, 0.96), vec3(0.95, 0.82, 0.55), vTono), min(a, 1.0));
}
`;

/* Chispas que suben de las raíces (de noche, los pétalos son luz). */
const VERTICE_CHISPAS = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aEsquina;
attribute vec4 aSube; // x, y de salida, fase, tamaño
uniform float uTiempo, uViento, uAlto;
varying vec2 vUv;
varying float vAlfa;
void main() {
  float u = fract(uTiempo * (0.045 + 0.03 * fract(aSube.z * 2.3)) + aSube.z);
  vec2 p = vec2(aSube.x + sin(u * 9.0 + aSube.z * 17.0) * 14.0 + u * (uViento - 0.5) * 34.0, aSube.y - u * uAlto);
  vUv = aEsquina;
  vAlfa = smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.55, 1.0, u)) * (0.7 + 0.3 * sin(uTiempo * 2.6 + aSube.z * 40.0));
  gl_Position = aPantalla(p + aEsquina * aSube.w);
}
`;
const FRAGMENTO_CHISPAS = /* glsl */`
varying vec2 vUv;
varying float vAlfa;
void main() {
  float r = length(vUv);
  float a = (1.0 - smoothstep(0.22, 0.45, r) + pow(max(0.0, 1.0 - r), 2.0) * 0.6) * vAlfa;
  if (a < 0.02) discard;
  gl_FragColor = vec4(mix(vec3(0.96, 0.66, 0.76), vec3(1.0, 0.92, 0.70), 1.0 - smoothstep(0.1, 0.5, r)), min(a, 1.0));
}
`;

/* ═════ Composición ═════ */

/* Lóbulos como en el dibujo de la base: [giro desde la vertical, largo, ancho]. */
const LOBULOS = [[-69, 284, 54], [69, 284, 54], [-46, 326, 62], [46, 326, 62], [-23, 330, 66], [23, 330, 66], [0, 308, 70]];
const CRUZ = [400, 82]; // de donde cuelgan

/* Eje de un lóbulo, en coordenadas del dibujo: sale de arriba y la punta se abre un poco. */
function ejeLobulo([giro, largo]) {
  const a = (giro * Math.PI) / 180;
  const fin = [CRUZ[0] - Math.sin(a) * largo, CRUZ[1] + Math.cos(a) * largo];
  return cubica([CRUZ,
    [CRUZ[0] - Math.sin(a) * largo * 0.45, CRUZ[1] + Math.cos(a) * largo * 0.12 - 26],
    [fin[0] + Math.sin(a) * largo * 0.06, fin[1] - largo * 0.34],
    fin], 22);
}
const anchoLobulo = (ancho, u) => Math.sin(Math.PI * Math.min(0.985, u * 0.92 + 0.05)) * ancho * 1.12;

export function crearArbol({ escena, seccion, ancla, movil }) {
  const base = crearBase(escena);
  const { comunes } = base;
  /* La noche no tiñe: el árbol es su propia luz. La bruma, la del cielo de la noche. */
  comunes.uTinte.value.set(1, 1, 1);
  aColor('#4B3478', comunes.uNiebla.value);
  const uLinea = { value: 0 };
  const uCentro = { value: 0 };
  const uCopa = { value: new THREE.Vector4() };
  const uPie = { value: new THREE.Vector4() };
  const uAlto = { value: 100 };
  const uSol = { value: new THREE.Vector2() };
  const plano = (fragmento, extra, orden) => base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PLANO,
    fragmentShader: fragmento,
    uniforms: Object.assign({ uTam: comunes.uTam, uTiempo: comunes.uTiempo, uRuido: comunes.uRuido }, extra),
  }, orden);
  const color = (hex) => ({ value: aColor(hex) });
  const hebras = ({ oscuro, medio, filo, viva = '#FFE9B8', brillo = 0, pulso = 0.75, alfa = 1, alPie = 0 }, orden, reflejo) => base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_HEBRA,
    fragmentShader: FRAGMENTO_HEBRA,
    defines: reflejo ? { REFLEJO: 1 } : {},
    uniforms: {
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uRuido: comunes.uRuido, uLinea,
      uOscuro: color(oscuro), uMedio: color(medio), uFilo: color(filo), uLuzViva: color(viva),
      uBrillo: { value: brillo }, uPulso: { value: pulso }, uAlfa: { value: alfa },
      uAlPie: { value: alPie },
    },
  }, orden);
  const lobulosDe = (orden, reflejo) => base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_HEBRA,
    fragmentShader: FRAGMENTO_LOBULO,
    defines: reflejo ? { REFLEJO: 1 } : {},
    uniforms: { uTam: comunes.uTam, uTiempo: comunes.uTiempo, uRuido: comunes.uRuido, uLinea },
  }, orden);

  const follaje = base.pintado(512, 512, atlasFollaje);

  const estrellas = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_ESTRELLAS, fragmentShader: FRAGMENTO_ESTRELLAS,
    uniforms: { uTam: comunes.uTam, uTiempo: comunes.uTiempo },
  }, 0);
  const aurora = plano(FRAGMENTO_AURORA, {}, 1);
  const fugaz = plano(FRAGMENTO_FUGAZ, {}, 2);
  const lomaLejos = crearLoma(base, { arriba: '#453070', abajo: '#38276A', bruma: '#66458A', filo: '#B578B4', cuanta: 0.85, fuerza: 0.6, sol: uSol }, 3);
  const lomaMedia = crearLoma(base, { arriba: '#342561', abajo: '#2A1E55', bruma: '#4F3679', filo: '#A066A6', cuanta: 0.7, fuerza: 0.6, sol: uSol }, 4);
  const halo = plano(FRAGMENTO_HALO, { uCopa, uPie }, 5);
  halo.material.blending = THREE.AdditiveBlending;
  const isla = crearLoma(base, { arriba: '#3D2A68', abajo: '#1E1644', bruma: '#1E1644', filo: '#E08CB8', fuerza: 0.9, sol: uSol }, 6);
  const agua = plano(FRAGMENTO_AGUA, { uLinea, uCentro }, 7);

  /* El reflejo comparte geometría con el árbol: no hay un segundo render de la escena. */
  const reflejos = {
    lobulos: lobulosDe(8, true),
    copa: crearLaminas(base, follaje, [2, 2], 9, uLinea),
    tronco: hebras({ oscuro: '#241544', medio: '#6A4282', filo: '#D98AB8', pulso: 0.4, alPie: 0.6 }, 10, true),
    raices: hebras({ oscuro: '#5A3A6E', medio: '#C08AA0', filo: '#F4A6C0', brillo: 0.35 }, 11, true),
  };

  const aereasAtras = hebras({ oscuro: '#4A2F6C', medio: '#8A5C92', filo: '#C88AB8', brillo: 0.06, alfa: 0.85 }, 12);
  const lobulos = lobulosDe(13);
  const tronco = hebras({ oscuro: '#170B33', medio: '#5E3672', filo: '#EBA0C4', pulso: 0.36, alPie: 0.6 }, 14);
  const venas = hebras({ oscuro: '#7A5070', medio: '#E8C77E', filo: '#F4A6C0', brillo: 0.25 }, 15);
  const raices = hebras({ oscuro: '#4C2F60', medio: '#9A6A9C', filo: '#F4A6C0', brillo: 0.12 }, 16);
  const hilos = hebras({ oscuro: '#B8845E', medio: '#F2D08C', filo: '#FBD3E2', brillo: 0.45 }, 17);
  const copa = crearLaminas(base, follaje, [2, 2], 18);
  const aereas = hebras({ oscuro: '#B47A8E', medio: '#EBC08A', filo: '#F4A6C0', brillo: 0.2, alfa: 0.9 }, 19);
  const chispas = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_CHISPAS, fragmentShader: FRAGMENTO_CHISPAS, blending: THREE.AdditiveBlending,
    uniforms: { uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uAlto },
  }, 20);
  const orilla = crearLoma(base, { arriba: '#2A1D55', abajo: '#100C28', bruma: '#100C28', filo: '#9C62A6', fuerza: 0.8, sol: uSol }, 21);
  const juncos = crearPasto(base, { raiz: '#130F2E', punta: '#4A3274', encendida: '#E29ABE' }, 22);
  const rojos = crearRojos({ comunes, poner: base.poner, movil }, 23);
  let zonas = []; // la copa y el tronco del árbol de la noche
  const arboles = crearArboles(base, { movil, orden: 24, buscar: (x, y) => enOvalos(zonas, x, y) });

  let nivelParticulas = 1;
  const cuantos = { estrellas: 0, chispas: 0 };

  /* ── Geometría que depende del tamaño ── */
  function medir() {
    const W = ancla.clientWidth;
    const H = ancla.clientHeight;
    const estrecho = W < 600;
    const chico = Math.max(0.74, Math.min(1.3, Math.min(W, H) / 560));
    const sy = Math.min(W / 610, (H * 0.6) / 572);
    const sx = sy * Math.max(1, Math.min(1.45, (W / H) * 1.05));
    const cx = W / 2;
    const pie = H * (estrecho ? 0.652 : 0.69);
    const linea = H * (estrecho ? 0.755 : 0.79);
    /* Del dibujo de 800 x 700 (tronco apoyado en y = 612) a píxeles. */
    const en = ([u, v]) => [cx + (u - 400) * sx, pie - (612 - v) * sy];
    const P = { W, H, estrecho, chico, sx, sy, cx, pie, linea, en };
    comunes.uTam.value.set(W, H);
    uLinea.value = linea;
    uCentro.value = cx;
    uSol.value.set(cx, pie);
    uCopa.value.set(cx, en([400, 190])[1], 330 * sx, 210 * sy);
    uPie.value.set(cx, pie, 300 * sx, 60 * sy);
    uAlto.value = H * 0.4;
    const [, copaY] = en([400, 190]);
    zonas = [
      { tipo: 'luz', x: cx, y: copaY, rx: 210 * sx, ry: 140 * sy, radio: 260 * sx },
      { tipo: 'luz', x: cx, y: en([400, 460])[1], rx: 80 * sx, ry: 150 * sy, radio: 260 * sx, mueve: [cx, copaY] },
    ];

    const sky = cuadros([{ x: 0, y: 0, w: W, h: H * 0.68 }]);
    cambiarGeometria(aurora, sky);
    cambiarGeometria(fugaz, cuadros([{ x: 0, y: 0, w: W, h: H * 0.6 }]));
    cambiarGeometria(halo, cuadros([{ x: 0, y: 0, w: W, h: H * 0.82 }]));
    cambiarGeometria(agua, cuadros([{ x: 0, y: linea - 12, w: W, h: H - linea + 12 }]));

    [
      [lomaLejos, [[0, 0.575], [0.14, 0.555], [0.3, 0.605], [0.55, 0.595], [0.78, 0.56], [1, 0.585]], 0.08],
      [lomaMedia, [[0, 0.635], [0.18, 0.65], [0.4, 0.625], [0.62, 0.645], [0.84, 0.615], [1, 0.63]], 0.09],
      [isla, [[0, linea / H + 0.012], [0.14, pie / H + 0.02], [0.32, pie / H - 0.004], [0.5, pie / H - 0.012],
        [0.7, pie / H - 0.005], [0.88, pie / H + 0.012], [1, linea / H - 0.004]], 0.12],
      [orilla, [[0, 0.945], [0.18, 0.975], [0.42, 0.968], [0.62, 0.945], [0.84, 0.93], [1, 0.942]], 0.06],
    ].forEach(([loma, puntos, fondo]) => {
      loma.fondo.value = H * fondo;
      cambiarGeometria(loma.objeto, geometriaLoma(perfilPor(puntos, W, H), W, H, cx));
    });

    medirTronco(P);
    medirCopa(P);
    medirCielo(P);
    medirOrilla(P);
    rojos.medir(P);
    ajustarCuantos();
  }

  function medirTronco(p) {
    const { en, sx, sy } = p;
    const azar = azarCon(97);
    const grueso = Math.min(sx, sy * 1.15);
    const lista = { tronco: [], venas: [], raices: [], hilos: [], aereas: [], atras: [] };
    const tira = (grupo, puntos, desde, hasta, inicio, tramo) => lista[grupo].push({
      puntos, ancho: (u) => (desde + (hasta - desde) * u) * grueso, dato: [inicio, tramo],
    });

    /* El cuerpo del baniano: fustes macizos por detrás de las hebras. */
    [[372, 352, 46], [400, 410, 58], [430, 452, 44]].forEach(([x, alto, g], i) => {
      tira('tronco', cubica([[x + (x - 400) * 1.7, 616], [400 + (x - 400) * 0.4, 520], [x, 430], [alto, 200]], 30).map(en), g, g * 0.3, 0.3 + i * 0.01, 0.45);
    });

    /* Tronco de hebras trenzadas: cada una se enrosca; las vueltas de atrás se pintan primero. */
    const trozos = [];
    for (let i = 0; i < 12; i += 1) {
      const x = 338 + i * 11;
      const cruz = 400 + (400 - x) * azar.entre(0.45, 0.95);
      const alto = 400 + (x - 400) * azar.entre(0.3, 2.4);
      const eje = cubica([[x + azar.entre(-6, 6) + (x - 400) * 0.5, 612], [cruz, 532], [x - azar.entre(-20, 20), 400], [alto, azar.entre(150, 230)]], 48);
      const fase = (i / 12) * Math.PI * 2 * 3;
      const puntos = eje.map(([u, v], k) => {
        const s = k / 48;
        return { p: en([u + Math.sin(s * 10 + fase) * 15 * (1 - s * 0.6), v]), z: Math.cos(s * 10 + fase), s };
      });
      let desde = 0;
      for (let k = 1; k <= 48; k += 1) {
        if (k < 48 && (puntos[k].z >= 0) === (puntos[desde].z >= 0)) continue;
        trozos.push({ z: puntos[desde].z >= 0 ? 1 : 0, puntos: puntos.slice(desde, Math.min(49, k + 2)), grueso: 27 - (i % 3) * 4 });
        desde = k;
      }
    }
    trozos.sort((a, b) => a.z - b.z).forEach(({ puntos, grueso: g }) => {
      const [a, b] = [puntos[0].s, puntos[puntos.length - 1].s];
      tira('tronco', puntos.map((q) => q.p), g * (1 - a * 0.78), g * (1 - b * 0.78), 0.3 + a * 0.45, (b - a) * 0.45);
    });
    /* Hilos de oro enredados en el tronco. */
    [346, 378, 404, 428, 456].forEach((x, i) => {
      /* Ceñidos al tronco: se cruzan en la cintura y se abren al llegar a la copa. */
      const fin = 400 + (x - 400) * 1.25;
      tira('hilos', cubica([[x + (x - 400) * 0.5, 614], [400 + (x - 400) * 0.12, 510], [400 + (x - 400) * 0.9, 380], [fin, 236 + i * 8]], 30)
        .map(([u, v], k) => en([u + Math.sin(k * 0.42 + i * 1.9) * 7, v])), 3.8, 1, 0.3, 0.45);
    });

    /* Raíces que salen del pie y se reparten por la isla; la luz va de la punta al tronco. */
    [20, 130, 262, 348, 452, 538, 670, 780].forEach((fin, i) => {
      const dentro = fin > 300 && fin < 500;
      const hasta = [fin, dentro ? azar.entre(668, 680) : azar.entre(636, 664)];
      const eje = cubica([hasta, [400 + (fin - 400) * 0.68, dentro ? 650 : 606 + azar.entre(0, 14)],
        [400 + (fin - 400) * 0.26, 650], [400 + (fin - 400) * 0.1, 588]], 26);
      tira('raices', eje.map(en), 2, dentro ? 17 : 24, 0, 0.3);
      tira('hilos', eje.map(([u, v], k) => en([u, v - 3 + Math.sin(k * 0.7 + i) * 3])), 1, 4.2, 0, 0.3);
    });

    /* Raíces aéreas del baniano: unas por detrás del tronco y otras delante de la copa. */
    for (let i = 0; i < 34; i += 1) {
      let x = azar.entre(150, 650);
      if (Math.abs(x - 400) < 76) x += x < 400 ? -86 : 86;
      const lejos = Math.abs(x - 400) / 260;
      const nace = azar.entre(236, 300) - lejos * 70;
      const fin = i % 3 ? azar.entre(560, 612) : azar.entre(420, 520);
      const eje = cubica([[x, nace], [x + azar.entre(-16, 16), nace + 90], [x + azar.entre(-14, 14), fin - 90], [x + azar.entre(-10, 10), fin]], 18);
      tira(i % 2 ? 'aereas' : 'atras', eje.map(en), i % 2 ? 2.6 : 5.4, i % 2 ? 0.8 : 1.8, azar.entre(0.7, 1), -0.45);
    }

    /* Venas de oro por el centro de cada lóbulo. */
    LOBULOS.forEach((lobulo, i) => {
      tira('venas', ejeLobulo(lobulo).slice(0, 20).map((q, k) => en([q[0] + Math.sin(k * 0.5 + i) * 3, q[1]])), 5, 1, 0.75, 0.25);
    });

    cambiarGeometria(tronco, cintas(lista.tronco));
    cambiarGeometria(venas, cintas(lista.venas));
    cambiarGeometria(raices, cintas(lista.raices));
    cambiarGeometria(hilos, cintas(lista.hilos));
    cambiarGeometria(aereas, cintas(lista.aereas));
    cambiarGeometria(aereasAtras, cintas(lista.atras));
    reflejos.tronco.geometry = tronco.geometry;
    reflejos.raices.geometry = raices.geometry;
  }

  /* La copa: siete pétalos traslúcidos y, sobre ellos, los macizos de hojas de luz. */
  function medirCopa(p) {
    const { en, sx, sy } = p;
    const azar = azarCon(131);
    const petalos = [];
    const macizos = [];
    const escala = Math.min(sx, sy * 1.12);
    const poner = (u, v, tam, celda, extra = {}) => {
      const [x, y] = en([u, v]);
      const lado = tam * escala * azar.entre(0.9, 1.12);
      macizos.push({ x, y, w: lado * 1.12, h: lado, celda, giro: azar.entre(-0.7, 0.7), fase: azar.entre(0, 6), flex: 1.8, ...extra });
    };
    /* Fondo de la copa: oscuro y hondo, detrás de todo. */
    for (let i = 0; i < 16; i += 1) {
      poner(400 + azar.entre(-170, 170), 170 + azar.entre(-60, 90), 124, 0, { bruma: 0.12 });
    }
    LOBULOS.forEach((lobulo) => {
      const eje = ejeLobulo(lobulo);
      const [, , ancho] = lobulo;
      petalos.push({
        puntos: eje.map(en), ancho: (u) => anchoLobulo(ancho, u) * 2 * escala * (u > 0.96 ? (1 - u) * 25 : 1), dato: [petalos.length, 0],
      });
      const cuantosMacizos = movil ? 11 : 15;
      for (let i = 0; i < cuantosMacizos; i += 1) {
        const u = 0.16 + (i / (cuantosMacizos - 1)) * 0.8;
        const [x, y] = eje[Math.round(u * 22)];
        const medio = anchoLobulo(ancho, u) * 0.56;
        const celda = u > 0.8 ? (i % 3 === 0 ? 3 : 2) : (u > 0.45 ? (i % 2 ? 1 : 2) : (i % 2 ? 1 : 0));
        poner(x + azar.entre(-medio, medio), y + azar.entre(-14, 14), 58 + anchoLobulo(ancho, u) * 0.5, celda);
      }
      const punta = eje[21];
      poner(punta[0], punta[1], 62, 3);
    });
    /* La corona: el racimo de arriba, lo más claro. */
    for (let i = 0; i < 24; i += 1) {
      const a = azar() * Math.PI * 2;
      const d = Math.sqrt(azar());
      const u = 400 + Math.cos(a) * d * 150;
      const v = 112 + Math.sin(a) * d * 66;
      poner(u, v, 92, v < 100 ? 3 : (v < 134 ? 2 : 1));
    }
    cambiarGeometria(lobulos, cintas(petalos));
    cambiarGeometria(copa, geometriaLaminas(macizos, 2));
    reflejos.lobulos.geometry = lobulos.geometry;
    reflejos.copa.geometry = copa.geometry;
  }

  function medirCielo({ W, H, chico, cx, pie, sx }) {
    const azar = azarCon(151);
    cuantos.estrellas = Math.round(150 / (movil ? 3 : 1));
    const estrella = [];
    for (let i = 0; i < cuantos.estrellas; i += 1) {
      const grande = azar() < 0.1;
      estrella.push(azar.entre(0, W), azar() ** 1.3 * H * 0.58, (grande ? azar.entre(4.5, 7) : azar.entre(1.6, 3.4)) * chico, azar.entre(0, 6.28));
    }
    cambiarGeometria(estrellas, cuadroInstanciado({ aEstrella: { datos: estrella, tam: 4 } }, cuantos.estrellas));
    cuantos.chispas = Math.round(66 / (movil ? 3 : 1));
    const sube = [];
    for (let i = 0; i < cuantos.chispas; i += 1) {
      sube.push(cx + (azar() - 0.5) * 620 * sx, pie + azar.entre(-10, 26), azar(), azar.entre(2.6, 5.4) * chico);
    }
    cambiarGeometria(chispas, cuadroInstanciado({ aSube: { datos: sube, tam: 4 } }, cuantos.chispas));
  }

  /* Juncos en la orilla de delante, a los lados: dejan libre el centro. */
  function medirOrilla({ W, H, chico, cx }) {
    const azar = azarCon(167);
    const tiras = [];
    const mata = (x0, y0, briznas, alto, abre) => {
      for (let i = 0; i < briznas; i += 1) {
        const x = x0 + azar.entre(-abre, abre);
        const y = y0 + azar.entre(-3, 6);
        const largo = azar.entre(0.45, 1) * alto;
        const inclina = azar.entre(-0.5, 0.5) * largo;
        tiras.push({
          puntos: Array.from({ length: 6 }, (_, k) => [x + inclina * (k / 5) ** 2, y - largo * (k / 5)]),
          ancho: (u) => azar.entre(2.4, 3.6) * chico * (1 - u * 0.95),
          dato: [acotar(Math.exp(-(((x - cx) / (W * 0.4)) ** 2)) * azar.entre(0.2, 0.9)), azar.entre(0, 6)],
        });
      }
    };
    for (let x = 0; x < W; x += azar.entre(14, 34)) mata(x, H * 0.972, 4, azar.entre(10, 22) * chico, 9);
    mata(8, H - 4, 20, 76 * chico, 24);
    mata(W - 6, H - 8, 16, 58 * chico, 20);
    cambiarGeometria(juncos, cintas(tiras));
  }

  function ajustarCuantos() {
    estrellas.geometry.instanceCount = Math.ceil(cuantos.estrellas * nivelParticulas);
    chispas.geometry.instanceCount = Math.ceil(cuantos.chispas * nivelParticulas);
  }

  const dejarDeOir = escucharToques(seccion, ancla, {
    toque: (x, y) => arboles.tocar(x, y),
    pasar: (x, y) => ancla.contains(seccion.querySelector('.lienzo3d')) && arboles.pasar(x, y),
  });

  return {
    medir,
    actualizar(t, dt, viento) {
      base.avanzar(dt, viento);
      rojos.mirar();
    },
    /* Instante fijo: la luz a media raíz y ninguna estrella fugaz cruzando. */
    quieto() {
      comunes.uTiempo.value = 4;
      comunes.uViento.value = 0.5;
      comunes.uDeriva.value = 2;
      rojos.mirar();
      arboles.borrar();
    },
    tocar: () => false,
    calidad(nivel) {
      nivelParticulas = nivel.particulas;
      Object.values(reflejos).forEach((r) => { r.visible = nivel.reflejo; });
      rojos.calidad(nivel);
      ajustarCuantos();
    },
    info: () => ({
      clima: 'arbol', petalos: chispas.geometry.instanceCount, rojos: rojos.cuantos(), tiempo: Number(comunes.uTiempo.value.toFixed(2)),
      ...arboles.info(),
    }),
    destruir() {
      dejarDeOir();
      base.destruir();
    },
  };
}
