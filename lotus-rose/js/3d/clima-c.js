/*
  Clima C, el túnel de glicinas a mediodía: siete arcos de ramas retorcidas con racimos pintados
  flor a flor, un sendero en perspectiva, dos haces de luz, la salida clara al fondo, abejas y un
  zorrito dormido. Al bajar, el túnel avanza: el arco más cercano pasa junto al visitante.

  La perspectiva va en el shader: cada punto se guarda como se vería a una unidad de distancia y se
  divide por la profundidad de su arco. Los arcos se pintan de lejos a cerca.

  Contrato de un clima: medir(), actualizar(t, dt, viento), calidad(nivel), tocar(x, y),
  quieto(t), info() y destruir().
*/
import { quieto as sinMovimiento, hayExtras } from '../estado.js';
import { escucharToques } from '../toques.js';
import { THREE, GLSL_PANTALLA, cintas, cuadros, cambiarGeometria, azarCon } from './comun.js';
import {
  acotar, crearBase, crearLaminas, geometriaLaminas, crearFigura, crearPetalos, geometriaPetalos,
  crearRojos, tira, degradado, radial, hoja, ovalo, crearArboles, GLSL_SACUDIDA,
} from './clima-comun.js';

/* Dónde monta el integrador este clima. */
export const MONTAJE = { seccion: '#videos', ancla: '.escena', imagenes: {} };

const HONDOS = [1.55, 2.35, 3.3, 4.5, 6.0, 7.8, 10.0]; // profundidad de cada arco
const SUELO = 0.66; // cuánto queda el suelo por debajo del ojo, en alturas de arco
const RECORRIDO = 2.4; // lo que avanza el visitante en toda la sección
const MAX_POLEN = 42; // granos a la vez (un tercio en móvil)
const VIDA_GRANO = 1.4; // s

/* ═════ Dibujos ═════ */

/* Flor de glicina: un estandarte de dos lóbulos y debajo la quilla, más oscura. */
function florcita(g, x, y, r, giro, [hondo, medio, claro]) {
  g.save();
  g.translate(x, y);
  g.rotate(giro);
  g.fillStyle = radial(g, 0, r * 0.25, r * 0.05, r * 1.25, [[0, medio], [0.45, medio], [1, claro]]);
  g.beginPath();
  g.moveTo(0, r * 0.32);
  g.bezierCurveTo(-r * 1.25, r * 0.4, -r * 1.05, -r * 1.02, -r * 0.14, -r * 0.82);
  g.lineTo(0, -r * 0.66);
  g.lineTo(r * 0.14, -r * 0.82);
  g.bezierCurveTo(r * 1.05, -r * 1.02, r * 1.25, r * 0.4, 0, r * 0.32);
  g.fill();
  g.strokeStyle = 'rgba(58, 33, 71, 0.18)';
  g.lineWidth = 0.7;
  g.stroke();
  /* alas y quilla */
  g.fillStyle = degradado(g, 0, 0, 0, r, [[0, medio], [1, hondo]]);
  g.beginPath();
  g.moveTo(-r * 0.5, r * 0.08);
  g.quadraticCurveTo(-r * 0.6, r * 0.86, 0, r);
  g.quadraticCurveTo(r * 0.6, r * 0.86, r * 0.5, r * 0.08);
  g.quadraticCurveTo(0, r * 0.45, -r * 0.5, r * 0.08);
  g.fill();
  ovalo(g, 0, r * 0.02, r * 0.17, r * 0.26, '#FFF1C9');
  g.restore();
}

/* Un racimo colgante en una celda de 128 x 384: hojas compuestas, flores y capullos en la punta. */
function pintarRacimo(g, ox, tonos, semilla) {
  const azar = azarCon(semilla);
  const [hondo, medio, claro, punta] = tonos;
  const cx = ox + 64;
  const hojaCompuesta = (lado, caida, largo) => {
    const en = (u) => [cx + lado * largo * u, 16 + caida * u * u - 10 * u * (1 - u)];
    g.strokeStyle = '#6E9A78';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(cx, 16);
    for (let u = 0.1; u <= 1; u += 0.1) g.lineTo(...en(u));
    g.stroke();
    for (let u = 0.24; u <= 1; u += 0.19) {
      const [x, y] = en(u);
      const color = azar() < 0.5 ? '#8FAE93' : (azar() < 0.5 ? '#A9C9A0' : '#6E9A88');
      hoja(g, x, y, -lado * azar.entre(0.2, 0.7), azar.entre(19, 27), color);
      hoja(g, x, y, lado * azar.entre(2.4, 3.0), azar.entre(12, 17), color);
    }
    hoja(g, ...en(1), -lado * 1.3, 22, '#A9C9A0');
  };
  hojaCompuesta(-1, azar.entre(34, 52), 50);
  hojaCompuesta(1, azar.entre(26, 46), 48);

  g.strokeStyle = '#6E7F5E';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(cx, 6);
  g.bezierCurveTo(cx - 6, 90, cx + 8, 200, cx + Math.sin(semilla) * 8, 330);
  g.stroke();

  const flores = Array.from({ length: 104 }, (_, i) => {
    const u = (i + azar() * 0.9) / 104;
    const ancho = 45 * (1 - u) ** 0.6 + 4;
    const lado = azar.entre(-1, 1);
    return {
      u,
      x: cx + Math.sin(u * 5 + semilla) * 8 * u + lado * ancho * 0.86,
      y: 36 + u * 318 + azar.entre(-7, 7),
      r: 13.5 * (1 - u * 0.56) * azar.entre(0.82, 1.14),
      giro: -lado * 0.5 + azar.entre(-0.3, 0.3),
      orden: -u + azar.entre(-0.09, 0.09),
    };
  }).sort((a, b) => a.orden - b.orden); // primero la punta: las de arriba tapan a las de abajo
  flores.forEach((f) => {
    const sorteo = azar();
    const paleta = f.u > 0.68 ? [hondo, punta, medio] : (sorteo < 0.3 ? [hondo, punta, medio] : [hondo, medio, claro]);
    florcita(g, f.x, f.y, f.r, f.giro, paleta);
  });
  for (let i = 0; i < 9; i += 1) {
    const x = cx + Math.sin(semilla) * 8 + azar.entre(-7, 7) * (1 - i / 9);
    ovalo(g, x, 344 + i * 3.6, 3.6 - i * 0.22, 5 - i * 0.25, i % 2 ? punta : hondo, azar.entre(-0.5, 0.5));
  }
}

const RACIMOS = [
  ['#46287A', '#7450AE', '#A98DDA', '#5C3C96'],
  ['#5E429C', '#9577CC', '#C9B4EC', '#7A5AB6'],
  ['#8A6DBC', '#BFA8E4', '#F5EFFC', '#A78BD2'],
  ['#8C4C92', '#CC93CE', '#FBE8F6', '#AE6CB4'],
];
function pintarRacimos(g) {
  RACIMOS.forEach((tonos, i) => pintarRacimo(g, i * 128, tonos, 17 + i * 12));
}

/* Abeja de perfil en dos celdas de 96 x 80: alas arriba y alas abiertas. */
function pintarAbeja(g) {
  [0, 1].forEach((pose) => {
    g.save();
    g.translate(pose * 96, 0);
    g.strokeStyle = '#5A3D3C';
    g.lineWidth = 2;
    const ala = (x, y, giro, rx, ry) => {
      ovalo(g, x, y, rx, ry, 'rgba(240, 246, 255, 0.82)', giro);
      g.strokeStyle = 'rgba(122, 104, 168, 0.8)';
      g.lineWidth = 1.4;
      g.stroke();
      g.strokeStyle = '#5A3D3C';
      g.lineWidth = 2;
    };
    ala(pose ? 44 : 54, pose ? 28 : 21, pose ? 0.5 : 1.15, 20, 10);
    g.beginPath();
    g.moveTo(17, 50);
    g.lineTo(8, 53);
    g.stroke();
    const panza = () => {
      g.beginPath();
      g.ellipse(39, 50, 24, 17, 0.12, 0, Math.PI * 2);
    };
    panza();
    g.fillStyle = radial(g, 42, 40, 3, 34, [[0, '#FFEFA8'], [0.5, '#F0B93F'], [1, '#B8742C']]);
    g.fill();
    g.save();
    panza();
    g.clip();
    g.fillStyle = '#5A3D3C';
    [24, 39, 53].forEach((x) => {
      g.beginPath();
      g.moveTo(x, 30);
      g.quadraticCurveTo(x - 6, 50, x, 70);
      g.lineTo(x + 7, 70);
      g.quadraticCurveTo(x + 1, 50, x + 7, 30);
      g.fill();
    });
    g.restore();
    panza();
    g.stroke();
    ovalo(g, 63, 45, 13, 13, radial(g, 61, 40, 2, 16, [[0, '#FFE9A0'], [1, '#A8682E']]));
    ovalo(g, 77, 46, 10, 11, '#6E4648');
    ovalo(g, 80, 43, 3.6, 4.4, '#2C1830');
    ovalo(g, 79, 41.4, 1.3, 1.5, '#FBF7F4');
    g.beginPath();
    g.moveTo(76, 36);
    g.quadraticCurveTo(78, 24, 87, 23);
    g.moveTo(81, 37);
    g.quadraticCurveTo(88, 30, 93, 33);
    g.stroke();
    ala(pose ? 62 : 70, pose ? 27 : 19, pose ? -0.35 : -1.0, 21, 10);
    g.restore();
  });
}

const pielZorro = (g, x, y, r) => radial(g, x - r * 0.1, y - r * 0.7, r * 0.12, r * 1.6, [[0, '#FBC793'], [0.42, '#E58A55'], [1, '#9C4C55']]);

/* Zorrito enroscado y dormido, con la cabeza apoyada a la izquierda (320 x 220). */
function pintarZorro(g) {
  const piel = (x, y, r) => pielZorro(g, x, y, r);
  const crema = (x, y, r) => radial(g, x, y - r * 0.5, r * 0.1, r * 1.3, [[0, '#FFFDF8'], [0.6, '#FBEBDD'], [1, '#C9AFD0']]);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = '#7A3E52';
  g.lineWidth = 2.6;
  ovalo(g, 166, 198, 150, 17, 'rgba(58, 33, 71, 0.22)');
  /* lomo enroscado */
  g.fillStyle = piel(188, 126, 100);
  g.beginPath();
  g.moveTo(84, 160);
  g.bezierCurveTo(82, 88, 150, 56, 210, 66);
  g.bezierCurveTo(280, 78, 306, 134, 296, 170);
  g.bezierCurveTo(286, 200, 210, 200, 160, 196);
  g.bezierCurveTo(116, 192, 88, 186, 84, 160);
  g.fill();
  g.stroke();
  /* oreja de atrás */
  const oreja = () => {
    g.fillStyle = piel(74, 80, 34);
    g.beginPath();
    g.moveTo(62, 122);
    g.quadraticCurveTo(52, 82, 66, 62);
    g.quadraticCurveTo(96, 82, 102, 112);
    g.fill();
    g.stroke();
  };
  oreja();
  /* cabeza con el hocico hacia la izquierda */
  g.fillStyle = piel(108, 138, 56);
  g.beginPath();
  g.moveTo(22, 176);
  g.bezierCurveTo(44, 162, 46, 122, 90, 106);
  g.bezierCurveTo(128, 94, 168, 118, 168, 148);
  g.bezierCurveTo(166, 184, 122, 196, 90, 190);
  g.bezierCurveTo(62, 188, 40, 184, 22, 176);
  g.fill();
  g.stroke();
  /* carrillo y hocico claros */
  g.fillStyle = crema(78, 172, 46);
  g.beginPath();
  g.moveTo(22, 176);
  g.bezierCurveTo(44, 168, 60, 156, 80, 166);
  g.bezierCurveTo(96, 176, 112, 158, 134, 168);
  g.bezierCurveTo(122, 190, 94, 192, 74, 188);
  g.bezierCurveTo(52, 186, 36, 182, 22, 176);
  g.fill();
  ovalo(g, 24, 174, 7, 6, '#3A2147', 0.3);
  /* ojo cerrado, con pestañas, y un rubor */
  g.strokeStyle = '#3A2147';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(70, 143);
  g.quadraticCurveTo(83, 154, 97, 142);
  g.moveTo(74, 147);
  g.lineTo(69, 152);
  g.moveTo(83, 149);
  g.lineTo(82, 155);
  g.stroke();
  ovalo(g, 98, 160, 10, 5.5, 'rgba(244, 140, 160, 0.45)');
  /* cola esponjosa que lo abraza por delante, con la punta clara */
  g.strokeStyle = '#7A3E52';
  g.lineWidth = 2.6;
  g.fillStyle = degradado(g, 0, 156, 0, 212, [[0, '#F7B27C'], [0.55, '#DC7A4E'], [1, '#94485A']]);
  g.beginPath();
  g.moveTo(294, 144);
  g.bezierCurveTo(318, 182, 286, 210, 222, 210);
  g.bezierCurveTo(176, 212, 120, 210, 82, 192);
  g.bezierCurveTo(108, 180, 126, 160, 164, 170);
  g.bezierCurveTo(206, 182, 262, 182, 294, 144);
  g.fill();
  g.stroke();
  g.fillStyle = crema(112, 190, 40);
  g.beginPath();
  g.moveTo(82, 192);
  g.bezierCurveTo(108, 180, 122, 164, 152, 168);
  g.lineTo(142, 178);
  g.lineTo(156, 184);
  g.lineTo(140, 190);
  g.lineTo(150, 203);
  g.bezierCurveTo(124, 204, 100, 200, 82, 192);
  g.fill();
  /* mechones */
  const azar = azarCon(91);
  g.lineWidth = 1.6;
  for (let i = 0; i < 70; i += 1) {
    const x = azar.entre(118, 278);
    const y = azar.entre(84, 150) + Math.abs(x - 200) * 0.14;
    g.strokeStyle = azar() < 0.55 ? 'rgba(255, 222, 190, 0.7)' : 'rgba(128, 56, 74, 0.4)';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 8, y + 1, x + 13, y + azar.entre(5, 11));
    g.stroke();
  }
}

/* La oreja de delante, aparte para que pueda moverse (96 x 112, apoyo abajo al centro). */
function pintarOreja(g) {
  g.lineJoin = 'round';
  g.strokeStyle = '#7A3E52';
  g.lineWidth = 2.6;
  g.fillStyle = degradado(g, 0, 10, 0, 100, [[0, '#8E4652'], [0.3, '#D9784C'], [1, '#EE9C66']]);
  g.beginPath();
  g.moveTo(16, 104);
  g.quadraticCurveTo(22, 46, 62, 8);
  g.quadraticCurveTo(88, 52, 80, 100);
  g.fill();
  g.stroke();
  g.fillStyle = degradado(g, 0, 30, 0, 96, [[0, '#E89AB6'], [1, '#FBEBDD']]);
  g.beginPath();
  g.moveTo(32, 94);
  g.quadraticCurveTo(38, 56, 60, 32);
  g.quadraticCurveTo(74, 62, 66, 94);
  g.quadraticCurveTo(48, 82, 32, 94);
  g.fill();
}

/*
  El ojo abierto, aparte: tapa el cerrado con el mismo degradado de la cabeza y dibuja encima
  (64 x 48, que corresponde al trozo del zorro que empieza en 51, 124).
*/
function pintarOjo(g) {
  g.translate(-51, -124);
  g.beginPath();
  g.ellipse(83, 148, 20, 12, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = pielZorro(g, 108, 138, 56);
  g.fillRect(51, 124, 64, 48);
  ovalo(g, 98, 160, 10, 5.5, 'rgba(244, 140, 160, 0.45)');
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(70, 147);
  g.quadraticCurveTo(82, 134, 97, 144);
  g.quadraticCurveTo(85, 157, 70, 147);
  g.fillStyle = '#FFF1C9';
  g.fill();
  ovalo(g, 82, 146, 7, 7.5, '#B9702E');
  ovalo(g, 81.5, 146, 4, 5.5, '#3A2147');
  ovalo(g, 79.5, 143.5, 2, 2.2, '#FBF7F4');
  g.strokeStyle = '#3A2147';
  g.lineWidth = 2.6;
  g.beginPath();
  g.moveTo(69, 148);
  g.quadraticCurveTo(82, 132, 98, 144);
  g.moveTo(70, 147);
  g.lineTo(65, 150);
  g.stroke();
}

/* Un grano de polen dorado. */
function pintarPolen(g) {
  g.fillStyle = radial(g, 16, 16, 1, 15, [[0, '#FFF6D8'], [0.4, '#F6C651'], [0.72, '#C98F24'], [1, 'rgba(201, 143, 36, 0)']]);
  g.fillRect(0, 0, 32, 32);
}

/* ═════ Shaders propios ═════ */

const VERTICE_PLANO = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aUv;
attribute float aDato;
varying vec2 vPx, vUv;
varying float vDato;
void main() { vPx = position.xy; vUv = aUv; vDato = aDato; gl_Position = aPantalla(position.xy); }
`;

/* La salida del túnel: el punto más claro de la página, que se va a lila oscuro en los bordes. */
const FRAGMENTO_FONDO = /* glsl */`
uniform vec2 uTam, uVP;
uniform float uTiempo;
uniform vec3 uTinte;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  vec2 q = (vPx - uVP) / vec2(max(uTam.x * 0.62, uTam.y * 0.34), uTam.y * 0.56);
  float grano = texture(uRuido, vPx / vec2(260.0, 190.0)).r - 0.5;
  float r = length(q) + grano * 0.24;
  vec3 c = mix(vec3(1.0, 0.99, 0.93), vec3(1.0, 0.95, 0.84), smoothstep(0.05, 0.3, r));
  c = mix(c, vec3(0.88, 0.80, 0.95), smoothstep(0.28, 0.72, r));
  c = mix(c, vec3(0.61, 0.49, 0.80), smoothstep(0.7, 1.18, r));
  c = mix(c, vec3(0.43, 0.31, 0.63), smoothstep(1.15, 1.6, r));
  /* A lo lejos, el jardín: copas lilas y verdes muy deshechas sobre el horizonte. */
  float copas = texture(uRuido, vec2(vPx.x / 210.0, 0.7)).r - 0.3 + (texture(uRuido, vec2(vPx.x / 130.0, 0.2)).g - 0.5) * 0.16;
  float loma = uVP.y - uTam.y * 0.045 - copas * uTam.y * 0.13;
  float jardin = smoothstep(-16.0, 20.0, vPx.y - loma + grano * 22.0);
  vec3 lejos = mix(vec3(0.76, 0.67, 0.89), vec3(0.79, 0.89, 0.79), smoothstep(0.0, uTam.y * 0.06, vPx.y - loma + grano * 40.0));
  lejos = mix(lejos, vec3(0.93, 0.88, 0.96), smoothstep(0.55, 0.75, texture(uRuido, vPx / vec2(70.0, 40.0)).g) * 0.6);
  c = mix(c, lejos, jardin * mix(0.62, 0.85, smoothstep(0.3, 1.0, abs(q.x))));
  gl_FragColor = vec4(c * uTinte, 1.0);
}
`;

/* El sendero en perspectiva, con hierba a los lados, pétalos caídos y manchas de sol. */
const FRAGMENTO_SENDERO = /* glsl */`
uniform vec2 uVP;
uniform float uF, uAlto, uAvance;
uniform vec3 uTinte;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  float dy = vPx.y - uVP.y;
  if (dy < 1.0) discard;
  float d = uAlto / dy;
  float x = (vPx.x - uVP.x) * d / uF;
  float z = d + uAvance;
  float n = texture(uRuido, vec2(x * 0.55, z * 0.22)).r;
  float fino = texture(uRuido, vec2(x * 2.6, z * 1.3)).g;
  vec3 hierba = mix(vec3(0.66, 0.79, 0.63), vec3(0.45, 0.62, 0.52), smoothstep(0.35, 0.68, n * 0.6 + fino * 0.4));
  vec3 tierra = mix(vec3(0.93, 0.85, 0.82), vec3(0.79, 0.68, 0.79), smoothstep(0.34, 0.66, n * 0.5 + fino * 0.5));
  float borde = abs(x + sin(z * 0.9) * 0.08) + (fino - 0.5) * 0.3;
  vec3 c = mix(tierra, hierba, smoothstep(0.34, 0.50, borde));
  /* Pétalos caídos: uno (o ninguno) por casilla del suelo, cada cual con su sitio, giro y tono. */
  float hay = 1.0 - smoothstep(3.0, 6.0, d);
  for (int i = 0; i < 2; i++) {
    vec2 m = vec2(x, z) * (i == 0 ? 17.0 : 11.0) + float(i) * 7.31;
    vec2 casilla = floor(m);
    vec3 r = fract(sin(vec3(dot(casilla, vec2(127.1, 311.7)), dot(casilla, vec2(269.5, 183.3)), dot(casilla, vec2(419.2, 71.9)))) * 43758.5453);
    vec2 q = fract(m) - 0.5 - (r.xy - 0.5) * 0.5;
    float a = r.z * 6.28;
    q = mat2(cos(a), -sin(a), sin(a), cos(a)) * q;
    float forma = 1.0 - smoothstep(0.7, 1.0, length(q / vec2(0.25, 0.15)));
    float cae = step(borde, 0.55) * 0.35 + 0.28;
    c = mix(c, mix(vec3(0.60, 0.46, 0.80), vec3(0.92, 0.84, 0.97), r.y), forma * step(r.x, cae) * hay);
  }
  float sol = smoothstep(0.56, 0.70, texture(uRuido, vec2(x * 0.42 + 0.5, z * 0.5)).g);
  c = mix(c, vec3(1.0, 0.96, 0.80), sol * 0.55);
  /* Sombra de los lados y bruma clara al fondo. */
  c *= 1.0 - 0.24 * smoothstep(0.7, 1.7, abs(x));
  vec3 bruma = mix(vec3(1.0, 0.96, 0.86), vec3(0.84, 0.82, 0.91), smoothstep(0.25, 0.9, abs(vPx.x - uVP.x) / uF));
  c = mix(c, bruma, smoothstep(2.0, 10.0, d));
  gl_FragColor = vec4(c * uTinte, smoothstep(1.0, 16.0, dy));
}
`;

/* Dos haces que bajan del techo: se suman a lo que haya detrás. */
const FRAGMENTO_HAZ = /* glsl */`
uniform float uTiempo;
uniform sampler2D uRuido;
varying vec2 vUv;
varying float vDato;
void main() {
  /* El haz se abre hacia abajo y se inclina. */
  float x = (vUv.x - 0.5 - (vDato < 0.5 ? -0.22 : 0.20) * (vUv.y - 0.5)) / (0.22 + 0.55 * vUv.y);
  float ancho = exp(-x * x * 5.0);
  float vetas = texture(uRuido, vec2(x * 0.55 + vDato * 0.4 + uTiempo * 0.006, uTiempo * 0.004)).r;
  float a = ancho * (0.55 + 0.9 * smoothstep(0.35, 0.7, vetas)) * smoothstep(0.0, 0.18, vUv.y) * (1.0 - smoothstep(0.62, 1.0, vUv.y));
  gl_FragColor = vec4(1.0, 0.95, 0.78, a * 0.34);
}
`;

/* Ramas de cada arco: puntos a una unidad de distancia, divididos por su profundidad. */
const VERTICE_ARCO = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta;
uniform vec2 uVP;
uniform float uZ, uAvance;
varying vec4 vCinta;
varying float vD;
void main() {
  vCinta = aCinta;
  vD = max(uZ - uAvance, 0.05);
  gl_Position = aPantalla(uVP + position.xy / vD);
}
`;
const FRAGMENTO_ARCO = /* glsl */`
uniform vec3 uTinte;
uniform sampler2D uRuido;
varying vec4 vCinta;
varying float vD;
void main() {
  float l = vCinta.x;
  float veta = texture(uRuido, vec2(l * 0.3 + vCinta.z * 0.21, vCinta.y * 5.0 + vCinta.z * 0.37)).r;
  float surco = texture(uRuido, vec2(l * 1.1 + vCinta.z * 0.13, vCinta.y * 11.0)).g;
  float t = l * 0.75 + (veta - 0.5) * 1.3;
  vec3 c = mix(vec3(0.27, 0.16, 0.34), vec3(0.47, 0.32, 0.47), smoothstep(-0.7, 0.0, t));
  c = mix(c, vec3(0.73, 0.56, 0.66), smoothstep(0.2, 0.85, t));
  c *= 0.76 + 0.48 * smoothstep(0.3, 0.68, surco);
  c = mix(c, vec3(1.0, 0.94, 0.86), smoothstep(2.0, 11.0, vD) * 0.78);
  float a = (1.0 - smoothstep(0.8, 1.0, abs(l))) * smoothstep(0.45, 1.0, vD);
  gl_FragColor = vec4(c * uTinte, a);
}
`;

const VERTICE_RACIMO = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aSitio; // anclaje, ancho y alto a una unidad de distancia
attribute vec4 aExtra; // giro, celda, fase, flexibilidad
uniform vec2 uVP;
uniform float uZ, uAvance, uTiempo, uViento;
varying vec2 vUv;
varying float vD, vLargo;
${GLSL_SACUDIDA}
void main() {
  vD = max(uZ - uAvance, 0.05);
  vec2 p = vec2(position.x * aSitio.z, position.y * aSitio.w);
  p.x += (sin(uTiempo * 1.25 + aExtra.z + position.y * 1.5) * 0.7 + sin(uTiempo * 0.5 + aExtra.z * 2.3) * 0.3)
         * aExtra.w * aSitio.w * position.y * position.y * (0.35 + uViento);
  p = mat2(cos(aExtra.x), sin(aExtra.x), -sin(aExtra.x), cos(aExtra.x)) * p;
  p.x += sacudida(uVP + aSitio.xy / vD, uTiempo) * 11.0 * vD * position.y;
  vUv = vec2((aExtra.y + position.x + 0.5) * 0.25, 1.0 - position.y);
  vLargo = position.y;
  gl_Position = aPantalla(uVP + (aSitio.xy + p) / vD);
}
`;
const FRAGMENTO_RACIMO = /* glsl */`
uniform sampler2D uMapa;
uniform vec3 uTinte;
varying vec2 vUv;
varying float vD, vLargo;
void main() {
  /* Lo muy cercano se desenfoca y se oscurece: primer plano. Lo lejano se lo lleva la luz. */
  vec4 c = texture(uMapa, vUv, (1.0 - smoothstep(0.9, 1.9, vD)) * 2.4);
  if (c.a < 0.012) discard;
  c.rgb *= uTinte * mix(0.78, 1.04, smoothstep(1.0, 2.6, vD));
  c.rgb = mix(c.rgb, vec3(1.0, 0.95, 0.88) * c.a, smoothstep(2.2, 11.0, vD) * 0.74);
  c.rgb += vec3(0.10, 0.08, 0.04) * c.a * smoothstep(0.4, 1.0, vLargo) * smoothstep(1.8, 4.0, vD);
  gl_FragColor = c * smoothstep(0.45, 1.05, vD);
}
`;

/* ═════ Composición ═════ */

/* Puntos del arco en unidades: sube por el pie izquierdo, cruza por arriba y baja por el derecho. */
function contorno(azar) {
  const puntos = [];
  const fase = azar.entre(0, 6);
  for (let i = 0; i <= 8; i += 1) puntos.push([-1.04 + Math.sin(i + fase) * 0.015, SUELO - (SUELO * i) / 8]);
  for (let i = 1; i < 34; i += 1) {
    const a = Math.PI - (i / 34) * Math.PI;
    puntos.push([Math.cos(a) * 1.04, -Math.sin(a) * 0.98]);
  }
  for (let i = 0; i <= 8; i += 1) puntos.push([1.04 + Math.sin(i * 1.3 + fase) * 0.015, (SUELO * i) / 8]);
  return puntos;
}

export function crearGlicinas({ escena, seccion, ancla, movil }) {
  const base = crearBase(escena);
  const { comunes } = base;
  const uVP = { value: new THREE.Vector2() };
  const uAvance = { value: 0 };
  const uF = { value: 1 };
  const uAlto = { value: 1 };
  const comunPlano = {
    uTam: comunes.uTam, uTiempo: comunes.uTiempo, uTinte: comunes.uTinte, uRuido: comunes.uRuido, uVP,
  };

  const mapaRacimos = base.pintado(512, 384, pintarRacimos);
  const mapaAbeja = base.pintado(192, 80, pintarAbeja);
  const mapaZorro = base.pintado(320, 220, pintarZorro);
  const mapaOreja = base.pintado(96, 112, pintarOreja);
  const mapaOjo = base.pintado(64, 48, pintarOjo);
  const mapaPolen = base.pintado(32, 32, pintarPolen);

  const fondo = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PLANO, fragmentShader: FRAGMENTO_FONDO, uniforms: comunPlano,
  }, 0);
  const sendero = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PLANO, fragmentShader: FRAGMENTO_SENDERO,
    uniforms: Object.assign({ uF, uAlto, uAvance }, comunPlano),
  }, 1);

  /* Arcos, de cerca (0) a lejos; se pintan al revés. */
  const arcos = HONDOS.map((z, i) => {
    const orden = 2 + (HONDOS.length - 1 - i) * 2;
    const uniforms = {
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte,
      uRuido: comunes.uRuido, uVP, uAvance, uZ: { value: z }, uSacude: comunes.uSacude, uSacudeMas: comunes.uSacudeMas,
    };
    const ramas = base.poner(new THREE.BufferGeometry(), {
      vertexShader: VERTICE_ARCO, fragmentShader: FRAGMENTO_ARCO, uniforms,
    }, orden);
    const racimos = base.poner(new THREE.BufferGeometry(), {
      vertexShader: VERTICE_RACIMO, fragmentShader: FRAGMENTO_RACIMO, premultipliedAlpha: true,
      uniforms: Object.assign({ uMapa: { value: mapaRacimos } }, uniforms),
    }, orden + 1);
    return { z, ramas, racimos, cuantos: 0 };
  });

  const haces = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PLANO, fragmentShader: FRAGMENTO_HAZ, blending: THREE.AdditiveBlending, uniforms: comunPlano,
  }, 20);
  const abejas = crearLaminas(base, mapaAbeja, [2, 1], 21);
  const polen = crearLaminas(base, mapaPolen, [1, 1], 21);
  const zorro = crearFigura(base, mapaZorro, 22);
  const ojo = crearFigura(base, mapaOjo, 23);
  const oreja = crearFigura(base, mapaOreja, 23);
  const petalos = crearPetalos(base, { colores: ['#8E73C4', '#CBB6EC', '#F6E4F4'], muesca: 0.15 }, 24);
  const rojos = crearRojos({ comunes, poner: base.poner, movil }, 25);
  const arboles = crearArboles(base, { movil, orden: 24, buscar: (x, y) => glicinaEn(x, y) });

  let P = null;
  let reloj = 0;
  let avance = null;
  let toque = -10;
  let alfaOjo = 0;
  let toques = 0;
  let nivelParticulas = 1;
  let cuantosPetalos = 0;
  let cuantasAbejas = 0;
  let extrasPorNivel = true;
  let flores = []; // dónde se puede posar una abeja: { x, y, z } como se vería a una unidad
  let vuelos = []; // el estado de cada abeja
  let granos = []; // polen en el aire
  let azarVuelo = azarCon(203);

  /* ── Geometría que depende del tamaño ── */
  function medir() {
    const W = ancla.clientWidth;
    const H = ancla.clientHeight;
    const fx = Math.max(W * 0.82, H * 0.46);
    const fy = H * 0.7;
    const chico = Math.max(0.74, Math.min(1.3, Math.min(W, H) / 560));
    P = { W, H, fx, fy, chico };
    comunes.uTam.value.set(W, H);
    uVP.value.set(W / 2, H * 0.55);
    uF.value = fx;
    uAlto.value = SUELO * fy;

    cambiarGeometria(fondo, cuadros([{ x: 0, y: 0, w: W, h: H }]));
    cambiarGeometria(sendero, cuadros([{ x: 0, y: uVP.value.y, w: W, h: H - uVP.value.y }]));
    const ancho = Math.max(150, W * 0.34);
    cambiarGeometria(haces, cuadros([
      { x: W * 0.3 - ancho / 2, y: -H * 0.04, w: ancho, h: H * 0.94, dato: 0 },
      { x: W * 0.72 - ancho / 2, y: -H * 0.02, w: ancho * 0.8, h: H * 0.82, dato: 1 },
    ]));
    medirArcos(P);
    rojos.medir(P);

    cuantosPetalos = Math.round(66 / (movil ? 3 : 1));
    const azar = azarCon(87);
    petalos.desde.value = -20;
    petalos.rango.value = H * 0.96;
    cambiarGeometria(petalos.objeto, geometriaPetalos(Array.from({ length: cuantosPetalos }, () => ({
      x: azar.entre(0, W), y: azar.entre(0, H), vel: azar.entre(14, 34), tam: azar.entre(3.5, 7.5) * chico,
      fase: azar.entre(0, 6.28), giro: azar.entre(-1.4, 1.4), ritmo: azar.entre(0.6, 2), tono: azar(),
    }))));

    cuantasAbejas = movil ? 2 : 5;
    vuelos = [];
    granos = [];
    cambiarGeometria(abejas, geometriaLaminas(Array.from({ length: cuantasAbejas }, () => ({ x: 0, y: 0, w: 1, h: 1 })), 1));
    cambiarGeometria(polen, geometriaLaminas(Array.from({ length: movil ? MAX_POLEN / 3 : MAX_POLEN }, () => ({ x: 0, y: 0, w: 0, h: 0 })), 1));
    ajustarCuantos();
  }

  function medirArcos({ fx, fy }) {
    const u = Math.min(fy, fx * 1.5); // tamaño de los racimos: en pantallas estrechas no se agigantan
    flores = [];
    arcos.forEach((arco, k) => {
      const azar = azarCon(101 + k * 13);
      const px = ([x, y]) => [x * fx, y * fy];
      const linea = contorno(azar);
      /* Dos sarmientos trenzados. */
      const tiras = [0, 1].map((hebra) => ({
        puntos: linea.map(([x, y], i) => {
          const onda = Math.sin(i * 0.62 + hebra * Math.PI + k) * 0.032;
          return px([x * (1 + onda), y * (1 + onda)]);
        }),
        ancho: (v) => fy * (hebra ? 0.036 : 0.062) * (1 + 0.5 * Math.abs(v - 0.5) + Math.sin(v * 37 + k) * 0.12),
        dato: [k * 2 + hebra, 0],
      }));
      /* Sarmientos sueltos que se enroscan y bajan. */
      for (let i = 0; i < 3; i += 1) {
        const a = azar.entre(0.15, 3.0);
        const x = Math.cos(a) * 1.02;
        const y = -Math.sin(a) * 0.96;
        const caida = azar.entre(0.12, 0.3);
        tiras.push({
          puntos: Array.from({ length: 12 }, (_, j) => {
            const v = j / 11;
            return px([x + Math.sin(v * 7 + i) * 0.05 * v, y + caida * v]);
          }),
          ancho: (v) => fy * 0.026 * (1 - v * 0.7),
          dato: [k * 2 + i, 1],
        });
      }
      cambiarGeometria(arco.ramas, cintas(tiras));

      const lista = [];
      const colgar = (x, y, largo, celda, giro) => {
        const alto = largo * u;
        lista.push([x * fx, y * fy - alto * 0.05, alto * 0.39, alto, giro, celda, azar.entre(0, 6.28), 0.07]);
      };
      const cuantos = movil ? 22 : 40;
      /* Techo: detrás del arco, más arriba y afuera, en tonos hondos. */
      for (let i = 0; i < cuantos * 0.45; i += 1) {
        const a = 0.1 + (i / (cuantos * 0.45)) * 2.94 + azar.entre(-0.08, 0.08);
        const r = azar.entre(1.1, 1.34);
        colgar(Math.cos(a) * r, -Math.sin(a) * r, azar.entre(0.34, 0.62), azar() < 0.6 ? 0 : 1, azar.entre(-0.12, 0.12));
      }
      /* Los que cuelgan del arco. En el centro son más cortos, para dejar ver la salida. */
      for (let i = 0; i < cuantos; i += 1) {
        const a = 0.12 + (i / (cuantos - 1)) * 2.9 + azar.entre(-0.05, 0.05);
        const centro = Math.sin(a) ** 6;
        const r = azar.entre(0.98, 1.08);
        const sorteo = azar();
        const celda = sorteo < 0.24 ? 0 : (sorteo < 0.62 ? 1 : (sorteo < 0.86 ? 2 : 3));
        colgar(Math.cos(a) * r, -Math.sin(a) * r, azar.entre(0.3, 0.66) * (1 - 0.42 * centro), celda, azar.entre(-0.07, 0.07));
      }
      /* Enredados en los pies. */
      for (let i = 0; i < (movil ? 6 : 10); i += 1) {
        const lado = i % 2 ? 1 : -1;
        colgar(lado * azar.entre(1.0, 1.28), azar.entre(-0.34, 0.2), azar.entre(0.24, 0.46), Math.floor(azar.entre(0, 3)), azar.entre(-0.15, 0.15));
      }

      /* Cada racimo es una flor donde posarse, algo por debajo de su mitad. */
      lista.forEach(([x, y, , alto, giro]) => {
        flores.push({ x: x - Math.sin(giro) * alto * 0.6, y: y + Math.cos(giro) * alto * 0.6, z: arco.z, alto });
      });

      const g = tira(4);
      g.setAttribute('aSitio', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((l) => l.slice(0, 4))), 4));
      g.setAttribute('aExtra', new THREE.InstancedBufferAttribute(new Float32Array(lista.flatMap((l) => l.slice(4))), 4));
      arco.cuantos = lista.length;
      g.instanceCount = lista.length;
      cambiarGeometria(arco.racimos, g);
    });
  }

  /* ── Movimiento ── */
  /* Dónde cae ahora en pantalla una flor, o null si no está a la vista. */
  function enPantalla(flor) {
    const d = flor.z - uAvance.value;
    if (d < 1 || d > 4.6) return null;
    const x = uVP.value.x + flor.x / d;
    const y = uVP.value.y + flor.y / d;
    return x > 18 && x < P.W - 18 && y > P.H * 0.1 && y < P.H * 0.84 ? { x, y } : null;
  }

  /* Otra flor a la vista, mejor si no está ni pegada ni en la otra punta. */
  function elegirFlor(desde) {
    const vistas = flores.map((flor) => ({ flor, sitio: enPantalla(flor) })).filter((f) => f.sitio);
    if (!vistas.length) return null;
    const lejos = (f) => Math.hypot(f.sitio.x - desde.x, f.sitio.y - desde.y);
    const buenas = vistas.filter((f) => lejos(f) > 50 && lejos(f) < Math.max(220, P.W * 0.45));
    const entre = buenas.length ? buenas : vistas;
    return entre[Math.floor(azarVuelo() * entre.length)];
  }

  function despegar(abeja, segundos) {
    const destinoFlor = elegirFlor(abeja);
    const meta = destinoFlor ? destinoFlor.sitio : { x: azarVuelo.entre(0.1, 0.9) * P.W, y: azarVuelo.entre(0.25, 0.7) * P.H };
    const largo = Math.hypot(meta.x - abeja.x, meta.y - abeja.y);
    Object.assign(abeja, {
      flor: destinoFlor && destinoFlor.flor, meta, x0: abeja.x, y0: abeja.y, sale: segundos,
      dura: Math.min(2.6, Math.max(0.9, largo / (150 * P.chico))), posada: false,
      /* Dos puntos de control por encima y a un lado: la curva nunca es una recta. */
      curva: [azarVuelo.entre(-0.5, 0.5) * largo, -azarVuelo.entre(0.2, 0.6) * largo, azarVuelo.entre(-0.35, 0.35) * largo, -azarVuelo.entre(0.1, 0.45) * largo],
    });
  }

  function soltarPolen(abeja, segundos) {
    const sitios = polen.geometry.instanceCount;
    if (granos.length >= sitios) granos.shift();
    granos.push({
      x: abeja.x + azarVuelo.entre(-7, 7), y: abeja.y + azarVuelo.entre(4, 12), vx: azarVuelo.entre(-12, 12),
      vy: azarVuelo.entre(-4, 14), lado: azarVuelo.entre(5, 8.5) * P.chico, sale: segundos,
    });
  }

  function ponerAbejas(segundos) {
    const { chico, W, H } = P;
    const visibles = extrasPorNivel && hayExtras();
    abejas.visible = visibles;
    polen.visible = visibles;
    if (!visibles) return;
    const atributo = abejas.geometry.getAttribute('aSitio');
    const extra = abejas.geometry.getAttribute('aExtra');
    while (vuelos.length < cuantasAbejas) {
      const i = vuelos.length;
      const abeja = { x: W * (i % 2 ? 1.05 : -0.05), y: H * (0.25 + 0.12 * i), va: i % 2 ? -1 : 1 };
      despegar(abeja, segundos - i * 0.3);
      vuelos.push(abeja);
    }
    vuelos.forEach((abeja, i) => {
      let giro = 0;
      let celda = 0;
      if (abeja.posada) {
        const sitio = enPantalla(abeja.flor);
        /* La flor se mueve con el avance del túnel: la abeja va con ella. */
        if (sitio) Object.assign(abeja, sitio);
        if (segundos - abeja.llego < 0.8 && segundos - abeja.ultimoGrano > 0.08) {
          abeja.ultimoGrano = segundos;
          soltarPolen(abeja, segundos);
        }
        if (!sitio || segundos > abeja.hasta) despegar(abeja, segundos);
      } else {
        const u = acotar((segundos - abeja.sale) / abeja.dura);
        const s2 = u * u * (3 - 2 * u);
        const meta = (abeja.flor && enPantalla(abeja.flor)) || abeja.meta;
        const [ax, ay, bx, by] = abeja.curva;
        const v = 1 - s2;
        const en = (p0, p1, p2, p3) => v * v * v * p0 + 3 * v * v * s2 * p1 + 3 * v * s2 * s2 * p2 + s2 * s2 * s2 * p3;
        const temblor = Math.sin(Math.PI * u) * 4 * chico;
        const x = en(abeja.x0, abeja.x0 + ax, meta.x + bx, meta.x) + Math.sin(segundos * 11 + i) * temblor;
        const y = en(abeja.y0, abeja.y0 + ay, meta.y + by, meta.y) + Math.cos(segundos * 13 + i) * temblor;
        if (Math.abs(x - abeja.x) > 0.4) abeja.va = x > abeja.x ? 1 : -1;
        giro = acotar((y - abeja.y) * 0.04, -0.3, 0.3) * abeja.va;
        abeja.x = x;
        abeja.y = y;
        celda = Math.floor(segundos * 18 + i) % 2;
        if (u >= 1) {
          if (abeja.flor && enPantalla(abeja.flor)) {
            Object.assign(abeja, { posada: true, llego: segundos, hasta: segundos + azarVuelo.entre(1.2, 2.8), ultimoGrano: -1 });
          } else despegar(abeja, segundos);
        }
      }
      const lado = (30 + (i % 3) * 3) * chico;
      atributo.setXYZW(i, abeja.x, abeja.y - (abeja.posada ? lado * 0.2 : 0), lado * 1.2 * abeja.va, lado);
      extra.setXY(i, giro, celda);
    });
    atributo.needsUpdate = true;
    extra.needsUpdate = true;
    ponerPolen(segundos);
  }

  function ponerPolen(segundos) {
    granos = granos.filter((g) => segundos - g.sale < VIDA_GRANO);
    const atributo = polen.geometry.getAttribute('aSitio');
    for (let i = 0; i < polen.geometry.instanceCount; i += 1) {
      const g = granos[i];
      if (!g) {
        atributo.setXYZW(i, 0, 0, 0, 0);
        continue;
      }
      const e = segundos - g.sale;
      const lado = g.lado * (1 - e / VIDA_GRANO);
      atributo.setXYZW(i, g.x + g.vx * e, g.y + g.vy * e + 22 * e * e, lado, lado);
    }
    atributo.needsUpdate = true;
  }

  /* Instante fijo: cada abeja posada en una flor, sin polen en el aire. */
  function posarAbejas(segundos) {
    azarVuelo = azarCon(203);
    granos = [];
    vuelos = Array.from({ length: cuantasAbejas }, (_, i) => {
      const desde = { x: P.W * (i % 2 ? 0.85 : 0.15), y: P.H * (0.25 + 0.11 * i) };
      const elegida = elegirFlor(desde);
      return Object.assign({ va: i % 2 ? -1 : 1, flor: elegida && elegida.flor, posada: Boolean(elegida), llego: -10, hasta: segundos + 2 },
        elegida ? elegida.sitio : desde, elegida ? {} : { meta: desde, x0: desde.x, y0: desde.y, sale: segundos, dura: 1, curva: [0, 0, 0, 0] });
    });
  }

  /* Sitio del zorrito: abajo a la izquierda, a la entrada del túnel. */
  function sitioZorro() {
    const { W, H, chico } = P;
    const ancho = 138 * chico;
    return { x: Math.max(ancho / 2 + 2, W * 0.1), y: H * 0.895, ancho, alto: ancho * (220 / 320) };
  }

  /* Dormido; tocado, abre un ojo, mueve la oreja, lo cierra y se acurruca. */
  function ponerZorro(segundos) {
    const z = sitioZorro();
    const respira = 1 + Math.sin(segundos * 1.5) * 0.018;
    const e = segundos - toque;
    const tic = e >= 0 && e < 1.4 ? Math.sin(e * 22) * Math.exp(-e * 2.6) * 0.5 : 0;
    const acurruca = e > 1.25 && e < 3.4 ? Math.sin((Math.PI * (e - 1.25)) / 2.15) : 0;
    const k = z.ancho / 320;
    const kx = k * (1 - 0.05 * acurruca);
    const ky = k * respira * (1 - 0.13 * acurruca);
    zorro.poner({ x: z.x, y: z.y, w: 320 * kx, h: 220 * ky, apoyoY: 0.9 });
    alfaOjo = e >= 0 ? Math.min(1, e / 0.18) * (1 - acotar((e - 1.25) / 0.2)) : 0;
    ojo.objeto.visible = alfaOjo > 0;
    ojo.poner({ x: z.x + (83 - 160) * kx, y: z.y + (148 - 198) * ky, w: 64 * kx, h: 48 * ky, alfa: alfaOjo });
    oreja.poner({
      x: z.x + (114 - 160) * kx, y: z.y + (115 - 198) * ky, w: 56 * kx, h: 66 * ky,
      giro: 0.12 + tic + acurruca * 0.3, apoyoY: 0.94,
    });
  }

  function ajustarCuantos() {
    petalos.objeto.geometry.instanceCount = Math.ceil(cuantosPetalos * nivelParticulas);
  }

  function animar(t, segundos) {
    base.hora(t);
    rojos.mirar();
    uAvance.value = avance;
    /* Lo que ya quedó atrás no se pinta. */
    arcos.forEach((arco) => {
      const visible = arco.z - avance > 0.45;
      arco.ramas.visible = visible;
      arco.racimos.visible = visible;
    });
    ponerAbejas(segundos);
    ponerZorro(segundos);
  }

  const destino = (t) => -0.5 * (1 - acotar((t - 0.34) / 0.08)) + acotar((t - 0.42) / 0.14) * RECORRIDO;

  /* Cada racimo a la vista responde; de cerca se ven más grandes y también lo es su sitio. */
  function glicinaEn(x, y) {
    if (!P) return null;
    for (const flor of flores) {
      const d = flor.z - uAvance.value;
      if (d < 0.6 || d > 6) continue;
      const alto = flor.alto / d;
      if (Math.abs(x - uVP.value.x - flor.x / d) < Math.max(13, alto * 0.2) &&
        Math.abs(y - uVP.value.y - flor.y / d) < Math.max(13, alto * 0.5)) {
        return { tipo: 'glicina', clave: 'glicina', radio: Math.max(120, alto * 1.5) };
      }
    }
    return null;
  }

  function despertar(x, y) {
    if (!P || sinMovimiento()) return false;
    const z = sitioZorro();
    if (Math.abs(x - z.x) > z.ancho / 2 + 12 || y < z.y - z.alto - 12 || y > z.y + 12) return false;
    toque = reloj;
    toques += 1;
    return true;
  }
  const dejarDeOir = escucharToques(seccion, ancla, {
    toque: (x, y) => { if (!despertar(x, y)) arboles.tocar(x, y); },
    pasar: (x, y) => ancla.contains(seccion.querySelector('.lienzo3d')) && arboles.pasar(x, y),
  });

  return {
    medir,
    actualizar(t, dt, viento) {
      reloj += dt;
      base.avanzar(dt, viento);
      const objetivo = destino(t);
      /* Un poco de inercia: el avance no tiembla con el dedo. */
      avance = avance === null ? objetivo : avance + (objetivo - avance) * Math.min(1, dt * 6);
      animar(t, reloj);
    },
    /* Instante fijo: el primer arco enmarca el túnel. */
    quieto(t) {
      reloj = 3;
      avance = 0.2;
      toque = -10;
      comunes.uTiempo.value = 4;
      comunes.uViento.value = 0.5;
      comunes.uDeriva.value = 2;
      uAvance.value = avance;
      posarAbejas(3);
      animar(t, 3);
      granos = [];
      ponerPolen(3);
      arboles.borrar();
    },
    /* El toque llega por el clic de la sección: el contenido está por delante del lienzo. */
    tocar: () => false,
    calidad(nivel) {
      nivelParticulas = nivel.particulas;
      /* Abejas y polen son lo primero que se quita si el equipo va justo. */
      extrasPorNivel = nivel.nombre === 'alta';
      abejas.visible = extrasPorNivel && hayExtras();
      polen.visible = abejas.visible;
      haces.visible = nivel.reflejo;
      rojos.calidad(nivel);
      arcos.forEach((arco) => {
        /* En calidad baja se quitan los racimos enredados en los pies, que van al final de la lista. */
        arco.racimos.geometry.instanceCount = nivel.particulas < 0.4 ? Math.ceil(arco.cuantos * 0.86) : arco.cuantos;
      });
      ajustarCuantos();
    },
    info: () => ({
      clima: 'glicinas', avance: Number((avance || 0).toFixed(3)), petalos: petalos.objeto.geometry.instanceCount, toques,
      rojos: rojos.cuantos(), ojo: Number(alfaOjo.toFixed(2)),
      abejas: abejas.visible ? vuelos.map((a) => ({ x: Math.round(a.x), y: Math.round(a.y), posada: a.posada })) : [],
      polen: polen.visible ? granos.length : 0,
      ...arboles.info(),
    }),
    destruir() {
      dejarDeOir();
      base.destruir();
    },
  };
}
