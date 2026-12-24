/*
  Clima D, las colinas de jacarandá al atardecer: cielo durazno con nubes en láminas, un sol bajo
  que alumbra de costado, cuatro lomas separadas por la bruma, baobabs en silueta en el horizonte,
  jacarandás lilas, un único flamboyán rojo y cervatillos que pastan y levantan la cabeza al
  tocarlos. En directo, el sol crece y baja, el cielo brilla y el flamboyán suelta sus pétalos.

  El color del cielo lo pone la página: el lienzo es transparente.

  Contrato de un clima: medir(), actualizar(t, dt, viento), calidad(nivel), tocar(x, y),
  quieto(t), info() y destruir().
*/
import { escucharToques } from '../toques.js';
import { quieto as sinMovimiento } from '../estado.js';
import {
  THREE, GLSL_PANTALLA, cintas, cubica, cuadros, cambiarGeometria, azarCon, suave,
} from './comun.js';
import {
  acotar, crearBase, crearLaminas, geometriaLaminas, crearFigura, crearPetalos, geometriaPetalos,
  perfilPor, geometriaLoma, crearLoma, crearTroncos, crearPasto, crearRojos, degradado, radial, ovalo, crearArboles, enOvalos,
} from './clima-comun.js';

/* Dónde monta el integrador este clima. */
export const MONTAJE = { seccion: '#directo', ancla: '.escena', imagenes: {} };

/* ═════ Dibujos ═════ */

/* Hoja finísima compuesta: el follaje de encaje de la jacaranda y del flamboyán. */
function fronda(g, x, y, giro, largo, color) {
  g.save();
  g.translate(x, y);
  g.rotate(giro);
  g.strokeStyle = color;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(largo * 0.5, -largo * 0.12, largo, largo * 0.06);
  g.stroke();
  for (let u = 0.12; u < 1; u += 0.085) {
    const px = largo * u;
    const py = -largo * 0.12 * 2 * u * (1 - u) + largo * 0.06 * u * u;
    const l = largo * 0.16 * (1 - u * 0.55);
    ovalo(g, px, py - l * 0.55, 1.9, l * 0.62, color, 0.55);
    ovalo(g, px, py + l * 0.55, 1.9, l * 0.62, color, -0.55);
  }
  g.restore();
}

/* Campanilla de jacaranda: tubo que se abre en una boca clara. */
function campanilla(g, x, y, r, giro, cuerpo, boca) {
  g.save();
  g.translate(x, y);
  g.rotate(giro);
  g.fillStyle = cuerpo;
  g.beginPath();
  g.moveTo(0, -r);
  g.bezierCurveTo(r * 0.42, -r * 0.7, r * 0.55, r * 0.1, r * 0.78, r * 0.55);
  g.quadraticCurveTo(0, r * 1.05, -r * 0.78, r * 0.55);
  g.bezierCurveTo(-r * 0.55, r * 0.1, -r * 0.42, -r * 0.7, 0, -r);
  g.fill();
  ovalo(g, -r * 0.42, r * 0.62, r * 0.36, r * 0.3, boca);
  ovalo(g, r * 0.4, r * 0.64, r * 0.36, r * 0.3, boca);
  ovalo(g, 0, r * 0.74, r * 0.34, r * 0.32, boca);
  g.restore();
}

/* Flor de flamboyán: cinco pétalos en cuchara, uno de ellos más claro. */
function llama(g, x, y, r, giro, color, claro) {
  g.save();
  g.translate(x, y);
  g.rotate(giro * 0.4);
  g.scale(1, 0.72);
  g.rotate(giro);
  for (let k = 0; k < 5; k += 1) {
    g.rotate((Math.PI * 2) / 5);
    g.fillStyle = k === 0 ? claro : color;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-r * 0.18, -r * 0.4, -r * 0.62, -r * 0.62, -r * 0.3, -r * 0.98);
    g.quadraticCurveTo(0, -r * 1.14, r * 0.3, -r * 0.98);
    g.bezierCurveTo(r * 0.62, -r * 0.62, r * 0.18, -r * 0.4, 0, 0);
    g.fill();
  }
  ovalo(g, 0, 0, r * 0.14, r * 0.14, '#E8C77E');
  g.restore();
}

/*
  Macizo de flores de contorno irregular. La luz llega de arriba a la derecha: el tono de cada
  flor sale de su sitio dentro del macizo, y se pintan de la sombra a la luz.
*/
function macizo(g, cx, cy, rx, ry, semilla, { frondas, tonoFronda, cuantas, pintar, asoma = 0.8 }) {
  const azar = azarCon(semilla);
  for (let i = 0; i < frondas; i += 1) {
    const a = azar() * Math.PI * 2;
    const d = azar.entre(0.35, asoma);
    fronda(g, cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, a + azar.entre(-0.4, 0.4), azar.entre(rx * 0.3, rx * 0.5), tonoFronda);
  }
  const nudos = Array.from({ length: 9 }, (_, i) => (i === 0 ? [0, 0, 0.66] : [
    Math.cos(i * 0.82 + azar()) * azar.entre(0.45, 0.66), Math.sin(i * 0.82 + azar()) * azar.entre(0.4, 0.6), azar.entre(0.26, 0.44),
  ]));
  Array.from({ length: cuantas }, () => {
    const [nx, ny, nr] = nudos[Math.floor(azar() * nudos.length)];
    const a = azar() * Math.PI * 2;
    const d = Math.sqrt(azar()) * nr;
    const u = nx + Math.cos(a) * d;
    const v = ny + Math.sin(a) * d;
    /* La sombra se reparte por dentro de cada nudo: se lee el volumen de cada racimo. */
    const luz = acotar(0.5 + u * 0.3 - v * 0.55 - (Math.sin(a) * d) * 0.9 + azar.entre(-0.18, 0.18));
    return { x: cx + u * rx, y: cy + v * ry, luz };
  }).sort((a, b) => a.luz - b.luz).forEach((f) => pintar(g, f, azar));
}

const LILAS = [['#54407F', '#6E57A2'], ['#7A5FAE', '#9880C8'], ['#9C84CC', '#C3AEE6'], ['#C4AEE4', '#F1E2F8']];
function pintarJacaranda(g, cx, cy, rx, ry, semilla, cuantas = 300, tam = [6.5, 11]) {
  macizo(g, cx, cy, rx, ry, semilla, {
    frondas: 20,
    tonoFronda: '#5A4670',
    cuantas,
    pintar: (c, f, azar) => {
      const [cuerpo, boca] = LILAS[Math.min(3, Math.floor(f.luz * 4))];
      campanilla(c, f.x, f.y, azar.entre(...tam), azar.entre(-0.9, 0.9), cuerpo, boca);
    },
  });
}

/* Los rojos son solo del flamboyán. */
const ROJOS = [['#6E1220', '#8E1B26'], ['#93182A', '#B3202C'], ['#B3202C', '#D2424A'], ['#D2424A', '#F58A68']];
function pintarFlamboyan(g, cx, cy, rx, ry, semilla) {
  macizo(g, cx, cy, rx, ry, semilla, {
    frondas: 9,
    tonoFronda: '#6E6A4E', // verde apagado por el atardecer: hojas, no espinas
    cuantas: 290,
    asoma: 0.62,
    pintar: (c, f, azar) => {
      const [color, claro] = ROJOS[Math.min(3, Math.floor(f.luz * 4))];
      llama(c, f.x, f.y, azar.entre(7, 11.5), azar.entre(0, 6.28), color, claro);
    },
  });
}

function atlasJacaranda(g) {
  [[128, 128, 11], [384, 128, 29], [128, 384, 47], [384, 384, 61]].forEach(([x, y, s]) => {
    pintarJacaranda(g, x, y, 112, 92, s);
  });
}

function atlasFlamboyan(g) {
  [[128, 128, 7], [384, 128, 19], [128, 384, 33], [384, 384, 51]].forEach(([x, y, s]) => {
    pintarFlamboyan(g, x, y, 112, 66, s);
  });
}

/* Tronco pintado: contorno relleno desde una línea central con su ancho. */
function miembro(g, puntos, grueso, fino) {
  const izq = [];
  const der = [];
  puntos.forEach(([x, y], i) => {
    const a = puntos[Math.max(0, i - 1)];
    const b = puntos[Math.min(puntos.length - 1, i + 1)];
    const largo = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const medio = (grueso + (fino - grueso) * (i / (puntos.length - 1))) / 2;
    const nx = -(b[1] - a[1]) / largo;
    const ny = (b[0] - a[0]) / largo;
    izq.push([x + nx * medio, y + ny * medio]);
    der.push([x - nx * medio, y - ny * medio]);
  });
  g.beginPath();
  izq.concat(der.reverse()).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}

/* Dos jacarandás enteras para la media distancia (512 x 256). */
function pintarLejanas(g) {
  [0, 1].forEach((k) => {
    const ox = k * 256;
    g.fillStyle = degradado(g, ox + 100, 0, ox + 160, 0, [[0, '#553460'], [1, '#8C5A78']]);
    miembro(g, cubica([[ox + 128, 254], [ox + 118 + k * 22, 204], [ox + 140 - k * 20, 170], [ox + 122, 120]], 12), 22, 9);
    miembro(g, cubica([[ox + 128, 186], [ox + 148, 166], [ox + 168, 150], [ox + 190, 128]], 8), 11, 4);
    miembro(g, cubica([[ox + 126, 176], [ox + 100, 160], [ox + 82, 146], [ox + 66, 118]], 8), 11, 4);
    const macizos = k ? [[74, 112, 58], [132, 78, 70], [188, 112, 56], [110, 130, 46], [160, 66, 44]]
      : [[66, 104, 56], [122, 66, 62], [182, 94, 64], [118, 112, 54], [204, 134, 42]];
    macizos.forEach(([x, y, r], i) => pintarJacaranda(g, ox + x, y, r, r * 0.68, 71 + k * 11 + i, Math.round(r * 2.4), [4.5, 7.5]));
  });
}

/* Dos baobabs en silueta, con la luz del sol perfilándolos por la derecha (512 x 256). */
function pintarBaobabs(g) {
  const azar = azarCon(23);
  [0, 1].forEach((k) => {
    g.save();
    g.translate(k * 256, 0);
    const piel = degradado(g, 84, 0, 176, 0, [[0, '#6A3F6C'], [0.62, '#7E4E76'], [1, '#C57E86']]);
    g.fillStyle = piel;
    g.beginPath();
    g.moveTo(80, 254);
    g.bezierCurveTo(108, 236, 82, 190, 96 + k * 8, 140);
    g.bezierCurveTo(102, 116, 112, 110, 108, 92);
    g.lineTo(150 - k * 8, 92);
    g.bezierCurveTo(148, 112, 158, 118, 162 - k * 6, 142);
    g.bezierCurveTo(176, 190, 150, 236, 180, 254);
    g.closePath();
    g.fill();
    const ramas = k
      ? [[112, 100, 38, 62], [122, 94, 88, 26], [134, 94, 160, 22], [146, 100, 222, 58], [128, 92, 120, 34]]
      : [[110, 100, 28, 72], [116, 96, 66, 34], [130, 94, 126, 20], [144, 96, 196, 34], [148, 102, 232, 80]];
    ramas.forEach(([x0, y0, x1, y1]) => {
      g.fillStyle = piel;
      const medio = [(x0 + x1) / 2, (y0 + y1) / 2 - 4];
      miembro(g, cubica([[x0, y0], [medio[0], y0 - 14], [medio[0], medio[1] - 8], [x1, y1]], 10), 19, 6);
      [[-16, -10], [15, -12], [2, -22]].forEach(([dx, dy]) => {
        miembro(g, [[x1, y1], [x1 + dx * 0.6, y1 + dy * 0.4], [x1 + dx, y1 + dy]], 6, 2);
        for (let i = 0; i < 16; i += 1) {
          ovalo(g, x1 + dx + azar.entre(-14, 14), y1 + dy + azar.entre(-7, 6), azar.entre(5, 9), azar.entre(3, 5),
            i % 3 ? '#7E5078' : '#A86A82');
        }
      });
    });
    g.restore();
  });
}

const PIEL = ['#F0BA8C', '#C77E58', '#86485C'];
const BORDE = '#5E3048';

/* Pata con casco, a partir de su línea central. */
function pata(g, puntos, color) {
  g.fillStyle = color;
  miembro(g, cubica(puntos, 14), 17, 6.5);
  const [x, y] = puntos[3];
  g.fillStyle = '#3A2147';
  g.beginPath();
  g.moveTo(x - 4, y - 5);
  g.lineTo(x + 4, y - 5);
  g.lineTo(x + 7, y + 3);
  g.lineTo(x - 5, y + 3);
  g.closePath();
  g.fill();
}

/* Cuerpo del cervatillo, mirando a la derecha, con los cascos en y = 190 (240 x 200). */
function pintarCuerpo(g) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  pata(g, [[172, 104], [180, 132], [178, 160], [181, 187]], '#8A4E64');
  pata(g, [[84, 100], [96, 138], [72, 148], [86, 187]], '#8A4E64');
  pata(g, [[68, 100], [86, 140], [46, 146], [66, 188]], '#B06A58');
  pata(g, [[156, 104], [168, 134], [158, 158], [162, 188]], '#B06A58');
  const cuerpo = () => {
    g.beginPath();
    g.moveTo(170, 68);
    g.bezierCurveTo(140, 80, 104, 76, 76, 68);
    g.bezierCurveTo(40, 58, 30, 102, 56, 118);
    g.bezierCurveTo(78, 134, 130, 132, 158, 124);
    g.bezierCurveTo(190, 116, 194, 76, 170, 68);
    g.closePath();
  };
  cuerpo();
  g.fillStyle = degradado(g, 120, 62, 96, 132, [[0, PIEL[0]], [0.5, PIEL[1]], [1, PIEL[2]]]);
  g.fill();
  g.strokeStyle = BORDE;
  g.lineWidth = 2;
  g.stroke();
  g.save();
  cuerpo();
  g.clip();
  ovalo(g, 118, 128, 52, 13, 'rgba(255, 233, 208, 0.75)');
  ovalo(g, 46, 92, 13, 22, '#FFF1E0', 0.2);
  g.strokeStyle = 'rgba(255, 212, 166, 0.95)';
  g.lineWidth = 7;
  cuerpo();
  g.stroke();
  g.restore();
  [[78, 82], [92, 86], [106, 84], [122, 88], [136, 84], [86, 98], [102, 100], [70, 94], [116, 99], [150, 88]].forEach(([x, y], i) => {
    ovalo(g, x, y, 3.4 - (i % 3) * 0.6, 2.6, 'rgba(255, 244, 228, 0.92)');
  });
  g.fillStyle = '#FFF4E6';
  g.strokeStyle = BORDE;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(52, 76);
  g.quadraticCurveTo(28, 68, 30, 50);
  g.quadraticCurveTo(48, 56, 60, 70);
  g.fill();
  g.stroke();
}

/* Cuello y cabeza, con el apoyo del giro en (40, 140) (180 x 180). */
function pintarCabeza(g) {
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.strokeStyle = BORDE;
  g.lineWidth = 2;
  const oreja = (x, y, giro, fuera, dentro) => {
    g.save();
    g.translate(x, y);
    g.rotate(giro);
    g.fillStyle = fuera;
    g.beginPath();
    g.moveTo(-9, 2);
    g.bezierCurveTo(-18, -20, -8, -36, 2, -42);
    g.bezierCurveTo(14, -30, 14, -14, 9, 2);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = dentro;
    g.beginPath();
    g.moveTo(-3, -2);
    g.bezierCurveTo(-9, -18, -4, -28, 2, -33);
    g.bezierCurveTo(8, -24, 8, -12, 4, -2);
    g.fill();
    g.restore();
  };
  /* Cuello corto de cría: todo se dibuja un poco más cerca del apoyo. */
  g.translate(40, 140);
  g.scale(0.86, 0.86);
  g.translate(-40, -140);
  oreja(108, 40, 0.42, '#A8624E', '#C9788E');
  /* cuello: se funde con el pecho, así que la base no lleva borde */
  const atras = [[26, 124], [44, 108], [64, 80], [86, 50]];
  const delante = [[116, 76], [94, 96], [84, 134], [60, 154]];
  g.fillStyle = degradado(g, 50, 80, 100, 130, [[0, PIEL[0]], [0.55, PIEL[1]], [1, PIEL[1]]]);
  g.beginPath();
  g.moveTo(...atras[0]);
  g.bezierCurveTo(...atras[1], ...atras[2], ...atras[3]);
  g.lineTo(...delante[0]);
  g.bezierCurveTo(...delante[1], ...delante[2], ...delante[3]);
  g.quadraticCurveTo(20, 164, 26, 124);
  g.fill();
  g.beginPath();
  g.moveTo(...atras[0]);
  g.bezierCurveTo(...atras[1], ...atras[2], ...atras[3]);
  g.moveTo(...delante[0]);
  g.bezierCurveTo(...delante[1], ...delante[2], ...delante[3]);
  g.stroke();
  /* El arranque del cuello se deshace: sin costura sobre el pecho. */
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = radial(g, 34, 148, 6, 44, [[0, 'rgba(0, 0, 0, 1)'], [0.55, 'rgba(0, 0, 0, 0.85)'], [1, 'rgba(0, 0, 0, 0)']]);
  g.fillRect(-20, 90, 110, 110);
  g.restore();
  g.fillStyle = 'rgba(255, 233, 208, 0.7)';
  g.beginPath();
  g.moveTo(112, 78);
  g.bezierCurveTo(92, 96, 84, 126, 66, 146);
  g.bezierCurveTo(74, 118, 88, 94, 104, 74);
  g.fill();
  /* cabeza y hocico en una sola forma */
  g.fillStyle = radial(g, 112, 40, 6, 62, [[0, PIEL[0]], [0.55, PIEL[1]], [1, '#955368']]);
  g.beginPath();
  g.moveTo(80, 56);
  g.bezierCurveTo(78, 26, 122, 22, 134, 44);
  g.bezierCurveTo(142, 56, 158, 60, 160, 70);
  g.bezierCurveTo(160, 82, 144, 86, 128, 82);
  g.bezierCurveTo(108, 92, 82, 82, 80, 56);
  g.fill();
  g.stroke();
  ovalo(g, 145, 75, 14, 9, '#FFEAD2', 0.2);
  ovalo(g, 156, 68, 5.5, 4.6, '#3A2147', 0.4);
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(153, 77);
  g.quadraticCurveTo(146, 82, 138, 79);
  g.stroke();
  ovalo(g, 115, 52, 7.5, 9, '#3A2147', -0.15);
  ovalo(g, 112.5, 48.5, 2.8, 3.2, '#FBF7F4');
  ovalo(g, 117.5, 56, 1.3, 1.5, '#FBF7F4');
  g.strokeStyle = '#3A2147';
  g.lineWidth = 1.8;
  g.beginPath();
  g.moveTo(108, 45);
  g.quadraticCurveTo(115, 39, 124, 45);
  g.moveTo(123, 44.5);
  g.lineTo(128, 41);
  g.stroke();
  ovalo(g, 116, 68, 8, 5, 'rgba(244, 166, 192, 0.55)');
  g.strokeStyle = BORDE;
  g.lineWidth = 2;
  oreja(90, 38, -0.5, '#C77E58', '#F4A6C0');
}

/* ═════ Shaders propios ═════ */

const VERTICE_PLANO = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aUv;
varying vec2 vPx;
void main() { vPx = position.xy; gl_Position = aPantalla(position.xy); }
`;

/* El sol: corazón claro y un halo cálido. En directo crece, abre rayos y enciende el cielo. */
const FRAGMENTO_SOL = /* glsl */`
uniform vec2 uTam, uSol;
uniform float uRadio, uVivo, uTiempo;
uniform sampler2D uRuido;
varying vec2 vPx;
void main() {
  vec2 q = vPx - uSol;
  float d = length(q) / uRadio;
  float corazon = 1.0 - smoothstep(0.9, 1.04, d);
  float halo = exp(-d * d * 0.22) * 0.62 + exp(-d * 0.5) * (0.42 + 0.22 * uVivo);
  float angulo = atan(q.y, q.x);
  float rayos = smoothstep(0.46, 0.74, texture(uRuido, vec2(angulo * 0.79577 + uTiempo * 0.008, uTiempo * 0.003)).r);
  halo += rayos * exp(-d * 0.17) * uVivo * 0.62;
  /* Resplandor ancho sobre el horizonte, hacia el lado del sol. */
  float horizonte = exp(-pow(q.x / (uTam.x * (0.55 + 0.4 * uVivo)), 2.0) - pow(q.y / (uTam.y * (0.13 + 0.09 * uVivo)), 2.0));
  float a = clamp(halo + horizonte * (0.45 + 0.45 * uVivo), 0.0, 0.96);
  vec3 c = mix(vec3(1.0, 0.66, 0.56), vec3(1.0, 0.86, 0.62), exp(-d * 0.42));
  c = mix(c, vec3(1.0, 0.97, 0.86), corazon);
  gl_FragColor = vec4(c, max(corazon, a));
}
`;

/* Nubes en láminas: alargadas, lilas por arriba y encendidas por la panza. */
const FRAGMENTO_NUBES = /* glsl */`
uniform vec2 uTam, uSol;
uniform float uDeriva, uVivo;
uniform sampler2D uRuido;
varying vec2 vPx;
float nube(vec2 p, float alto, float grosor, float semilla) {
  float y = (p.y - uTam.y * alto) / (uTam.y * grosor);
  float banda = exp(-y * y * (y > 0.0 ? 5.0 : 1.6));
  if (banda < 0.03) return 0.0;
  float largo = 300.0 + 90.0 * semilla;
  float n = texture(uRuido, vec2(p.x / (largo * 2.1) - uDeriva * 0.0022 * (1.0 + semilla) + semilla, p.y / 108.0 + semilla * 0.37)).r;
  float fino = texture(uRuido, vec2(p.x / (largo * 0.8) - uDeriva * 0.004 + semilla * 3.0, p.y / 44.0)).g;
  return smoothstep(0.50, 0.68, n * 0.68 + fino * 0.32 + (banda - 0.6) * 0.3) * banda;
}
void main() {
  float a = 0.0;
  float panza = 0.0;
  for (int i = 0; i < 3; i++) {
    float alto = i == 0 ? 0.13 : (i == 1 ? 0.27 : 0.42);
    float grosor = i == 0 ? 0.075 : (i == 1 ? 0.062 : 0.048);
    float aqui = nube(vPx, alto, grosor, float(i) * 0.7);
    if (aqui <= 0.0) continue;
    float abajo = nube(vPx + vec2(3.0, 9.0), alto, grosor, float(i) * 0.7);
    panza = max(panza, clamp((aqui - abajo) * 2.6, 0.0, 1.0));
    a = max(a, aqui);
  }
  if (a < 0.01) discard;
  float cerca = exp(-length((vPx - uSol) / vec2(uTam.x * 0.55, uTam.y * 0.24)));
  vec3 c = mix(vec3(0.70, 0.52, 0.76), vec3(0.93, 0.60, 0.68), smoothstep(0.08, 0.5, vPx.y / uTam.y));
  c = mix(c, vec3(1.0, 0.82, 0.68), max(panza, cerca * 0.8));
  c = mix(c, vec3(1.0, 0.93, 0.76), panza * cerca * (0.8 + uVivo));
  gl_FragColor = vec4(c, a * 0.82);
}
`;

/* ═════ Composición ═════ */

/*
  Las cuatro lomas, de la lejana a la cercana. `pie`: altura de la tercera bajo el caballo. `sube`:
  cuánto se alzan las tres primeras en vertical, para que asomen por encima del reproductor.
*/
const perfiles = (W, H, pie, sube) => [
  [[0, 0.575], [0.17, 0.548], [0.34, 0.577], [0.52, 0.562], [0.7, 0.548], [0.86, 0.57], [1, 0.545]].map(([x, y]) => [x, y - sube]),
  sube ? [[0, pie - 0.022], [0.17, pie - 0.01], [0.36, pie - 0.03], [0.55, pie - 0.012], [0.78, pie - 0.034], [1, pie - 0.02]]
    : [[0, 0.628], [0.17, 0.652], [0.36, 0.612], [0.55, 0.645], [0.78, 0.602], [1, 0.622]],
  sube ? [[0, pie + 0.004], [0.2, pie], [0.4, pie + 0.014], [0.6, pie + 0.012], [0.8, pie], [1, pie + 0.006]]
    : [[0, pie + 0.012], [0.16, pie], [0.34, pie + 0.008], [0.5, 0.722], [0.68, 0.692], [0.84, 0.672], [1, 0.705]],
  [[0, 0.828], [0.2, 0.805], [0.42, 0.852], [0.6, 0.872], [0.8, 0.828], [1, 0.808]],
].map((puntos) => perfilPor(puntos, W, H));

export function crearColinas({ escena, seccion, ancla, movil }) {
  const base = crearBase(escena);
  const { comunes } = base;
  const uSol = { value: new THREE.Vector2() };
  const uRadio = { value: 40 };
  const uVivo = { value: 0 };
  const plano = (fragmento, orden) => base.poner(new THREE.BufferGeometry(), {
    vertexShader: VERTICE_PLANO,
    fragmentShader: fragmento,
    uniforms: {
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uDeriva: comunes.uDeriva, uRuido: comunes.uRuido, uSol, uRadio, uVivo,
    },
  }, orden);
  const tronco = (colores, orden) => crearTroncos(base, { ...colores, luz: [0.85, 0.5] }, orden);

  const mapaJacaranda = base.pintado(512, 512, atlasJacaranda);
  const mapaFlamboyan = base.pintado(512, 512, atlasFlamboyan);
  const mapaLejanas = base.pintado(512, 256, pintarLejanas);
  const mapaBaobab = base.pintado(512, 256, pintarBaobabs);
  const mapaCuerpo = base.pintado(240, 200, pintarCuerpo);
  const mapaCabeza = base.pintado(180, 180, pintarCabeza);

  const sol = plano(FRAGMENTO_SOL, 0);
  const nubes = plano(FRAGMENTO_NUBES, 1);
  const baobabs = crearLaminas(base, mapaBaobab, [2, 1], 2);
  const lomaLejos = crearLoma(base, { arriba: '#B5789F', abajo: '#CE8CA2', bruma: '#F6BCA8', filo: '#FFC9A0', cuanta: 0.88, fuerza: 0.7, sol: uSol }, 3);
  const lejanas = crearLaminas(base, mapaLejanas, [2, 1], 4);
  const lomaMedia = crearLoma(base, { arriba: '#93608F', abajo: '#A86C92', bruma: '#E29E9F', filo: '#FFBE96', cuanta: 0.82, fuerza: 0.85, sol: uSol }, 5);
  const troncos = tronco({ oscuro: '#3D2349', medio: '#66405F', filo: '#F0A384' }, 7);
  const loma = crearLoma(base, { arriba: '#754772', abajo: '#66416A', bruma: '#AC7090', filo: '#F8AE8A', cuanta: 0.6, sol: uSol }, 8);
  const alfombra = crearPetalos(base, { colores: ['#8E73C4', '#B9A2DB', '#E4D3F6'], muesca: 0.1 }, 9);
  const copas = crearLaminas(base, mapaJacaranda, [2, 2], 10);
  const flamboyan = crearLaminas(base, mapaFlamboyan, [2, 2], 11);
  const lomaCerca = crearLoma(base, { arriba: '#53325C', abajo: '#35203F', bruma: '#35203F', filo: '#D98A80', fuerza: 0.9, sol: uSol }, 12);
  const cervatillos = Array.from({ length: movil ? 2 : 3 }, (_, i) => ({
    cuerpo: crearFigura(base, mapaCuerpo, 13 + i * 2),
    cabeza: crearFigura(base, mapaCabeza, 14 + i * 2),
    alza: 0, // 0 pastando, 1 con la cabeza en alto
    hasta: -10,
    sitio: { x: 0, y: 0, k: 1, mira: 1 },
  }));
  const pasto = crearPasto(base, { raiz: '#3B2145', punta: '#6B3D6E', encendida: '#F59E85' }, 20);
  const petalos = crearPetalos(base, { colores: ['#8E73C4', '#C3AEE6', '#F1E2F8'], muesca: 0.15 }, 21);
  const rojos = crearRojos({ comunes, poner: base.poner, movil }, 22);
  const arboles = crearArboles(base, { movil, orden: 21, buscar: (x, y) => P && enOvalos(P.zonas, x, y) });

  let P = null;
  let reloj = 0;
  let toques = 0;
  let nivelParticulas = 1;
  const cuantos = { petalos: 0, alfombra: 0 };
  const enDirecto = () => document.documentElement.classList.contains('en-directo');

  /* Píxeles desde arriba de la escena hasta el reproductor. */
  function huecoDelReproductor(H) {
    const hueco = seccion.querySelector('.pantalla__hueco');
    return hueco ? hueco.getBoundingClientRect().top - seccion.getBoundingClientRect().top : H * 0.53;
  }

  /* En vertical el reproductor ocupa todo el ancho: el horizonte se pone justo por encima de él. */
  const alturaDelReproductor = (H) => acotar(huecoDelReproductor(H) / H, 0.42, 0.6);

  /* ── Geometría que depende del tamaño ── */
  function medir() {
    const W = ancla.clientWidth;
    const H = ancla.clientHeight;
    const chico = Math.max(0.74, Math.min(1.3, Math.min(W, H) / 560));
    /* El caballo de la página va en la tercera loma: su cresta pasa por debajo de sus cascos. */
    const vertical = W < H * 0.9;
    const pie = vertical ? alturaDelReproductor(H) - 0.012 : 0.645;
    const [lejos, medio, cerca3, cerca] = perfiles(W, H, pie, vertical ? 0.612 - pie : 0);
    const solX = W * (vertical ? 0.6 : 0.775);
    P = { W, H, chico, estrecho: vertical, solX, lejos, medio, loma: cerca3, cerca };
    comunes.uTam.value.set(W, H);

    const todo = cuadros([{ x: 0, y: 0, w: W, h: H * 0.82 }]);
    cambiarGeometria(sol, todo);
    cambiarGeometria(nubes, cuadros([{ x: 0, y: 0, w: W, h: H * 0.56 }]));
    [[lomaLejos, lejos, 0.075], [lomaMedia, medio, 0.085], [loma, cerca3, 0.13], [lomaCerca, cerca, 0.14]].forEach(([l, perfil, fondo]) => {
      l.fondo.value = H * fondo;
      cambiarGeometria(l.objeto, geometriaLoma(perfil, W, H, solX));
    });

    medirLejos(P);
    medirArboles(P);
    medirSuelo(P);
    medirPetalos(P);
    ponerSol();
  }

  function ponerSol() {
    const vivo = enDirecto();
    uVivo.value = vivo ? 1 : 0;
    const radio = Math.min(P.W * 0.13, P.H * 0.062) * (vivo ? 1.8 : 1);
    uRadio.value = radio;
    /* En directo baja hasta apoyarse en la loma, a la altura del reproductor. */
    uSol.value.set(P.solX, P.lejos(P.solX) - radio * (vivo ? 0.55 : 1.25));
  }

  /* Baobabs en el horizonte y jacarandás a media distancia. */
  function medirLejos({ W, H, estrecho, lejos, medio }) {
    const sitios = estrecho ? [[0.13, 0.135, 0], [0.45, 0.075, 1], [0.93, 0.105, 1]]
      : [[0.09, 0.14, 0], [0.31, 0.085, 1], [0.56, 0.062, 0], [0.91, 0.12, 1]];
    cambiarGeometria(baobabs, geometriaLaminas(sitios.map(([u, talla, celda]) => ({
      x: W * u, y: lejos(W * u) + 5, w: H * talla, h: H * talla, apoyo: 1, celda, bruma: 0.3 + (0.14 - talla) * 2.4,
    })), 1));
    const azar = azarCon(31);
    const arboles = [];
    for (let x = W * 0.02; x < W * 1.02; x += azar.entre(0.7, 1.5) * Math.max(70, W * 0.1)) {
      const lado = H * azar.entre(0.062, 0.1);
      arboles.push({ x, y: medio(x) + 8, w: lado * 1.1, h: lado, apoyo: 1, celda: arboles.length % 2,
        bruma: azar.entre(0.3, 0.46), brillo: 1.04, flex: 3, fase: azar.entre(0, 6) });
    }
    cambiarGeometria(lejanas, geometriaLaminas(arboles, 4));
  }

  /* Las jacarandás cercanas y el único flamboyán, con sus troncos. */
  function medirArboles(p) {
    const { W, H, estrecho, loma: suelo } = p;
    const azar = azarCon(53);
    p.zonas = [];
    const tiras = [];
    const flores = [];
    const rama = (puntos, grueso, fino, k) => tiras.push({
      puntos, ancho: (u) => (grueso + (fino - grueso) * u) * (1 + Math.sin(u * 19 + k) * 0.08), dato: [k, 0],
    });
    const jacarandas = estrecho ? [[-0.04, 0.19, 1], [0.4, 0.1, -1], [1.05, 0.13, -1]]
      : [[0.015, 0.23, 1], [0.215, 0.14, -1], [1.01, 0.2, -1]];
    jacarandas.forEach(([u, talla, l], k) => {
      const x = W * u;
      const pie = suelo(x) + 12;
      const alto = H * talla;
      const cruz = [x + l * alto * 0.05, pie - alto * 0.42];
      const copa = [x + l * alto * 0.02, pie - alto * 0.82];
      p.zonas.push({ tipo: 'jacaranda', x: copa[0], y: copa[1], rx: alto * 0.64, ry: alto * 0.36, radio: alto * 0.9 },
        { tipo: 'jacaranda', x, y: pie - alto * 0.25, rx: Math.max(14, alto * 0.16), ry: alto * 0.3, radio: alto * 0.9, mueve: copa });
      rama(cubica([[x, pie], [x + l * alto * 0.12, pie - alto * 0.16], [x - l * alto * 0.07, pie - alto * 0.3], cruz], 14), alto * 0.1, alto * 0.055, k);
      const puntas = [[-0.34, 0.74], [-0.1, 0.9], [0.14, 0.86], [0.38, 0.7]];
      puntas.forEach(([dx, dy], i) => {
        const fin = [x + l * alto * dx * 1.05, pie - alto * dy];
        rama(cubica([cruz, [cruz[0] + l * alto * dx * 0.2, cruz[1] - alto * 0.18], [fin[0], fin[1] + alto * 0.16], fin], 10), alto * 0.05, alto * 0.012, k * 5 + i);
      });
      [[-0.4, 0.7, 0.5], [0.42, 0.68, 0.48], [-0.2, 0.86, 0.56], [0.2, 0.9, 0.54], [0.02, 0.74, 0.5], [-0.46, 0.84, 0.36],
        [0.5, 0.82, 0.36], [0.02, 0.99, 0.46], [-0.1, 0.66, 0.34], [0.26, 0.74, 0.4]].forEach(([dx, dy, tam], i) => {
        const lado = alto * tam * azar.entre(0.92, 1.12);
        flores.push({ x: x + l * alto * dx + azar.entre(-4, 4), y: pie - alto * dy, w: lado * 1.14, h: lado,
          celda: (i + k) % 4, giro: azar.entre(-0.35, 0.35), fase: azar.entre(0, 6), flex: 2.6, bruma: 0.06, brillo: 1.02 });
      });
    });

    /* El flamboyán: copa ancha y plana, como una sombrilla, con ramas que se abren desde abajo. */
    const fx = W * (estrecho ? 0.8 : 0.868);
    const pie = suelo(fx) + 14;
    const alto = H * (estrecho ? 0.15 : 0.2);
    const ancho = Math.min(W * 0.54, H * (estrecho ? 0.3 : 0.4));
    const cima = pie - alto;
    const cruz = [fx - ancho * 0.02, pie - alto * 0.3];
    rama(cubica([[fx + ancho * 0.03, pie], [fx + ancho * 0.07, pie - alto * 0.12], [fx - ancho * 0.06, pie - alto * 0.2], cruz], 14), alto * 0.14, alto * 0.09, 40);
    [-0.42, -0.24, -0.04, 0.18, 0.4].forEach((dx, i) => {
      const fin = [fx + ancho * dx, cima + alto * (0.16 + dx * dx * 0.9)];
      rama(cubica([cruz, [cruz[0] + ancho * dx * 0.3, cruz[1] - alto * 0.3], [fin[0] - ancho * dx * 0.25, fin[1] + alto * 0.12], fin], 14), alto * 0.07, alto * 0.015, 41 + i);
    });
    const copa = [];
    [[9, 0.27, 0.5, 0.94], [8, 0.13, 0.45, 1.02], [5, 0.01, 0.32, 1.06]].forEach(([n, caida, alcance, brillo], fila) => {
      for (let i = 0; i < n; i += 1) {
        const u = (i / (n - 1)) * 2 - 1;
        const lado = ancho * azar.entre(0.3, 0.38);
        copa.push({ x: fx + u * ancho * alcance + azar.entre(-5, 5), y: cima + alto * (caida + u * u * 0.2) + azar.entre(-3, 3),
          w: lado * 1.12, h: lado, celda: (i + fila * 2) % 4, giro: u * 0.24 + azar.entre(-0.12, 0.12),
          fase: azar.entre(0, 6), flex: 2.2, brillo });
      }
    });
    p.flamboyan = { x: fx, y: cima + alto * 0.2, ancho, alto };
    const sombrilla = [fx, cima + alto * 0.25];
    p.zonas.push({ tipo: 'flamboyan', x: fx, y: sombrilla[1], rx: ancho * 0.56, ry: alto * 0.4, radio: ancho * 0.7 },
      { tipo: 'flamboyan', x: fx, y: pie - alto * 0.25, rx: Math.max(16, alto * 0.2), ry: alto * 0.3, radio: ancho * 0.7, mueve: sombrilla });
    cambiarGeometria(troncos, cintas(tiras));
    cambiarGeometria(copas, geometriaLaminas(flores, 3));
    cambiarGeometria(flamboyan, geometriaLaminas(copa, 3));
  }

  /* Hierba de las dos lomas cercanas, pétalos caídos y el sitio de cada cervatillo. */
  function medirSuelo(p) {
    const { W, H, chico, estrecho, cerca, loma: suelo, solX } = p;
    const azar = azarCon(67);
    const tiras = [];
    const brizna = (x, y, alto, inclina, ancho) => tiras.push({
      puntos: Array.from({ length: 6 }, (_, i) => {
        const u = i / 5;
        return [x + inclina * u * u, y - alto * u * (1 - 0.1 * u)];
      }),
      ancho: (u) => ancho * (1 - u * 0.95),
      dato: [acotar(Math.exp(-(((x - solX) / (W * 0.4)) ** 2)) * azar.entre(0.3, 1.1)), azar.entre(0, 6)],
    });
    const mata = (cx, cy, briznas, alto, abre) => {
      for (let i = 0; i < briznas; i += 1) {
        brizna(cx + azar.entre(-abre, abre), cy + azar.entre(-2, 6), azar.entre(0.45, 1) * alto,
          azar.entre(-0.6, 0.5) * alto, azar.entre(2.2, 4) * chico);
      }
    };
    for (let x = 0; x < W; x += azar.entre(8, 18)) mata(x, cerca(x) + 5, 5, azar.entre(13, 30) * chico, 8);
    for (let x = 0; x < W; x += azar.entre(16, 38)) mata(x, cerca(x) + azar.entre(14, H - cerca(x)), 6, azar.entre(18, 40) * chico, 12);

    /*
      A lo estrecho caben dos; si la ventana se estrechó con tres, el tercero queda sin talla. Van en la
      cresta del caballo, a su derecha: la loma de delante la tapa el reproductor.
    */
    const sitios = estrecho ? [[0.645, -1, 0.82], [0.875, -1, 0.72], [0, 1, 0]] : [[0.11, 1, 1], [0.835, -1, 0.94], [0.945, -1, 0.72]];
    const firme = estrecho ? suelo : cerca;
    cervatillos.forEach((c, i) => {
      const [u, mira, talla] = sitios[i];
      const x = W * u;
      const k = (Math.min(96, H * 0.11) * talla) / 200 * Math.max(0.95, chico);
      const y = estrecho ? firme(x) - 4 : firme(x) + 9 + (1 - talla) * 26;
      /* En vertical, si la cresta quedara detrás del reproductor no caben: no se ponen. */
      c.sitio = { x, y, k: estrecho && y > huecoDelReproductor(H) ? 0 : k, mira };
      mata(x - 30 * k * mira, c.sitio.y + 2, 9, 30 * k, 22 * k);
      mata(x + 52 * k * mira, c.sitio.y + 4, 8, 34 * k, 18 * k);
    });
    mata(4, H - 6, 26, 58 * chico, 30);
    mata(W - 4, H - 4, 22, 50 * chico, 30);
    cambiarGeometria(pasto, cintas(tiras));

    cuantos.alfombra = Math.round(170 / (movil ? 3 : 1));
    cambiarGeometria(alfombra.objeto, geometriaPetalos(Array.from({ length: cuantos.alfombra }, () => {
      const x = azar.entre(0, W);
      const hondo = azar() ** 1.5;
      return { x, y: suelo(x) + 6 + hondo * H * 0.11, tam: (1.8 + hondo * 2.6) * chico, fase: azar.entre(0, 6.28), tono: azar() };
    })));
  }

  function medirPetalos({ W, H, chico, flamboyan: f }) {
    const azar = azarCon(79);
    cuantos.petalos = Math.round(48 / (movil ? 3 : 1));
    petalos.desde.value = -20;
    petalos.rango.value = H * 0.94;
    cambiarGeometria(petalos.objeto, geometriaPetalos(Array.from({ length: cuantos.petalos }, () => ({
      x: azar.entre(0, W), y: azar.entre(0, H), vel: azar.entre(14, 32), tam: azar.entre(3.4, 6.6) * chico,
      fase: azar.entre(0, 6.28), giro: azar.entre(-1.4, 1.4), ritmo: azar.entre(0.6, 2), tono: azar(),
    }))));
    rojos.medir({ W, H, chico }, f);
    ajustarCuantos();
  }

  /* ── Movimiento ── */
  function ponerCervatillos(segundos, dt) {
    cervatillos.forEach((c, i) => {
      const { x, y, k, mira } = c.sitio;
      const meta = segundos < c.hasta ? 1 : 0;
      c.alza += (meta - c.alza) * Math.min(1, dt * (meta ? 7 : 3));
      const respira = 1 + Math.sin(segundos * 1.7 + i * 2) * 0.012;
      c.cuerpo.poner({ x, y, w: 240 * k, h: 200 * k * respira, apoyoY: 0.95, espejo: mira });
      /* Pastando, el hocico busca la hierba a mordisquitos; alerta, el cuello sube y mira. */
      const mordisco = Math.sin(segundos * 3.1 + i) * Math.max(0, Math.sin(segundos * 0.7 + i * 2.3)) * 0.07;
      const giro = (1.55 + mordisco) * (1 - c.alza) + (-0.1 + Math.sin(segundos * 1.3 + i) * 0.03) * c.alza;
      c.cabeza.poner({
        x: x + 40 * k * mira, y: y - 110 * k * respira, w: 180 * k, h: 180 * k,
        giro: giro * mira, apoyoX: 40 / 180, apoyoY: 140 / 180, espejo: mira,
      });
    });
  }

  function ajustarCuantos() {
    petalos.objeto.geometry.instanceCount = Math.ceil(cuantos.petalos * nivelParticulas);
    alfombra.objeto.geometry.instanceCount = Math.ceil(cuantos.alfombra * nivelParticulas);
  }

  function animar(t, segundos, dt) {
    base.hora(t);
    ponerSol();
    rojos.mirar();
    ponerCervatillos(segundos, dt);
  }

  /* ── Toques ── */
  function alzar(x, y) {
    if (!P || sinMovimiento()) return false;
    const tocado = cervatillos.find((c) => {
      const { x: cx, y: cy, k } = c.sitio;
      return k > 0 && Math.abs(x - cx) < 120 * k + 14 && y > cy - 190 * k - 14 && y < cy + 16;
    });
    if (!tocado) return false;
    tocado.hasta = reloj + 3.2;
    toques += 1;
    return true;
  }
  const dejarDeOir = escucharToques(seccion, ancla, {
    toque: (x, y) => { if (!alzar(x, y)) arboles.tocar(x, y); },
    pasar: (x, y) => ancla.contains(seccion.querySelector('.lienzo3d')) && arboles.pasar(x, y),
  });

  return {
    medir,
    actualizar(t, dt, viento) {
      reloj += dt;
      base.avanzar(dt, viento);
      animar(t, reloj, dt);
    },
    /* Instante fijo: un cervatillo mira y los demás pastan; en directo, pétalos en el aire. */
    quieto(t) {
      reloj = 3;
      comunes.uTiempo.value = 6;
      comunes.uViento.value = 0.5;
      comunes.uDeriva.value = 2;
      cervatillos.forEach((c, i) => {
        c.alza = i === 0 ? 1 : 0;
        c.hasta = -10;
      });
      arboles.borrar();
      animar(t, 3, 0);
    },
    /* El toque llega por el clic de la sección: el contenido está por delante del lienzo. */
    tocar: () => false,
    calidad(nivel) {
      nivelParticulas = nivel.particulas;
      nubes.visible = nivel.reflejo;
      rojos.calidad(nivel);
      ajustarCuantos();
    },
    info: () => ({
      clima: 'colinas', petalos: petalos.objeto.geometry.instanceCount, toques,
      vivo: uVivo.value, rojos: rojos.cuantos(),
      alza: Number(Math.max(...cervatillos.map((c) => c.alza)).toFixed(2)),
      cervatillos: cervatillos.filter((c) => c.sitio.k > 0).map((c) => ({ x: c.sitio.x, y: c.sitio.y, k: c.sitio.k })),
      ...arboles.info(),
    }),
    destruir() {
      dejarDeOir();
      base.destruir();
    },
  };
}
