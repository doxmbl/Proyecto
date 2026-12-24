/*
  Pinta el caballo en un lienzo 2D: la misma silueta de luz de siempre (mancha de cuerpo, patas y
  trazos rellenos de grosor variable). No toca la página: corre igual dentro de un Worker.
*/
import { REPOSO } from './trazos.js';
import { GIRO_NEUTRO } from './poses.js';

/* El cuadro es algo mayor que el dibujo: caben el resplandor y las orejas al alzarse. */
export const MARCO = { x: -24, y: -48, ancho: 468, alto: 428, suelo: 362 };

const PASOS = 6;
const n = (v) => Math.round(v * 10) / 10;

/* Catmull-Rom: la curva pasa por los puntos, que es como se dibuja a mano. */
function catmull(p0, p1, p2, p3, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return [0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u +
    (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3));
}

export function caminoCerrado(puntos) {
  const total = puntos.length;
  let d = `M${n(puntos[0][0])} ${n(puntos[0][1])}`;
  for (let i = 0; i < total; i += 1) {
    const p0 = puntos[(i - 1 + total) % total];
    const p1 = puntos[i];
    const p2 = puntos[(i + 1) % total];
    const p3 = puntos[(i + 2) % total];
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ` +
      `${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return `${d}Z`;
}

/* Convierte una línea central con grosores en el contorno relleno de una pincelada. */
export function pincelada({ puntos, anchos }, extra = 0) {
  const centro = [];
  const ultimo = puntos.length - 1;
  for (let i = 0; i < ultimo; i += 1) {
    const p0 = puntos[Math.max(0, i - 1)];
    const p3 = puntos[Math.min(ultimo, i + 2)];
    for (let j = 0; j < PASOS; j += 1) {
      const u = j / PASOS;
      const [x, y] = catmull(p0, puntos[i], puntos[i + 1], p3, u);
      centro.push([x, y, anchos[i] + (anchos[i + 1] - anchos[i]) * u]);
    }
  }
  centro.push([puntos[ultimo][0], puntos[ultimo][1], anchos[ultimo]]);

  const izquierda = [];
  const derecha = [];
  centro.forEach(([x, y, ancho], i) => {
    const antes = centro[Math.max(0, i - 1)];
    const despues = centro[Math.min(centro.length - 1, i + 1)];
    const dx = despues[0] - antes[0];
    const dy = despues[1] - antes[1];
    const largo = Math.sqrt(dx * dx + dy * dy) || 1;
    /* El borde también se afila: sin esto, las puntas de crin y cola acaban cortadas en recto. */
    const medio = Math.max(0, ancho + extra * Math.min(1, ancho / 3)) / 2;
    izquierda.push(`${n(x - (dy / largo) * medio)} ${n(y + (dx / largo) * medio)}`);
    derecha.push(`${n(x + (dy / largo) * medio)} ${n(y - (dx / largo) * medio)}`);
  });
  return `M${izquierda.join('L')}L${derecha.reverse().join('L')}Z`;
}

const caida = ({ puntos }) => {
  const [a, b] = puntos.slice(-2);
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
};

/* El casco está dibujado para la pata en reposo: en otra pose gira lo mismo que la caña. */
function formaDeCasco(pata) {
  const [x, y] = pata.puntos[pata.puntos.length - 1].map(n);
  return `M${n(x - 3)} ${n(y - 6)}L${n(x + 7)} ${n(y - 4)}L${n(x + 6)} ${n(y + 5)}` +
    `Q${n(x - 2)} ${n(y + 7)} ${n(x - 8)} ${n(y + 4)}Z`;
}

function giroDeCasco(pata) {
  const reposo = Object.values(REPOSO.patas).find((p) => p.id === pata.id);
  return caida(pata) - caida(reposo);
}


const SOMBRAS = [
  ['M160 232C182 244 214 244 238 239C254 235 268 230 280 236C262 248 226 256 196 253C180 251 168 243 160 232Z', 'rgba(185, 162, 219, 0.55)'],
  ['M286 184C268 198 262 222 272 244C264 236 254 222 258 206C262 192 274 184 286 184Z', 'rgba(185, 162, 219, 0.4)'],
  ['M178 176C188 192 190 214 180 232C194 222 200 202 194 186Z', 'rgba(185, 162, 219, 0.34)'],
  ['M222 180C242 188 262 184 284 173C300 171 312 180 320 192C306 182 290 182 276 188C258 196 236 192 222 180Z', 'rgba(249, 214, 200, 0.75)'],
];
const PETALO = 'M0 0C-6 -5 -5 -13 0 -17C5 -13 6 -5 0 0Z';
const lugar = {};
REPOSO.trazos.forEach((x, i) => { lugar[x.id] = i; });
const ids = REPOSO.trazos.map((x) => x.id);
const CRIN = ids.filter((id) => id.startsWith('crin'));
const COLA = ids.filter((id) => id.startsWith('cola'));
const LINEA = ids.filter((id) => !id.startsWith('crin') && !id.startsWith('cola') && id !== 'oreja');

function tintas(g) {
  const de = (x0, y0, x1, y1, paradas) => {
    const d = g.createLinearGradient(x0, y0, x1, y1);
    paradas.forEach(([a, color]) => d.addColorStop(a, color));
    return d;
  };
  return {
    cuerpo: de(190, 110, 215, 260, [[0, '#FFFDFB'], [0.55, '#FBF7F4'], [1, '#C9B8E4']]),
    pata: de(0, 208, 0, 360, [[0, 'rgba(251, 247, 244, 0)'], [0.3, '#FBF7F4'], [1, '#E6DCF0']]),
    crin: de(120, 50, 250, 210, [[0, '#FFFDFB'], [0.6, '#FBF1F4'], [1, '#D9C6EA']]),
    cola: de(320, 170, 400, 340, [[0, '#FBF7F4'], [0.55, '#F6E4EE'], [1, '#C4AEE0']]),
  };
}

/* `pequeno`: sin los trazos finos, que a poca altura solo ensucian. */
export function pintarCaballo(g, pose, { pequeno = false } = {}) {
  const tinta = tintas(g);
  const llenar = (d, color) => { g.fillStyle = color; g.fill(typeof d === 'string' ? new Path2D(d) : d); };
  const borde = (clave, color) => llenar(pincelada(pose.patas[clave], 2.4), color);
  const carne = (clave, color) => llenar(pincelada(pose.patas[clave]), color);
  const casco = (clave, color) => {
    const pata = pose.patas[clave];
    const [x, y] = pata.puntos[pata.puntos.length - 1];
    g.save();
    g.translate(x, y);
    g.rotate((giroDeCasco(pata) * Math.PI) / 180);
    g.translate(-x, -y);
    llenar(formaDeCasco(pata), color);
    g.restore();
  };
  const trazo = (id, color) => {
    const datos = pose.trazos[lugar[id]];
    if (pequeno && datos.extra) return;
    g.save();
    if (datos.lejos) g.globalAlpha *= 0.7;
    g.save();
    g.translate(0.9, 1.1);
    llenar(pincelada(datos, 2.6), '#6B4A78');
    g.restore();
    llenar(pincelada(datos, -0.4), color);
    g.restore();
  };
  const cerrado = (puntos, color, linea) => {
    const d = new Path2D(caminoCerrado(puntos));
    llenar(d, color);
    if (linea) { g.strokeStyle = linea; g.lineWidth = 1.2; g.stroke(d); }
  };

  const { angulo, dy, dx, escala } = Object.assign({}, GIRO_NEUTRO, pose.giro);
  /* Sombra de apoyo: en el aire se queda en el suelo y se aclara. */
  g.fillStyle = `rgba(42, 24, 56, ${0.35 - 0.17 * Math.min(1, Math.max(0, (-dy - 1) / 11))})`;
  g.beginPath();
  g.ellipse(235 + dx, 361, 112, 8, 0, 0, Math.PI * 2);
  g.fill();

  g.save();
  g.translate(dx, dy);
  g.translate(235, 362);
  g.scale(escala, escala);
  g.translate(-235, -362);
  g.translate(235, 230);
  g.rotate((angulo * Math.PI) / 180);
  g.translate(-235, -230);

  borde('delanteLejos', '#6B4A78');
  carne('delanteLejos', '#BBA9D8');
  borde('traseraLejos', '#6B4A78');
  carne('traseraLejos', '#BBA9D8');
  casco('delanteLejos', '#8A74A8');
  casco('traseraLejos', '#8A74A8');
  COLA.forEach((id) => trazo(id, tinta.cola));
  cerrado(pose.orejaLejos, '#C9B8E4', '#6B4A78');
  borde('delanteCerca', '#9B86B8');
  borde('traseraCerca', '#9B86B8');
  cerrado(pose.cuerpo, tinta.cuerpo);
  carne('delanteCerca', tinta.pata);
  carne('traseraCerca', tinta.pata);
  casco('delanteCerca', '#6B4A78');
  casco('traseraCerca', '#6B4A78');
  SOMBRAS.forEach(([d, color]) => llenar(d, color));
  LINEA.forEach((id) => trazo(id, REPOSO.trazos[lugar[id]].luz ? '#FFFDFB' : '#FBF7F4'));
  cerrado(pose.trazos[lugar.oreja].puntos, '#FBF7F4');
  cerrado(pose.orejaDentro, '#F4C9D8');
  trazo('oreja', '#FBF7F4');
  CRIN.forEach((id) => trazo(id, tinta.crin));

  /* Loto pequeño tras la oreja. */
  g.save();
  g.translate(pose.flor.x, pose.flor.y);
  g.strokeStyle = '#9A2F5C';
  g.lineWidth = 0.8;
  const petalo = new Path2D(PETALO);
  [-78, -40, 40, 78, 0].forEach((a) => {
    g.save();
    g.rotate((a * Math.PI) / 180);
    llenar(petalo, a ? '#F4A6C0' : '#FBCBDA');
    g.stroke(petalo);
    g.restore();
  });
  g.fillStyle = '#E8C77E';
  g.beginPath();
  g.arc(0, -2, 2.6, 0, Math.PI * 2);
  g.fill();
  g.restore();

  g.lineCap = 'round';
  if (!pequeno) {
    const [a, b, c] = pose.nariz;
    g.strokeStyle = '#9B86B8';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(a[0], a[1]);
    g.quadraticCurveTo(b[0], b[1], c[0], c[1]);
    g.stroke();
  }
  const { x, y, giro, abierto = 1 } = pose.ojo;
  g.save();
  g.translate(x, y);
  g.rotate((giro * Math.PI) / 180);
  if (abierto < 0.3) {
    /* Cerrado: una pestaña en curva, no un ojo aplastado. */
    g.strokeStyle = '#3A2147';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-11, 1);
    g.quadraticCurveTo(0, 9, 12, 0);
    g.stroke();
  } else {
    g.scale(1.35, 1.35 * abierto);
    llenar('M-9 1C-7 -7 4 -9 9 -1C6 7 -5 7 -9 1Z', '#3A2147');
    g.fillStyle = '#FBF7F4';
    g.beginPath();
    g.arc(-2.6, -1.8, 1.9, 0, Math.PI * 2);
    g.fill();
    if (!pequeno) {
      g.strokeStyle = '#3A2147';
      g.lineWidth = 1.5;
      g.stroke(new Path2D('M3 -5Q7 -9 11 -9M7 -3Q11 -5 14 -4'));
    }
  }
  g.restore();
  g.restore();
}

/*
  Un fotograma entero en `lienzo` (o OffscreenCanvas) de `alto` píxeles, con su resplandor. El
  desenfoque se paga una vez aquí: en la página solo se copia el resultado.
*/
export function fotograma(crear, pose, alto) {
  const e = alto / MARCO.alto;
  const ancho = Math.round(MARCO.ancho * e);
  const limpio = crear(ancho, alto);
  const g = limpio.getContext('2d');
  g.setTransform(e, 0, 0, e, -MARCO.x * e, -MARCO.y * e);
  pintarCaballo(g, pose, { pequeno: alto < 190 });
  const final = crear(ancho, alto);
  const f = final.getContext('2d');
  f.shadowColor = 'rgba(255, 250, 240, 0.6)';
  f.shadowBlur = 13 * e;
  f.drawImage(limpio, 0, 0);
  return final;
}
