/*
  Clima B, el bosque de cerezos en una mañana de primavera: lomas y cerezos lejanos, un suelo con
  manchas de sol donde se quedan los pétalos, un roble milenario del que sale la rama en diagonal
  (de aquí salen las pinturas de arte/b/), conejos que asoman, dos pajaritos y una ardilla. Al
  tocar un farolito, el papel se aclara y suelta pétalos.

  Contrato de un clima: medir(), actualizar(t, dt, viento), calidad(nivel), tocar(x, y),
  quieto(t), info() y destruir().
*/
import { quieto as sinMovimiento } from '../estado.js';
import { trinar } from '../sonido.js';
import { escucharToques } from '../toques.js';
import {
  THREE, GLSL_PANTALLA, cintas, cubica, cambiarGeometria, azarCon, suave,
} from './comun.js';
import {
  acotar, crearBase, crearLaminas, geometriaLaminas, crearFigura, crearPetalos, geometriaPetalos,
  crearRojos, GLSL_PETALO, degradado, radial, hoja, ovalo, crearArboles, enOvalos,
} from './clima-comun.js';

/* Dónde monta el integrador este clima. */
export const MONTAJE = { seccion: '#donadores', ancla: '.escena', imagenes: {} };

const MAX_SUELTOS = 48; // pétalos que sueltan los farolitos: cuatro a la vez
const ESCONDIDO = 4.5; // s: lo que tarda un conejo tocado en volver a asomar
const DURA_VUELO = 3; // s

/* ═════ Dibujos ═════ */

/* Flor de cerezo: cinco pétalos con muesca, corazón más oscuro y estambres. */
function flor(g, x, y, r, giro, aplaste, [hondo, medio, borde], estambres = true) {
  g.save();
  g.translate(x, y);
  g.rotate(giro * 0.3);
  g.scale(1, aplaste);
  g.rotate(giro);
  for (let k = 0; k < 5; k += 1) {
    g.rotate((Math.PI * 2) / 5);
    g.fillStyle = radial(g, 0, 0, r * 0.08, r * 1.02, [[0, hondo], [0.45, medio], [1, borde]]);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-r * 0.78, -r * 0.2, -r * 0.74, -r * 0.96, -r * 0.2, -r);
    g.lineTo(0, -r * 0.83);
    g.lineTo(r * 0.2, -r);
    g.bezierCurveTo(r * 0.74, -r * 0.96, r * 0.78, -r * 0.2, 0, 0);
    g.fill();
    g.strokeStyle = 'rgba(154, 47, 92, 0.16)';
    g.lineWidth = 0.8;
    g.stroke();
  }
  if (!estambres) {
    ovalo(g, 0, 0, r * 0.2, r * 0.2, hondo);
    g.restore();
    return;
  }
  g.strokeStyle = 'rgba(154, 47, 92, 0.34)';
  g.lineWidth = Math.max(0.6, r * 0.05);
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + giro;
    const d = r * (0.3 + (i % 2) * 0.08);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    g.stroke();
    ovalo(g, Math.cos(a) * d, Math.sin(a) * d, r * 0.055, r * 0.055, i % 3 ? '#E8C77E' : '#B05C82');
  }
  g.restore();
}

const TONOS = {
  nieve: ['#EE9FBC', '#FDE6EE', '#FFF8F8'],
  claro: ['#E57FA6', '#FBD0DE', '#FFEFF3'],
  rosa: ['#C9608C', '#F4A6C0', '#FBD6E2'],
  hondo: ['#9A3F6E', '#DC85A8', '#F4B4C9'],
};

/*
  Racimo de flores: las de abajo en sombra y las de arriba a la luz, con hojas y capullos asomando.
  Borde irregular: nunca una bola lisa.
*/
function pintarRacimo(g, cx, cy, radio, mezcla, semilla, { cuantas = 68, tam = [13, 21], estambres = true } = {}) {
  const azar = azarCon(semilla);
  for (let i = 0; i < 16; i += 1) {
    const a = azar() * Math.PI * 2;
    const d = radio * azar.entre(0.55, 0.92);
    hoja(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.72, a - Math.PI / 2 + azar.entre(-0.5, 0.5),
      azar.entre(18, 30), azar() < 0.5 ? '#8FAE93' : '#A9C9A0');
  }
  const flores = Array.from({ length: cuantas }, () => {
    const a = azar() * Math.PI * 2;
    const d = Math.sqrt(azar()) * radio * (0.82 + 0.2 * Math.sin(a * 5 + semilla));
    return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.72 };
  }).sort((a, b) => b.y - a.y); // primero las de abajo
  flores.forEach((f, i) => {
    const alto = acotar((cy + radio * 0.6 - f.y) / (radio * 1.2));
    const tono = mezcla[Math.min(mezcla.length - 1, Math.floor(acotar(alto + azar.entre(-0.3, 0.3)) * mezcla.length))];
    flor(g, f.x, f.y, azar.entre(...tam) * (i % 9 === 0 ? 0.7 : 1), azar.entre(0, 6.28), azar.entre(0.62, 1), TONOS[tono], estambres);
  });
  for (let i = 0; i < 8; i += 1) {
    const a = azar() * Math.PI * 2;
    const x = cx + Math.cos(a) * radio * 0.98;
    const y = cy + Math.sin(a) * radio * 0.72;
    g.strokeStyle = '#8E6A8A';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * radio * 0.82, cy + Math.sin(a) * radio * 0.6);
    g.lineTo(x, y);
    g.stroke();
    ovalo(g, x, y, 4.5, 6, '#DC85A8', a + 1.57);
    ovalo(g, x - 1.2, y - 1.5, 1.8, 2.8, '#FBD0DE', a + 1.57);
  }
}

/* Atlas de cuatro racimos, de 256 px cada uno. */
function pintarAtlas(g) {
  pintarRacimo(g, 128, 128, 100, ['claro', 'nieve', 'nieve'], 11);
  pintarRacimo(g, 384, 128, 100, ['rosa', 'claro', 'nieve'], 23);
  pintarRacimo(g, 128, 384, 100, ['hondo', 'rosa', 'claro'], 37);
  /* El cuarto es para lejos: apretado y sin detalle, que no parezca encaje. */
  pintarRacimo(g, 384, 384, 98, ['rosa', 'claro', 'nieve'], 53, { cuantas: 170, tam: [9, 14], estambres: false });
}

/* Conejo de frente, asomando: orejas largas, mejillas y las patitas apoyadas. */
function pintarConejo(g) {
  const pelo = (x, y, r) => radial(g, x - r * 0.3, y - r * 0.5, r * 0.1, r * 1.35, [[0, '#FFFDFA'], [0.6, '#F3E7E6'], [1, '#C9B3D6']]);
  g.lineJoin = 'round';
  const oreja = (x, giro) => {
    g.save();
    g.translate(x, 96);
    g.rotate(giro);
    g.fillStyle = pelo(0, -42, 46);
    g.strokeStyle = '#8E6A8A';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-13, 0);
    g.bezierCurveTo(-30, -46, -16, -90, 0, -90);
    g.bezierCurveTo(18, -90, 28, -44, 13, 0);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = degradado(g, 0, -80, 0, 0, [[0, '#F9C6D6'], [1, '#E89AB6']]);
    g.beginPath();
    g.moveTo(-5, -4);
    g.bezierCurveTo(-16, -44, -8, -74, 1, -74);
    g.bezierCurveTo(10, -72, 15, -40, 5, -4);
    g.closePath();
    g.fill();
    g.restore();
  };
  oreja(62, -0.16);
  oreja(98, 0.3);
  g.strokeStyle = '#8E6A8A';
  g.lineWidth = 2;
  ovalo(g, 80, 182, 48, 46, pelo(80, 182, 50)); // pecho
  g.stroke();
  ovalo(g, 80, 124, 45, 39, pelo(80, 124, 46)); // cabeza
  g.stroke();
  ovalo(g, 66, 142, 20, 15, '#FFFDFA', -0.2); // hocico
  ovalo(g, 94, 142, 20, 15, '#FFFDFA', 0.2);
  [59, 101].forEach((x) => {
    ovalo(g, x, 118, 7, 9, '#3A2147');
    ovalo(g, x - 2.4, 114.5, 2.6, 3, '#FBF7F4');
    ovalo(g, x + 1.8, 121, 1.2, 1.4, '#FBF7F4');
    ovalo(g, x + (x < 80 ? -12 : 12), 134, 8, 5, 'rgba(244, 166, 192, 0.55)');
  });
  g.fillStyle = '#E57FA6';
  g.beginPath();
  g.moveTo(74, 133);
  g.quadraticCurveTo(80, 130, 86, 133);
  g.quadraticCurveTo(83, 140, 80, 140);
  g.quadraticCurveTo(77, 140, 74, 133);
  g.fill();
  g.lineWidth = 1.2;
  g.beginPath();
  g.moveTo(80, 140);
  g.quadraticCurveTo(78, 149, 71, 148);
  g.moveTo(80, 140);
  g.quadraticCurveTo(82, 149, 89, 148);
  [-1, 1].forEach((l) => {
    g.moveTo(80 + l * 22, 141);
    g.quadraticCurveTo(80 + l * 44, 134, 80 + l * 62, 136);
    g.moveTo(80 + l * 22, 146);
    g.quadraticCurveTo(80 + l * 44, 148, 80 + l * 58, 156);
  });
  g.stroke();
  g.lineWidth = 2;
  [60, 100].forEach((x) => {
    ovalo(g, x, 180, 14, 11, '#FBF7F4');
    g.stroke();
  });
}

/* Pajarito de perfil, mirando a la derecha. `vuela`: ala en alto y patas recogidas. */
function pintarPajaro(g, ox, oy, dorso, pecho, ala, vuela) {
  g.save();
  g.translate(ox, oy);
  g.strokeStyle = '#6B4A78';
  g.lineJoin = 'round';
  g.lineWidth = 2;
  /* cola */
  g.fillStyle = ala;
  g.beginPath();
  g.moveTo(44, 62);
  g.lineTo(6, 46);
  g.quadraticCurveTo(2, 56, 12, 58);
  g.quadraticCurveTo(4, 66, 16, 70);
  g.lineTo(46, 78);
  g.closePath();
  g.fill();
  g.stroke();
  /* patas */
  if (!vuela) {
    g.beginPath();
    g.moveTo(62, 88);
    g.lineTo(60, 104);
    g.moveTo(76, 88);
    g.lineTo(78, 104);
    g.stroke();
  }
  /* cuerpo y cabeza en una sola forma */
  g.fillStyle = degradado(g, 60, 20, 80, 96, [[0, dorso], [0.52, dorso], [0.72, pecho], [1, '#FFF6EE']]);
  g.beginPath();
  g.moveTo(34, 62);
  g.bezierCurveTo(46, 44, 60, 46, 70, 34);
  g.bezierCurveTo(82, 16, 112, 24, 108, 46);
  g.bezierCurveTo(112, 72, 94, 92, 70, 92);
  g.bezierCurveTo(50, 92, 36, 80, 34, 62);
  g.fill();
  g.stroke();
  /* ala */
  g.fillStyle = degradado(g, 40, 50, 84, 82, [[0, '#FFF6EE'], [0.25, ala], [1, ala]]);
  g.beginPath();
  g.moveTo(80, 58);
  if (vuela) {
    g.bezierCurveTo(74, 30, 52, 8, 26, 6);
    g.bezierCurveTo(32, 34, 44, 62, 80, 58);
  } else {
    g.bezierCurveTo(80, 80, 56, 82, 32, 72);
    g.bezierCurveTo(42, 56, 62, 48, 80, 58);
  }
  g.fill();
  g.stroke();
  /* pico y ojo */
  g.fillStyle = '#E8B45E';
  g.beginPath();
  g.moveTo(106, 40);
  g.lineTo(124, 46);
  g.lineTo(107, 52);
  g.closePath();
  g.fill();
  g.stroke();
  ovalo(g, 93, 41, 5.2, 6, '#3A2147');
  ovalo(g, 91.4, 38.6, 2, 2.2, '#FBF7F4');
  ovalo(g, 88, 54, 8, 5, 'rgba(244, 166, 192, 0.65)');
  g.restore();
}

/* Ardilla: celda 0 el cuerpo, celda 1 la cola esponjosa (se mece aparte). Miran a la derecha. */
function pintarArdilla(g) {
  const piel = (x, y, r) => radial(g, x, y - r * 0.6, r * 0.1, r * 1.5, [[0, '#E9A873'], [0.55, '#B96F4A'], [1, '#7E4452']]);
  g.strokeStyle = '#6E3A52';
  g.lineJoin = 'round';
  g.lineWidth = 2;
  /* cuerpo */
  ovalo(g, 78, 134, 30, 24, piel(78, 134, 30), -0.5); // anca
  g.stroke();
  g.fillStyle = piel(100, 118, 40);
  g.beginPath();
  g.moveTo(62, 130);
  g.bezierCurveTo(70, 96, 104, 90, 122, 98);
  g.bezierCurveTo(140, 110, 136, 138, 120, 148);
  g.bezierCurveTo(100, 160, 70, 158, 62, 130);
  g.fill();
  g.stroke();
  ovalo(g, 116, 128, 14, 22, '#F6DFC6', 0.55); // panza
  /* oreja, cabeza */
  [[126, 62, -0.3], [144, 60, 0.15]].forEach(([x, y, giro]) => {
    g.save();
    g.translate(x, y + 16);
    g.rotate(giro);
    g.fillStyle = '#B96F4A';
    g.beginPath();
    g.moveTo(-9, 4);
    g.quadraticCurveTo(-8, -20, 1, -30);
    g.quadraticCurveTo(10, -16, 9, 4);
    g.fill();
    g.stroke();
    ovalo(g, 1, -9, 3.5, 9, '#F4A6C0');
    g.restore();
  });
  g.fillStyle = piel(140, 90, 32);
  g.beginPath();
  g.moveTo(112, 100);
  g.bezierCurveTo(108, 68, 140, 60, 158, 76);
  g.bezierCurveTo(166, 84, 176, 92, 172, 99);
  g.bezierCurveTo(166, 112, 136, 120, 112, 100);
  g.fill();
  g.stroke();
  ovalo(g, 156, 101, 15, 9, '#F6DFC6', -0.15);
  ovalo(g, 147, 86, 5.5, 6.5, '#3A2147');
  ovalo(g, 145.4, 83.4, 2.1, 2.4, '#FBF7F4');
  ovalo(g, 172, 95, 4, 3.4, '#6E3A52');
  /* patas */
  g.fillStyle = '#A35F45';
  [[126, 140, 0.4], [76, 154, 0]].forEach(([x, y, giro]) => {
    ovalo(g, x, y, 17, 8, '#A35F45', giro);
    g.stroke();
  });
  /* cola, en la celda de al lado */
  g.save();
  g.translate(200, 0);
  g.fillStyle = degradado(g, 30, 30, 170, 170, [[0, '#F0B984'], [0.5, '#C27A50'], [1, '#8A4A55']]);
  g.beginPath();
  g.moveTo(152, 170);
  g.bezierCurveTo(70, 196, 6, 140, 26, 80);
  g.bezierCurveTo(44, 24, 118, 4, 152, 40);
  g.bezierCurveTo(172, 62, 156, 92, 132, 84);
  g.bezierCurveTo(146, 62, 108, 54, 92, 80);
  g.bezierCurveTo(74, 112, 120, 140, 170, 140);
  g.closePath();
  g.fill();
  g.stroke();
  const azar = azarCon(41);
  g.lineWidth = 1.6;
  for (let i = 0; i < 90; i += 1) {
    const u = azar();
    const a = Math.PI * (0.55 + u * 1.25);
    const r = azar.entre(34, 68);
    const x = 100 + Math.cos(a) * r;
    const y = 100 + Math.sin(a) * r * 0.95;
    g.strokeStyle = azar() < 0.5 ? 'rgba(255, 226, 196, 0.75)' : 'rgba(122, 62, 78, 0.45)';
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8 - 3, x + Math.cos(a + 0.35) * 16, y + Math.sin(a + 0.35) * 16);
    g.stroke();
  }
  g.restore();
}

/* La bellota que suelta la ardilla (48 x 56). */
function pintarBellota(g) {
  g.lineJoin = 'round';
  g.strokeStyle = '#5E3048';
  g.lineWidth = 2;
  g.fillStyle = radial(g, 19, 28, 3, 26, [[0, '#F0C185'], [0.6, '#C98A4E'], [1, '#8E5A40']]);
  g.beginPath();
  g.moveTo(10, 24);
  g.bezierCurveTo(9, 42, 18, 50, 24, 54);
  g.bezierCurveTo(30, 50, 39, 42, 38, 24);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = degradado(g, 0, 10, 0, 28, [[0, '#A9764A'], [1, '#6E4636']]);
  g.beginPath();
  g.moveTo(6, 26);
  g.bezierCurveTo(8, 6, 40, 6, 42, 26);
  g.quadraticCurveTo(24, 32, 6, 26);
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(24, 11);
  g.quadraticCurveTo(24, 4, 30, 2);
  g.stroke();
}

/* Nota de un canto: dos cabezas unidas, con filo claro para leerse sobre las flores (64 x 64). */
function pintarNota(g) {
  g.lineCap = 'round';
  g.lineJoin = 'round';
  [['#FBF7F4', 10], ['#6B4A78', 4.5]].forEach(([color, ancho]) => {
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = ancho;
    g.beginPath();
    g.moveTo(22, 46);
    g.lineTo(22, 14);
    g.lineTo(50, 8);
    g.lineTo(50, 40);
    g.stroke();
    [[16, 47], [44, 41]].forEach(([x, y]) => ovalo(g, x, y, 7 + (ancho - 4.5) / 2, 5.5 + (ancho - 4.5) / 2, color, -0.35));
  });
}

/* ═════ Shaders propios ═════ */

const VERTICE_PLANO = /* glsl */`
${GLSL_PANTALLA}
varying vec2 vPx;
void main() { vPx = position.xy; gl_Position = aPantalla(position.xy); }
`;

/* Luz alta y fresca: un resplandor suave desde arriba y unos haces casi invisibles. */
const FRAGMENTO_LUZ = /* glsl */`
uniform vec2 uTam;
uniform float uTiempo;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  vec2 q = (vPx - vec2(uTam.x * 0.68, -uTam.y * 0.04)) / vec2(uTam.x * 0.95, uTam.y * 0.72);
  float halo = pow(max(0.0, 1.0 - length(q)), 1.5);
  float angulo = atan(q.x, q.y + 0.25);
  float haces = smoothstep(0.52, 0.78, texture(uRuido, vec2(angulo * 0.9 + uTiempo * 0.006, 0.4)).r);
  float a = halo * 0.72 + haces * halo * 0.3;
  gl_FragColor = vec4(1.0, 0.98, 0.90, a);
}
`;

/* Dos lomas lejanas con la bruma de la mañana entre ellas. */
const FRAGMENTO_LOMAS = /* glsl */`
uniform vec2 uTam;
uniform float uBase;
uniform vec3 uNiebla, uTinte;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  float x = vPx.x;
  float y = vPx.y;
  float l1 = uBase - uTam.y * 0.115 - sin(x / 190.0 + 1.3) * 22.0 - sin(x / 71.0) * 7.0;
  float l2 = uBase - uTam.y * 0.045 - sin(x / 150.0 + 4.1) * 18.0 - sin(x / 53.0 + 2.0) * 5.0;
  float a1 = smoothstep(-1.2, 1.2, y - l1);
  if (a1 <= 0.0 && y < l2 - 2.0) discard;
  float grano = texture(uRuido, vec2(x / 210.0, y / 90.0)).r;
  vec3 c = mix(vec3(0.80, 0.90, 0.85), vec3(0.87, 0.93, 0.84), smoothstep(0.0, 70.0, y - l1));
  c = mix(c, vec3(0.93, 0.96, 0.90), smoothstep(0.55, 0.72, grano) * 0.6);
  float a2 = smoothstep(-1.2, 1.2, y - l2);
  vec3 c2 = mix(vec3(0.72, 0.86, 0.76), vec3(0.81, 0.90, 0.78), smoothstep(0.0, 80.0, y - l2) + (grano - 0.5) * 0.7);
  c2 += vec3(0.08, 0.07, 0.02) * (1.0 - smoothstep(0.0, 9.0, y - l2));
  /* Bruma al pie de la loma lejana. */
  c = mix(c, uNiebla, (1.0 - smoothstep(0.0, 46.0, abs(y - l2 + 8.0))) * 0.7);
  c = mix(c, c2, a2);
  gl_FragColor = vec4(c * uTinte, max(a1, a2));
}
`;

/* El suelo: hierba pintada en perspectiva, manchas de sol y la alfombra de pétalos que crece. */
const FRAGMENTO_SUELO = /* glsl */`
uniform vec2 uTam;
uniform float uBase, uTiempo, uViento, uAlfombra;
uniform vec3 uTinte;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  float x = vPx.x;
  float borde = uBase + sin(x / 170.0 + 0.7) * 8.0 + sin(x / 61.0) * 3.0
              + (texture(uRuido, vec2(x / 70.0, 0.31)).r - 0.5) * 13.0;
  float dy = vPx.y - borde;
  if (dy < -1.5) discard;
  float k = clamp(dy / max(1.0, uTam.y - borde), 0.0, 1.0);
  float d = 1.0 / (0.22 + k);
  vec2 m = vec2((x - uTam.x * 0.5) * d, d);
  float n1 = texture(uRuido, vec2(m.x / 620.0, m.y * 0.55)).r;
  float n2 = texture(uRuido, vec2(x / 23.0, vPx.y / 46.0)).g;
  vec3 c = mix(vec3(0.76, 0.89, 0.72), vec3(0.54, 0.73, 0.57), smoothstep(0.0, 1.0, k));
  c = mix(c, vec3(0.45, 0.64, 0.54), smoothstep(0.46, 0.30, n1) * 0.55);
  c = mix(c, vec3(0.66, 0.82, 0.62), smoothstep(0.55, 0.8, n2) * 0.45);
  /* Manchas de sol que se mueven despacio, como hojas altas al viento. */
  vec2 s = vec2(m.x / 260.0 + sin(uTiempo * 0.21) * 0.025 * uViento, m.y * 0.9 + uTiempo * 0.004);
  float sol = smoothstep(0.56, 0.68, texture(uRuido, s).r * 0.7 + texture(uRuido, s * 2.3).g * 0.3);
  c = mix(c, vec3(1.0, 0.95, 0.76), sol * 0.85);
  /* Pétalos acumulados, menudos y apretados hacia el fondo. */
  float p = texture(uRuido, vec2(m.x / 90.0 + 0.3, m.y * 7.0)).g * 0.6 + texture(uRuido, vec2(x / 11.0, vPx.y / 7.0)).r * 0.4;
  float manto = smoothstep(0.62 - 0.07 * uAlfombra, 0.68 - 0.07 * uAlfombra, p) * uAlfombra;
  c = mix(c, mix(vec3(0.96, 0.70, 0.79), vec3(0.99, 0.86, 0.90), n2), manto * 0.8);
  c = mix(c, vec3(0.95, 0.97, 0.84), (1.0 - smoothstep(0.0, 11.0, dy)) * 0.7);
  gl_FragColor = vec4(c * uTinte, smoothstep(-1.5, 1.5, dy));
}
`;

/* Corteza: cilindro pintado a tres tonos, surcos a lo largo, musgo en el roble y borde suave. */
const VERTICE_CORTEZA = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta; // lado, avance, rama, clase (0 roble, 1 cerezo, 2 lejano, 3 hilo)
uniform float uTiempo, uViento;
varying vec4 vCinta;
varying vec2 vPx;
void main() {
  vCinta = aCinta;
  vec2 p = position.xy;
  if (aCinta.w > 2.5) p.x += sin(uTiempo * 1.1 + p.y * 0.01) * aCinta.y * aCinta.y * (2.0 + 8.0 * uViento);
  vPx = p;
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_CORTEZA = /* glsl */`
uniform vec2 uTam;
uniform vec3 uTinte, uNiebla;
uniform sampler2D uRuido;
varying vec4 vCinta;
varying vec2 vPx;
void main() {
  float l = vCinta.x;
  float clase = vCinta.w;
  if (clase > 2.5) {
    gl_FragColor = vec4(mix(vec3(0.61, 0.48, 0.24), vec3(0.91, 0.78, 0.49), smoothstep(0.2, -0.8, l)) * uTinte,
                        1.0 - smoothstep(0.6, 1.0, abs(l)));
    return;
  }
  float n = texture(uRuido, vec2(vPx.x / 46.0 + vCinta.z * 0.17, vPx.y / 46.0)).r;
  float surco = texture(uRuido, vec2(l * 1.25 + (n - 0.5) * 0.5 + vCinta.z * 0.29, vCinta.y * 0.9 + vCinta.z * 0.13)).g;
  vec3 sombra = clase < 0.5 ? vec3(0.25, 0.15, 0.27) : vec3(0.34, 0.21, 0.35);
  vec3 medio = clase < 0.5 ? vec3(0.45, 0.30, 0.40) : vec3(0.52, 0.35, 0.49);
  vec3 luz = clase < 0.5 ? vec3(0.74, 0.56, 0.55) : vec3(0.78, 0.60, 0.68);
  /* La luz viene de arriba a la derecha. */
  float t = l * 0.8 + (n - 0.5) * 0.9;
  vec3 c = mix(sombra, medio, smoothstep(-0.75, -0.05, t));
  c = mix(c, luz, smoothstep(0.28, 0.86, t));
  c *= 0.74 + 0.52 * smoothstep(0.30, 0.66, surco);
  if (clase < 0.5) {
    float musgo = smoothstep(0.50, 0.80, texture(uRuido, vPx / 170.0 + 0.4).r) * smoothstep(-0.1, 0.8, -l + (surco - 0.5));
    c = mix(c, vec3(0.47, 0.55, 0.45), musgo * 0.4 * smoothstep(uTam.y * 0.42, uTam.y * 0.8, vPx.y));
  } else {
    /* Las rayas horizontales de la corteza del cerezo. */
    float raya = smoothstep(0.62, 0.72, texture(uRuido, vec2(vPx.x / 90.0, vPx.y / 9.0 + vCinta.z * 0.3)).g);
    c = mix(c, luz, raya * 0.35);
  }
  c = mix(c, vec3(1.0, 0.88, 0.80), smoothstep(0.66, 1.0, l) * 0.35);
  if (clase > 1.5) c = mix(c, uNiebla, 0.52);
  /* Borde limpio también en lo grueso: el suavizado mide píxeles, no una parte del ancho. */
  float borde = clamp(fwidth(l) * 2.0, 0.02, 0.5);
  gl_FragColor = vec4(c * uTinte, 1.0 - smoothstep(1.0 - borde, 1.0, abs(l)));
}
`;

const VERTICE_PASTO = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta;
uniform float uTiempo, uViento;
varying vec4 vCinta;
void main() {
  vCinta = aCinta;
  vec2 p = position.xy;
  p.x += sin(uTiempo * 1.5 + aCinta.w + p.x * 0.03) * aCinta.y * aCinta.y * (1.2 + 4.0 * uViento);
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_PASTO = /* glsl */`
uniform vec3 uTinte;
varying vec4 vCinta;
void main() {
  vec3 c = vCinta.z < 0.5 ? vec3(0.62, 0.78, 0.60) : (vCinta.z < 1.5 ? vec3(0.47, 0.66, 0.53) : vec3(0.77, 0.89, 0.72));
  c *= mix(0.72, 1.1, vCinta.y) * (1.0 + 0.12 * vCinta.x);
  gl_FragColor = vec4(c * uTinte, 1.0);
}
`;

/* Pétalos que suelta un farolito: salen del papel, suben un momento y se los lleva el viento. */
const VERTICE_SUELTOS = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aEsquina;
attribute vec4 aNace; // x, y, instante, tamaño
attribute vec4 aSale; // velocidad x, velocidad y, fase, giro
uniform float uTiempo, uViento;
varying vec2 vUv;
varying float vAlfa;
void main() {
  float edad = uTiempo - aNace.z;
  float viva = step(0.0, edad) * step(edad, 3.2);
  float e = max(edad, 0.0);
  float freno = (1.0 - exp(-e * 2.2)) / 2.2;
  vec2 p = aNace.xy + aSale.xy * freno
         + vec2((24.0 + 46.0 * uViento) * e * e * 0.45 + sin(e * 4.0 + aSale.z) * 7.0 * e, 20.0 * e * e);
  float g = aSale.z + e * aSale.w;
  vec2 l = aEsquina * aNace.w * viva;
  l.y *= 0.35 + 0.65 * abs(cos(e * 5.0 + aSale.z));
  p += mat2(cos(g), sin(g), -sin(g), cos(g)) * l;
  vUv = aEsquina;
  vAlfa = viva * smoothstep(0.0, 0.12, e) * (1.0 - smoothstep(2.2, 3.2, e));
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_SUELTOS = /* glsl */`
uniform vec3 uTinte;
varying vec2 vUv;
varying float vAlfa;
${GLSL_PETALO}
void main() {
  float a = petalo(vUv, 0.6) * vAlfa;
  if (a < 0.02) discard;
  vec3 c = mix(vec3(0.86, 0.42, 0.62), vec3(1.0, 0.88, 0.92), smoothstep(-0.9, 0.8, vUv.x));
  gl_FragColor = vec4(c * uTinte, a);
}
`;

function crearSueltos(base, orden) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
  g.setAttribute('aEsquina', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const nace = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SUELTOS * 4), 4);
  const sale = new THREE.InstancedBufferAttribute(new Float32Array(MAX_SUELTOS * 4), 4);
  g.setAttribute('aNace', nace);
  g.setAttribute('aSale', sale);
  const borrar = () => {
    for (let i = 0; i < MAX_SUELTOS; i += 1) nace.setXYZW(i, 0, 0, -100, 0);
    nace.needsUpdate = true;
  };
  borrar();
  g.instanceCount = MAX_SUELTOS;
  const objeto = base.poner(g, {
    vertexShader: VERTICE_SUELTOS,
    fragmentShader: FRAGMENTO_SUELTOS,
    uniforms: {
      uTam: base.comunes.uTam, uTiempo: base.comunes.uTiempo, uViento: base.comunes.uViento, uTinte: base.comunes.uTinte,
    },
  }, orden);
  let siguiente = 0;
  return {
    objeto,
    borrar,
    soltar(x, y, cuantos) {
      for (let i = 0; i < cuantos; i += 1) {
        const a = (i / cuantos) * Math.PI * 2 + Math.random() * 0.6;
        const v = 70 + Math.random() * 90;
        nace.setXYZW(siguiente, x + Math.cos(a) * 14, y + Math.sin(a) * 20, base.comunes.uTiempo.value + Math.random() * 0.15,
          6 + Math.random() * 4);
        sale.setXYZW(siguiente, Math.cos(a) * v, Math.sin(a) * v - 50, Math.random() * 6.28, (Math.random() - 0.5) * 7);
        siguiente = (siguiente + 1) % MAX_SUELTOS;
      }
      nace.needsUpdate = true;
      sale.needsUpdate = true;
    },
  };
}

/* ═════ Composición ═════ */

/* Curvas en un lienzo de 600 x 320, con el grosor inicial y final. */
const RAMAS = [
  [[[-20, 30], [130, 40], [220, 130], [430, 138]], 44, 9],
  [[[96, 56], [150, 30], [220, 40], [300, 16]], 18, 3],
  [[[210, 104], [240, 160], [300, 180], [330, 226]], 14, 3],
  [[[286, 126], [372, 100], [440, 104], [520, 76]], 11, 2],
  [[[424, 137], [470, 140], [488, 160], [516, 164]], 9, 2],
];
/* Centro y radio de cada macizo de flores de la rama, como en el dibujo. */
const MACIZOS = [
  [30, 20, 52], [112, 34, 40], [210, 30, 36], [306, 18, 40], [332, 232, 30], [298, 176, 24],
  [440, 130, 44], [526, 72, 38], [388, 92, 26], [198, 122, 22], [518, 166, 26], [256, 92, 18],
];

/* Cintas con la corteza: `dato` es [número de rama, clase]. */
const tronco = (puntos, grueso, fino, k, clase, nudo = 0.07) => ({
  puntos,
  ancho: (u) => (grueso + (fino - grueso) * u) * (1 + Math.sin(u * 17 + k * 2.3) * nudo + Math.sin(u * 41 + k) * nudo * 0.5),
  dato: [k, clase],
});

export function crearCerezos({ escena, seccion, ancla, movil }) {
  const base = crearBase(escena);
  const { comunes } = base;
  const uBase = { value: 0 };
  const uAlfombra = { value: 0.3 };
  const plano = (fragmento, extra, orden) => base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PLANO,
    fragmentShader: fragmento,
    uniforms: Object.assign({
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte,
      uNiebla: comunes.uNiebla, uRuido: comunes.uRuido, uBase,
    }, extra),
  }, orden);
  const corteza = (orden) => base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_CORTEZA,
    fragmentShader: FRAGMENTO_CORTEZA,
    uniforms: {
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte,
      uNiebla: comunes.uNiebla, uRuido: comunes.uRuido,
    },
  }, orden);

  const atlas = base.pintado(512, 512, pintarAtlas);
  const mapaConejo = base.pintado(160, 232, pintarConejo);
  /* Arriba, los dos pájaros posados; abajo, los mismos con el ala en alto. */
  const mapaPajaro = base.pintado(256, 256, (g) => {
    [false, true].forEach((vuela) => {
      const y = vuela ? 128 : 0;
      pintarPajaro(g, 0, y, '#9C8AC8', '#F9C6D6', '#7E6AA8', vuela);
      pintarPajaro(g, 128, y, '#8FB8AE', '#FBE3BE', '#6B8F8C', vuela);
    });
  });
  const mapaBellota = base.pintado(48, 56, pintarBellota);
  const mapaNota = base.pintado(64, 64, pintarNota);
  const mapaArdilla = base.pintado(400, 200, pintarArdilla);

  const luz = plano(FRAGMENTO_LUZ, {}, 0);
  const lomas = plano(FRAGMENTO_LOMAS, {}, 1);
  const troncosLejos = corteza(2);
  const copasLejos = crearLaminas(base, atlas, [2, 2], 3);
  const troncosMedios = corteza(4);
  const copasMedias = crearLaminas(base, atlas, [2, 2], 5);
  const suelo = plano(FRAGMENTO_SUELO, { uAlfombra }, 6);
  const asentados = crearPetalos(base, { colores: ['#E88FB0', '#FBD0DE', '#FFF0F4'], muesca: 0.6 }, 7);
  const conejos = [crearFigura(base, mapaConejo, 8), crearFigura(base, mapaConejo, 8)];
  const pasto = base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PASTO,
    fragmentShader: FRAGMENTO_PASTO,
    uniforms: { uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte },
  }, 9);
  const roble = corteza(10);
  const rama = corteza(11);
  const flores = crearLaminas(base, atlas, [2, 2], 12);
  const hilo = corteza(13);
  const pajaros = [crearFigura(base, mapaPajaro, 14, [2, 2]), crearFigura(base, mapaPajaro, 14, [2, 2])];
  const notas = [0, 1, 2].map(() => crearFigura(base, mapaNota, 14));
  const colaArdilla = crearFigura(base, mapaArdilla, 15, [2, 1]);
  const cuerpoArdilla = crearFigura(base, mapaArdilla, 16, [2, 1]);
  const bellota = crearFigura(base, mapaBellota, 16);
  const sueltos = crearSueltos(base, 17);
  const petalos = crearPetalos(base, { colores: ['#E57FA6', '#FBD0DE', '#FFF4F6'], muesca: 0.6 }, 18);
  const arboles = crearArboles(base, {
    movil, orden: 17,
    buscar: (x, y) => P && enOvalos([...P.zonas.rama, ...P.zonas.roble, ...P.zonas.cerezos], x, y),
  });
  const rojos = crearRojos({ comunes, poner: base.poner, movil }, 19);

  let P = null; // medidas
  let reloj = 0;
  let progreso = 0;
  const cuantos = { petalos: 0, asentados: 0 };
  let nivelParticulas = 1;
  let toques = 0;
  const encendidos = new Set();
  /* Cuándo se tocó cada animalito (en segundos de la escena); -100 es "nunca". */
  const salto = [-100, -100];
  const vuelo = [-100, -100];
  const caida = { desde: -100, x: 0, y: 0 };
  const sitio = { conejos: [], pajaros: [], ardilla: null }; // dónde está cada uno ahora

  /* ── Geometría que depende del tamaño ── */
  function medir() {
    const W = ancla.clientWidth;
    const H = ancla.clientHeight;
    const s = Math.min(W, 640) / 600; // la misma escala que sus curvas
    const chico = Math.max(0.72, Math.min(1.25, Math.min(W, H) / 560));
    const origenY = H * 0.07;
    const enRama = ([x, y]) => [x * s, origenY + y * s];
    const ySuelo = H * 0.835;
    P = { W, H, s, chico, ySuelo, enRama, zonas: { rama: [], roble: [], cerezos: [] } };
    comunes.uTam.value.set(W, H);
    uBase.value = ySuelo;

    const cuadro = (y0, y1) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, y0, 0, W, y0, 0, 0, y1, 0, W, y1, 0], 3));
      g.setIndex([0, 1, 2, 1, 3, 2]);
      return g;
    };
    cambiarGeometria(luz, cuadro(0, H));
    cambiarGeometria(lomas, cuadro(ySuelo - H * 0.17, H));
    cambiarGeometria(suelo, cuadro(ySuelo - 20, H));

    medirLejos(P);
    medirCerezos(P);
    medirRoble(P);
    medirRama(P);
    medirSuelo(P);
    medirPetalos(P);
    rojos.medir(P);
    medirArdilla(P);
  }

  /* Lo lejano: una arboleda rosada en la cresta de la loma y, más acá, cerezos en grupos. */
  function medirLejos({ W, H, chico, ySuelo }) {
    const azar = azarCon(19);
    const tiras = [];
    const copas = [];
    for (let x = -10; x < W + 20; x += azar.entre(20, 44) * chico) {
      const cresta = ySuelo - H * 0.115 - Math.sin(x / 190 + 1.3) * 22 - Math.sin(x / 71) * 7;
      const lado = azar.entre(34, 66) * chico * (azar() < 0.2 ? 1.4 : 1);
      copas.push({ x, y: cresta - lado * 0.12, w: lado * 1.25, h: lado, celda: 3, giro: azar.entre(-0.3, 0.3),
        fase: azar.entre(0, 6), flex: 1, bruma: 0.66, brillo: 1.08 });
    }
    let k = 0;
    let x = azar.entre(10, 60);
    while (x < W + 30) {
      const lejos = azar();
      const talla = (1.15 - lejos * 0.55) * chico;
      const pie = ySuelo - H * (0.008 + lejos * 0.05) + azar.entre(-5, 5);
      const alto = H * azar.entre(0.13, 0.19) * (1.1 - lejos * 0.45);
      const cima = [x + azar.entre(-14, 14), pie - alto];
      tiras.push(tronco(cubica([[x, pie + 12], [x + 9, pie - alto * 0.3], [x - 10, pie - alto * 0.6], cima], 14), 10 * talla, 3, k, 2));
      [-1, 1].forEach((l) => {
        tiras.push(tronco(cubica([[x, pie - alto * 0.42], [x + l * 10, pie - alto * 0.64], [x + l * 22, pie - alto * 0.7],
          [x + l * 38 * talla, cima[1] + azar.entre(0, 14)]], 10), 5.5 * talla, 1.4, k + 0.5, 2));
      });
      [[0, -18], [-38, 6], [38, 4], [-14, 16], [20, -10], [4, 4]].forEach(([dx, dy], i) => {
        const lado = azar.entre(62, 90) * talla;
        copas.push({ x: cima[0] + dx * talla, y: cima[1] + dy * talla, w: lado * 1.12, h: lado * 0.9, celda: i % 3 === 0 ? 0 : 3,
          giro: azar.entre(-0.4, 0.4), fase: azar.entre(0, 6), flex: 2, bruma: 0.2 + lejos * 0.34, brillo: 1.04 });
      });
      k += 1;
      /* A veces dos juntos, a veces un claro. */
      x += Math.max(70, Math.min(170, W / 7)) * (azar() < 0.34 ? azar.entre(0.45, 0.65) : azar.entre(0.95, 1.6));
    }
    cambiarGeometria(troncosLejos, cintas(tiras));
    cambiarGeometria(copasLejos, geometriaLaminas(copas, 2));
  }

  /* Dos cerezos japoneses en los bordes, en el plano medio. */
  function medirCerezos({ W, H, chico, ySuelo, zonas }) {
    const azar = azarCon(43);
    const tiras = [];
    const copas = [];
    const margen = W < 700 ? W * 0.015 : W * 0.085;
    [[margen, 1, H * 0.5], [W - margen, -1, H * 0.42]].forEach(([x, l, cima], k) => {
      const pie = ySuelo + H * 0.045;
      const alto = pie - cima;
      const g = chico * (W < 700 ? 0.8 : 1);
      const en = (dx, u) => [x + dx * l * g, pie - alto * u];
      const [copaX, copaY] = en(20, 0.93);
      const [troncoX, troncoY] = en(4, 0.4);
      zonas.cerezos.push({ tipo: 'cerezo', x: copaX, y: copaY, rx: 122 * g, ry: alto * 0.25, radio: 170 * g },
        { tipo: 'cerezo', x: troncoX, y: troncoY, rx: 36 * g, ry: alto * 0.42, radio: 170 * g, mueve: [copaX, copaY] });
      tiras.push(tronco(cubica([en(0, 0), en(-18, 0.36), en(34, 0.56), en(18, 0.92)], 26), 36 * g, 9 * g, k * 3, 1));
      tiras.push(tronco(cubica([en(8, 0.4), en(34, 0.6), en(70, 0.62), en(120, 0.78)], 16), 15 * g, 3, k * 3 + 1, 1));
      tiras.push(tronco(cubica([en(14, 0.62), en(-6, 0.78), en(-22, 0.84), en(-58, 0.94)], 16), 13 * g, 3, k * 3 + 2, 1));
      tiras.push(tronco(cubica([en(19, 0.84), en(30, 0.96), en(50, 1.0), en(72, 1.06)], 10), 9 * g, 2.5, k * 3 + 3, 1));
      tiras.push(tronco(cubica([en(-4, 0.03), en(-18, -0.02), en(-30, -0.035), en(-48, -0.04)], 8), 16 * g, 2, k * 3 + 4, 1));
      tiras.push(tronco(cubica([en(4, 0.03), en(16, -0.015), en(30, -0.03), en(46, -0.035)], 8), 14 * g, 2, k * 3 + 5, 1));
      [[18, 0.98, 1.15], [-56, 0.95, 1], [72, 1.05, 0.95], [116, 0.8, 0.9], [26, 1.12, 1], [-28, 1.07, 0.9],
        [64, 0.88, 0.85], [-20, 0.82, 0.8], [132, 0.74, 0.6], [-74, 0.87, 0.6], [90, 0.69, 0.55]].forEach(([dx, u, tam], i) => {
        const lado = 112 * g * tam * azar.entre(0.9, 1.12);
        const [px, py] = en(dx + azar.entre(-8, 8), u);
        copas.push({ x: px, y: py, w: lado, h: lado, celda: (i + k) % 4, giro: azar.entre(-0.5, 0.5), fase: azar.entre(0, 6),
          flex: 3.5, bruma: 0.08, brillo: 1.02 });
      });
    });
    cambiarGeometria(troncosMedios, cintas(tiras));
    cambiarGeometria(copasMedias, geometriaLaminas(copas, 3));
  }

  /* El roble milenario: un tronco ancho y retorcido en el borde izquierdo, del que sale la rama. */
  function medirRoble(p) {
    const { W, H, s, chico, ySuelo, enRama } = p;
    const inicio = enRama([-20, 30]);
    const g = Math.max(0.78, Math.min(1.3, s * 1.2));
    const pieX = W < 700 ? 2 : Math.min(56, W * 0.035);
    const pie = ySuelo + H * 0.1;
    const centro = [[pieX, pie], [pieX + 30 * g, H * 0.62], [pieX - 26 * g, H * 0.33], [inicio[0] + 6 * g, inicio[1] - 4]];
    p.tronco = cubica(centro, 40);
    p.grosor = (u) => (86 + (44 - 86) * u + 30 * Math.max(0, 1 - u * 5)) * g;
    const y = (u) => pie - (pie - inicio[1]) * u;
    /* Se toca el tronco, caen hojas de la copa que no se ve y tiembla el arranque de la rama. */
    p.zonas.roble.push({ tipo: 'roble', x: pieX + 4 * g, y: (pie + inicio[1]) / 2, rx: 58 * g, ry: (pie - inicio[1]) / 2 + 24,
      radio: 190 * g, mueve: enRama([80, 60]) });
    const tiras = [
      { puntos: p.tronco, ancho: (u) => p.grosor(u) * (1 + Math.sin(u * 23) * 0.09 + Math.sin(u * 57) * 0.05), dato: [1, 0] },
      tronco(cubica([inicio, [inicio[0] - 4, H * 0.02], [pieX + 30 * g, -10], [pieX + 74 * g, -40]], 14), 40 * g, 16 * g, 2, 0),
      /* Cordones retorcidos sobre el tronco: la edad. */
      tronco(cubica([[pieX + 24 * g, pie], [pieX + 34 * g, y(0.3)], [pieX - 30 * g, y(0.55)], [pieX + 4 * g, y(0.8)]], 26), 22 * g, 0.5, 3, 0, 0.14),
      tronco(cubica([[pieX - 22 * g, pie], [pieX - 2 * g, y(0.22)], [pieX + 30 * g, y(0.4)], [pieX + 6 * g, y(0.6)]], 22), 18 * g, 0.5, 4, 0, 0.14),
      /* Raíces. */
      tronco(cubica([[pieX + 8 * g, y(0.1)], [pieX + 36 * g, y(0.01)], [pieX + 62 * g, pie + 6], [pieX + 112 * chico, pie - 2]], 16), 34 * g, 3, 5, 0, 0.1),
      tronco(cubica([[pieX - 6 * g, y(0.08)], [pieX - 30 * g, y(0.0)], [pieX - 50 * g, pie + 8], [pieX - 90 * g, pie + 12]], 12), 30 * g, 4, 6, 0, 0.1),
      tronco(cubica([[pieX + 14 * g, y(0.05)], [pieX + 20 * g, pie], [pieX + 30 * g, pie + 18], [pieX + 60 * g, pie + 30]], 12), 24 * g, 3, 7, 0, 0.1),
    ];
    cambiarGeometria(roble, cintas(tiras));
  }

  /* La rama en diagonal con sus macizos de flor y el cordel que cae de ella. */
  function medirRama(p) {
    const { H, s, enRama, zonas } = p;
    const grueso = Math.max(0.85, s) / s; // en pantallas estrechas la rama no se vuelve un hilo
    p.ramas = RAMAS.map(([puntos]) => cubica(puntos.map(enRama), 30));
    cambiarGeometria(rama, cintas(RAMAS.map(([, a, b], k) => tronco(p.ramas[k], a * s * grueso, b * s * grueso, k + 8, 0, 0.09))));

    const azar = azarCon(61);
    const lista = [];
    MACIZOS.forEach(([x, y, r], i) => {
      const [cx, cy] = enRama([x, y]);
      zonas.rama.push({ tipo: 'cerezo', x: cx, y: cy, rx: Math.max(22, r * s * 1.15), ry: Math.max(22, r * s * 1.15), radio: 130 });
      for (let j = 0; j < 3; j += 1) {
        const lado = r * s * azar.entre(2.1, 2.7) * (j ? 0.78 : 1.05);
        lista.push({ x: cx + (j ? azar.entre(-r, r) * s : 0), y: cy + (j ? azar.entre(-r, r) * 0.5 * s : 0),
          w: lado, h: lado, celda: (i + j * 2) % 4, giro: azar.entre(-0.6, 0.6), fase: azar.entre(0, 6), flex: 3 + r * 0.05 });
      }
    });

    const desde = p.ramas[0][21];
    const largo = H * 0.13;
    const puntos = cubica([desde, [desde[0] + 26, desde[1] + largo * 0.5], [desde[0] - 18, desde[1] + largo * 0.7],
      [desde[0] + 10, desde[1] + largo]], 24);
    const [fx, fy] = puntos[puntos.length - 1];
    lista.push({ x: fx, y: fy + 8 * s, w: 54 * s, h: 54 * s, celda: 1, giro: 0.4, fase: 2, flex: 5 });
    cambiarGeometria(flores, geometriaLaminas(lista, 3));
    cambiarGeometria(hilo, cintas([
      { puntos, ancho: () => 2, dato: [0, 3] },
      { puntos: cubica([[desde[0] - 7, desde[1] - 6], [desde[0] + 9, desde[1] + 10], [desde[0] + 10, desde[1] - 8], [desde[0] - 2, desde[1] + 6]], 10), ancho: () => 2.6, dato: [0, 3] },
    ]));
  }

  /* Matas de hierba; dos de ellas tapan el pie de los conejos. */
  function medirSuelo(p) {
    const { W, H, chico, ySuelo } = p;
    const azar = azarCon(67);
    p.conejos = W < 700 ? [[W * 0.21, 0.052], [W * 0.56, 0.075]] : [[W * 0.14, 0.05], [W * 0.73, 0.07]];
    const tiras = [];
    const brizna = (x, y, alto, inclina, ancho, color) => ({
      puntos: Array.from({ length: 6 }, (_, i) => {
        const u = i / 5;
        return [x + inclina * u * u, y - alto * u * (1 - 0.1 * u)];
      }),
      ancho: (u) => ancho * (1 - u * 0.94),
      dato: [color, azar.entre(0, 6)],
    });
    const mata = (cx, cy, briznas, alto, abre) => {
      for (let i = 0; i < briznas; i += 1) {
        tiras.push(brizna(cx + azar.entre(-abre, abre), cy + azar.entre(-3, 5), azar.entre(0.45, 1) * alto,
          azar.entre(-0.55, 0.55) * alto, azar.entre(2.4, 4.4) * chico, i % 3));
      }
    };
    for (let x = 10; x < W; x += azar.entre(24, 48)) {
      mata(x, ySuelo + azar.entre(10, H - ySuelo), 5, azar.entre(9, 18) * chico, 9);
    }
    for (let x = 0; x < W; x += azar.entre(16, 70)) mata(x, ySuelo + azar.entre(-1, 14), 4, azar.entre(6, 17) * chico, 7);
    p.conejos.forEach(([x, hondo]) => mata(x, ySuelo + H * hondo + 6, 30, 21 * chico, 34 * chico));
    mata(6, H - 8, 26, 62 * chico, 30);
    mata(W - 8, H - 4, 26, 56 * chico, 30);
    cambiarGeometria(pasto, cintas(tiras));
  }

  function medirPetalos({ W, H, chico, ySuelo }) {
    const azar = azarCon(79);
    const reparto = movil ? 1 / 3 : 1;
    cuantos.petalos = Math.round(84 * reparto);
    petalos.desde.value = -20;
    petalos.rango.value = H * 0.94;
    cambiarGeometria(petalos.objeto, geometriaPetalos(Array.from({ length: cuantos.petalos }, () => ({
      x: azar.entre(0, W), y: azar.entre(0, H), vel: azar.entre(16, 40), tam: azar.entre(4.5, 8.5) * chico,
      fase: azar.entre(0, 6.28), giro: azar.entre(-1.6, 1.6), ritmo: azar.entre(0.6, 2.2), tono: azar(),
    }))));
    cuantos.asentados = Math.round(240 * reparto);
    cambiarGeometria(asentados.objeto, geometriaPetalos(Array.from({ length: cuantos.asentados }, () => {
      const hondo = azar() ** 1.3;
      return { x: azar.entre(0, W), y: ySuelo + 8 + hondo * (H - ySuelo - 12), tam: (2.6 + hondo * 4.6) * chico,
        fase: azar.entre(0, 6.28), tono: azar() };
    })));
    ajustarCuantos();
  }

  /* La ardilla sube por el roble y corre por la rama: un solo camino medido en píxeles. */
  function medirArdilla(p) {
    const arriba = p.tronco.slice(14);
    const camino = arriba.concat(p.ramas[0].slice(1, 27));
    const grosorRama = (i) => 44 * Math.max(0.85, p.s) * (1 - (i / 30) * 0.8);
    const lados = camino.map((_, i) => (i < arriba.length ? p.grosor((i + 14) / 40) / 2 : grosorRama(i - arriba.length) / 2));
    const largos = [0];
    for (let i = 1; i < camino.length; i += 1) {
      largos.push(largos[i - 1] + Math.hypot(camino[i][0] - camino[i - 1][0], camino[i][1] - camino[i - 1][1]));
    }
    p.ardilla = { camino, lados, largos, total: largos[largos.length - 1], cambio: largos[arriba.length - 1] };
  }

  /* ── Movimiento ── */
  function ponerArdilla(segundos) {
    const { camino, lados, largos, total, cambio } = P.ardilla;
    /* Ida y vuelta entre dos descansos, con una carrera corta entre ellos. */
    const paradas = [cambio * 0.42, cambio + (total - cambio) * 0.56];
    const ciclo = 9;
    const vuelta = Math.floor(segundos / ciclo);
    const parte = segundos - vuelta * ciclo;
    const sube = vuelta % 2 === 0;
    const corre = suave(5.4, 7.8, parte);
    const d = sube ? paradas[0] + (paradas[1] - paradas[0]) * corre : paradas[1] + (paradas[0] - paradas[1]) * corre;
    let i = 1;
    while (i < largos.length - 1 && largos[i] < d) i += 1;
    const u = (d - largos[i - 1]) / Math.max(1e-3, largos[i] - largos[i - 1]);
    const [x0, y0] = camino[i - 1];
    const [x1, y1] = camino[i];
    let angulo = Math.atan2(y1 - y0, x1 - x0);
    const enMarcha = corre > 0 && corre < 1;
    /* Parada mira hacia donde irá después. */
    const sentido = enMarcha ? (sube ? 1 : -1) : ((sube ? corre < 0.5 : corre >= 0.5) ? 1 : -1);
    /* La normal que mira hacia arriba (en el tronco, hacia la derecha). */
    let nx = Math.sin(angulo);
    let ny = -Math.cos(angulo);
    if (nx * 0.8 - ny < 0) { nx = -nx; ny = -ny; }
    const medio = lados[i] * 0.7;
    let espejo = 1;
    if (sentido < 0) angulo += Math.PI;
    /* El lomo siempre hacia fuera de la rama: si quedaría panza arriba, se refleja. */
    if (Math.sin(angulo) * nx - Math.cos(angulo) * ny < 0) {
      espejo = -1;
      angulo += Math.PI;
    }
    const susto = segundos - caida.desde;
    const brinco = (enMarcha ? Math.abs(Math.sin(parte * 16)) * 4 : 0) + (susto >= 0 && susto < 0.35 ? Math.sin((Math.PI * susto) / 0.35) * 9 : 0);
    const x = x0 + (x1 - x0) * u + nx * (medio + brinco);
    const y = y0 + (y1 - y0) * u + ny * (medio + brinco);
    const lado = 66 * P.chico;
    sitio.ardilla = { x, y: y - lado * 0.35, radio: Math.max(28, lado * 0.6) };
    cuerpoArdilla.poner({ x, y, w: lado, h: lado, giro: angulo, espejo, apoyoX: 0.52, apoyoY: 0.82, celda: 0 });
    const cola = Math.sin(segundos * (enMarcha ? 14 : 2.3)) * (enMarcha ? 0.16 : 0.09);
    const atrasX = -0.2 * lado * espejo;
    const atrasY = -0.12 * lado;
    colaArdilla.poner({
      x: x + Math.cos(angulo) * atrasX - Math.sin(angulo) * atrasY,
      y: y + Math.sin(angulo) * atrasX + Math.cos(angulo) * atrasY,
      w: lado * 0.95, h: lado * 0.95, giro: angulo + cola * espejo, espejo, apoyoX: 0.78, apoyoY: 0.84, celda: 1,
    });
  }

  function ponerBichos(segundos) {
    const { H, chico, ySuelo, ramas } = P;
    conejos.forEach((conejo, i) => {
      /* Asoma, mira un rato, se esconde. Cada uno a su ritmo. */
      const t = (segundos + i * 6.4 + 3) % (11 + i * 2);
      let fuera = suave(0.4, 1.3, t) * (1 - suave(6.6, 7.3, t));
      /* Tocado: da un salto, se mete tras la hierba y tarda un rato en volver a asomar. */
      const e = segundos - salto[i];
      let brinca = 0;
      if (e >= 0 && e < ESCONDIDO) {
        brinca = Math.sin(Math.PI * acotar(e / 0.55));
        fuera = e < 0.55 ? 1 : (1 - suave(0.55, 0.85, e)) + suave(ESCONDIDO - 0.7, ESCONDIDO, e) * fuera;
      }
      const [x, hondo] = P.conejos[i];
      const pie = ySuelo + H * hondo;
      const alto = 92 * chico;
      const brinco = fuera > 0.98 ? Math.max(0, Math.sin(segundos * 2.6 + i)) ** 8 * 3 : 0;
      const y = pie + (1 - fuera) * alto * 0.8 - brinco - brinca * alto * 0.5;
      sitio.conejos[i] = { x, y: pie, ancho: alto * (160 / 232), alto, fuera };
      conejo.poner({
        x, y, w: alto * (160 / 232) * (1 - brinca * 0.08), h: alto * (1 + brinca * 0.1),
        giro: Math.sin(segundos * 0.9 + i * 2) * 0.05 + brinca * (i ? -0.14 : 0.14), apoyoY: 0.9, corte: pie,
      });
    });
    /* Los pajaritos, posados en la rama: un saltito y media vuelta de vez en cuando. */
    [[ramas[0], 17, 1], [ramas[3], 20, -1]].forEach(([camino, k, mira], i) => {
      const [x, y] = camino[k];
      const t = segundos + i * 3.7;
      const salto = Math.max(0, Math.sin(t * 1.3)) ** 24 * 9;
      const vuelto = Math.floor((t + 2) / 7) % 2 ? -1 : 1;
      const lado = 34 * chico;
      const grosor = i === 0 ? 14 * Math.max(0.85, P.s) : 4;
      const posado = y - grosor * 0.6;
      /* Tocado: canta, da una vuelta por el aire batiendo las alas y vuelve a su rama. */
      const e = segundos - vuelo[i];
      const u = acotar((e - 0.25) / (DURA_VUELO - 0.25));
      if (e >= 0 && u > 0 && u < 1) {
        const lejos = Math.sin(Math.PI * u);
        const haciaDentro = x < P.W / 2 ? 1 : -1;
        const dx = haciaDentro * lejos * Math.min(150 * chico, P.W * 0.34);
        const dy = -(lejos ** 0.7) * 120 * chico + Math.sin(u * 17) * 6 * chico;
        sitio.pajaros[i] = null;
        pajaros[i].poner({
          x: x + dx, y: posado + dy, w: lado, h: lado, giro: Math.sin(u * 9) * 0.14,
          espejo: u < 0.5 ? haciaDentro : -haciaDentro, apoyoX: 0.54, apoyoY: 0.82,
          celda: i + (Math.floor(e * 11) % 2 ? 2 : 0),
        });
        return;
      }
      sitio.pajaros[i] = { x, y: posado - lado * 0.35, radio: Math.max(24, lado * 0.8) };
      pajaros[i].poner({
        x, y: posado - salto, w: lado, h: lado, giro: Math.sin(t * 2.1) * 0.04,
        espejo: mira * vuelto, apoyoX: 0.54, apoyoY: 0.82, celda: i,
      });
    });
    ponerNotas(segundos);
    ponerArdilla(segundos);
    ponerBellota(segundos);
  }

  /* Las notas del canto suben desde la rama, también con la música apagada: el canto se ve. */
  function ponerNotas(segundos) {
    const i = vuelo[0] > vuelo[1] ? 0 : 1;
    const [camino, k] = i === 0 ? [P.ramas[0], 17] : [P.ramas[3], 20];
    notas.forEach((nota, n) => {
      const u = (segundos - vuelo[i] - n * 0.18) / 1.1;
      const visible = u > 0 && u < 1;
      nota.objeto.visible = visible;
      if (!visible) return;
      const lado = (17 - n * 2) * P.chico;
      nota.poner({
        x: camino[k][0] + (n - 1) * 16 * P.chico + Math.sin(u * 5 + n) * 6, y: camino[k][1] - (22 + u * 62) * P.chico,
        w: lado, h: lado, giro: Math.sin(u * 4 + n * 2) * 0.25, alfa: Math.min(1, (1 - u) * 2.5),
      });
    });
  }

  function ponerBellota(segundos) {
    const e = segundos - caida.desde;
    const visible = e >= 0 && e < 3;
    bellota.objeto.visible = visible;
    if (!visible) return;
    const lado = 20 * P.chico;
    const suelo = P.ySuelo + P.H * 0.045;
    const G = 900; // píxeles por segundo al cuadrado
    const llega = Math.sqrt((2 * Math.max(1, suelo - caida.y)) / G);
    /* Cae, da dos botes cada vez más bajos y se queda un momento en la hierba. */
    let y = caida.y + 0.5 * G * e * e;
    if (e > llega) {
      const bote = e - llega;
      y = suelo - (bote < 0.3 ? Math.sin((Math.PI * bote) / 0.3) * 16 : (bote < 0.48 ? Math.sin((Math.PI * (bote - 0.3)) / 0.18) * 6 : 0));
    }
    bellota.poner({
      x: caida.x + Math.min(e, llega + 0.48) * 14, y, w: lado, h: lado * (56 / 48),
      giro: Math.min(e, llega + 0.48) * 5, alfa: Math.min(1, (3 - e) * 2),
    });
  }

  function ajustarCuantos() {
    petalos.objeto.geometry.instanceCount = Math.ceil(cuantos.petalos * nivelParticulas);
    const visibles = 0.45 + 0.55 * acotar(Math.max(progreso, reloj / 40));
    asentados.objeto.geometry.instanceCount = Math.ceil(cuantos.asentados * nivelParticulas * visibles);
    uAlfombra.value = visibles;
  }

  function animar(t, segundos) {
    progreso = suave(0.2, 0.36, t);
    base.hora(t);
    rojos.mirar();
    ajustarCuantos();
    ponerBichos(segundos);
  }

  /* ── Toques ── */
  /* Conejos, pajaritos y ardilla. Las coordenadas son del lienzo. */
  function despertar(x, y) {
    if (!P || sinMovimiento()) return false;
    const cerca = (s) => s && Math.hypot(x - s.x, y - s.y) < s.radio;
    const conejo = sitio.conejos.findIndex((c) => c && c.fuera > 0.6 &&
      Math.abs(x - c.x) < c.ancho / 2 + 10 && y > c.y - c.alto - 6 && y < c.y + 10);
    const pajaro = sitio.pajaros.findIndex(cerca);
    /* Un animalito ocupado también se queda el toque: nunca sacude el árbol de detrás. */
    if (conejo >= 0) {
      if (reloj - salto[conejo] >= ESCONDIDO) salto[conejo] = reloj;
    } else if (pajaro >= 0) {
      vuelo[pajaro] = reloj;
      trinar(); // solo suena con la música encendida
    } else if (cerca(sitio.ardilla)) {
      if (reloj - caida.desde >= 3) Object.assign(caida, { desde: reloj, x: sitio.ardilla.x, y: sitio.ardilla.y + 6 });
    } else return false;
    return true;
  }

  function encender(evento) {
    if (evento.target.closest('button, a, iframe')) return;
    const tocado = evento.target.closest('.farol, .puesto, .capullos svg');
    if (!tocado || !seccion.contains(tocado)) return;
    if (!tocado.classList.contains('puesto')) {
      tocado.classList.add('farol--encendido');
      encendidos.add(tocado);
    }
    if (sinMovimiento()) return;
    const papel = tocado.querySelector('.farol__dibujo, .puesto__numero') || tocado;
    const r = papel.getBoundingClientRect();
    const origen = ancla.getBoundingClientRect();
    sueltos.soltar(r.left - origen.left + r.width / 2, r.top - origen.top + r.height * 0.55, 8 + Math.floor(Math.random() * 5));
    toques += 1;
  }
  seccion.addEventListener('click', encender);
  const dejarDeOir = escucharToques(seccion, ancla, {
    toque: (x, y) => { if (!despertar(x, y)) arboles.tocar(x, y); },
    pasar: (x, y) => ancla.contains(seccion.querySelector('.lienzo3d')) && arboles.pasar(x, y),
  });

  return {
    medir,
    actualizar(t, dt, viento) {
      reloj += dt;
      base.avanzar(dt, viento);
      animar(t, reloj);
    },
    /* Instante fijo: conejos asomados, ardilla sentada en el roble y ningún pétalo suelto en vuelo. */
    quieto(t) {
      reloj = 3;
      salto.fill(-100);
      vuelo.fill(-100);
      caida.desde = -100;
      comunes.uTiempo.value = 4;
      comunes.uViento.value = 0.5;
      comunes.uDeriva.value = 2;
      sueltos.borrar();
      arboles.borrar();
      animar(t, 3);
    },
    /* Los farolitos los toca el visitante en el contenido, que está por delante del lienzo. */
    tocar: () => false,
    calidad(nivel) {
      nivelParticulas = nivel.particulas;
      luz.visible = nivel.reflejo;
      rojos.calidad(nivel);
      ajustarCuantos();
    },
    info: () => ({
      clima: 'cerezos', petalos: petalos.objeto.geometry.instanceCount, toques, rojos: rojos.cuantos(),
      /* Para las pruebas: qué hace cada animalito y dónde se le puede tocar. */
      conejos: sitio.conejos.map((c) => ({ x: c.x, y: c.y - c.alto * 0.5, fuera: Number(c.fuera.toFixed(2)) })),
      pajaros: sitio.pajaros.map((p, i) => ({ sitio: p && { x: p.x, y: p.y }, volando: !p && reloj - vuelo[i] < DURA_VUELO })),
      ardilla: sitio.ardilla && { x: sitio.ardilla.x, y: sitio.ardilla.y },
      bellota: bellota.objeto.visible,
      ...arboles.info(),
    }),
    destruir() {
      seccion.removeEventListener('click', encender);
      dejarDeOir();
      encendidos.forEach((nodo) => nodo.classList.remove('farol--encendido'));
      encendidos.clear();
      base.destruir();
    },
  };
}
