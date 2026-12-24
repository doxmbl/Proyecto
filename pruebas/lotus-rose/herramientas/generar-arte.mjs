/*
  Genera el arte SVG de los cinco climas en lotus-rose/arte/. No se publica.
  Uso: node pruebas/lotus-rose/herramientas/generar-arte.mjs
  Semilla fija: la misma ejecución da siempre los mismos archivos.
  Solo atributos de presentación (la CSP no admite estilos en línea).
*/
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ARTE = fileURLToPath(new URL('../../../lotus-rose/arte/', import.meta.url));

let semilla = 7;
const azar = () => {
  semilla = (semilla * 16807) % 2147483647;
  return (semilla - 1) / 2147483646;
};
const entre = (a, b) => a + azar() * (b - a);
const uno = (lista) => lista[Math.floor(azar() * lista.length)];
const n = (v) => Math.round(v * 10) / 10;

function guardar(ruta, ancho, alto, cuerpo, ajuste = 'xMidYMid slice') {
  semilla = 7 + ruta.length * 977;
  const texto = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ancho} ${alto}" width="${ancho}" height="${alto}" preserveAspectRatio="${ajuste}">${cuerpo()}</svg>\n`;
  writeFileSync(ARTE + ruta, texto);
  console.log(ruta, `${(texto.length / 1024).toFixed(1)} KB`);
}

const degradado = (id, paradas, vertical = true) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}">` +
  paradas.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`).join('') +
  '</linearGradient>';

const usar = (id, x, y, giro, escala) =>
  `<use href="#${id}" transform="translate(${n(x)} ${n(y)}) rotate(${Math.round(giro)}) scale(${n(escala)})"/>`;

/* Pieza repetible: hoja, flor de cinco pétalos, gota de racimo. */
const hoja = (id, color) => `<path id="${id}" d="M0 0C4 4 5 12 0 22C-5 12-4 4 0 0Z" fill="${color}"/>`;
const flor = (id, color, centro) => {
  const petalo = 'M0 0C-7-4-7-13-2-12L0-10L2-12C7-13 7-4 0 0Z';
  return `<g id="${id}">${[0, 72, 144, 216, 288].map((a) => `<path d="${petalo}" fill="${color}" transform="rotate(${a})"/>`).join('')}<circle r="2" fill="${centro}"/></g>`;
};
const gota = (id, color) => `<path id="${id}" d="M0-6C5-5 7 1 4 5C2 8-2 8-4 5C-7 1-5-5 0-6Z" fill="${color}"/>`;

/* Racimo de piezas alrededor de un punto: borde irregular, nunca una bola lisa. */
function racimo(x, y, rx, ry, cuantas, ids, escala = [0.7, 1.3]) {
  let salida = '';
  for (let i = 0; i < cuantas; i += 1) {
    const a = azar() * Math.PI * 2;
    const r = Math.sqrt(azar()) * entre(0.75, 1.2);
    const py = Math.sin(a) * r;
    const id = py < -0.25 ? ids[0] : py > 0.3 ? ids[2] : ids[1]; // luz arriba, sombra abajo
    salida += usar(id, x + Math.cos(a) * r * rx, y + py * ry, entre(0, 360), entre(...escala));
  }
  return salida;
}

/* Rama o tronco que se afina: contorno relleno a partir de una curva cúbica. */
function rama(p, grueso, fino, color) {
  const izq = [];
  const der = [];
  for (let i = 0; i <= 18; i += 1) {
    const u = i / 18;
    const v = 1 - u;
    const en = (k) => v * v * v * p[0][k] + 3 * v * v * u * p[1][k] + 3 * v * u * u * p[2][k] + u * u * u * p[3][k];
    const d = (k) => 3 * v * v * (p[1][k] - p[0][k]) + 6 * v * u * (p[2][k] - p[1][k]) + 3 * u * u * (p[3][k] - p[2][k]);
    const largo = Math.hypot(d(0), d(1)) || 1;
    const medio = (grueso + (fino - grueso) * u) / 2 * (1 + Math.sin(u * 17) * 0.06);
    izq.push(`${n(en(0) - (d(1) / largo) * medio)} ${n(en(1) + (d(0) / largo) * medio)}`);
    der.push(`${n(en(0) + (d(1) / largo) * medio)} ${n(en(1) - (d(0) / largo) * medio)}`);
  }
  return `<path d="M${izq.join('L')}L${der.reverse().join('L')}Z" fill="${color}"/>`;
}

/* Perfil ondulado de una loma, cerrado por abajo. */
function loma(ancho, alto, base, altura, ondas, color, desfase = 0) {
  let d = `M0 ${alto}L0 ${n(base)}`;
  const paso = ancho / ondas;
  for (let i = 0; i < ondas; i += 1) {
    const x = i * paso;
    const y = base - Math.sin(i * 1.7 + desfase) * altura;
    const ys = base - Math.sin((i + 1) * 1.7 + desfase) * altura;
    d += `C${n(x + paso * 0.35)} ${n(y - entre(0, altura * 0.7))} ${n(x + paso * 0.65)} ${n(ys - entre(0, altura * 0.7))} ${n(x + paso)} ${n(ys)}`;
  }
  return `<path d="${d}L${ancho} ${alto}Z" fill="${color}"/>`;
}

/* ───────────── A · Lago del loto ───────────── */

guardar('a/montes.svg', 1200, 220, () => {
  let s = `<defs>${degradado('m1', [[0, '#C9A0C0'], [1, '#8D6E9E']])}${degradado('m2', [[0, '#8F6C98'], [1, '#5E4578']])}</defs>`;
  s += loma(1200, 220, 140, 52, 7, 'url(#m1)', 0.6);
  s += loma(1200, 220, 178, 30, 11, 'url(#m2)', 2.1);
  for (let x = 6; x < 1200; x += entre(9, 26)) {
    const h = entre(10, 34);
    s += `<path d="M${n(x)} 214C${n(x - h * 0.4)} ${n(214 - h * 0.3)} ${n(x - h * 0.15)} ${n(214 - h)} ${n(x)} ${n(214 - h * 1.2)}C${n(x + h * 0.15)} ${n(214 - h)} ${n(x + h * 0.4)} ${n(214 - h * 0.3)} ${n(x)} 214Z" fill="${uno(['#4F3A6B', '#5A4275', '#453162'])}"/>`;
  }
  return s + '<rect y="206" width="1200" height="14" fill="#4A3566"/>';
}, 'xMidYMax slice');

guardar('a/agua.svg', 1200, 900, () => {
  let s = `<defs>${degradado('ag', [[0, '#4A3566'], [0.58, '#4A3566'], [0.82, '#7A5688'], [1, '#B07C9E']])}</defs>`;
  s += '<rect width="1200" height="900" fill="url(#ag)"/>';
  /* Franjas pintadas: pocas y tenues arriba (ahí va el nombre), más abiertas abajo. */
  for (let i = 0; i < 150; i += 1) {
    const y = 6 + Math.pow(azar(), 0.8) * 880;
    const largo = entre(30, 190) * (0.5 + y / 900);
    const x = entre(-40, 1200);
    const color = y < 540 ? uno(['#5A4480', '#3F2C59', '#54407A']) : uno(['#C58FAE', '#E8AFC0', '#8D6795', '#F2C4B4']);
    s += `<path d="M${n(x)} ${n(y)}q${n(largo / 2)} ${n(-1.5 - y / 260)} ${n(largo)} 0q${n(-largo / 2)} ${n(2.5 + y / 200)} ${n(-largo)} 0Z" fill="${color}" fill-opacity="${n(entre(0.5, 0.9))}"/>`;
  }
  s += '<rect width="1200" height="3" fill="#F6CBA8" fill-opacity="0.7"/>';
  return s;
}, 'xMidYMin slice');

guardar('a/sauce.svg', 420, 720, () => {
  let s = `<defs>${hoja('h1', '#8FAE93')}${hoja('h2', '#5F7F75')}${hoja('h3', '#3F5560')}</defs>`;
  s += rama([[-10, 720], [40, 500], [-14, 300], [26, 90]], 62, 30, '#3A2450');
  s += rama([[14, 130], [20, 20], [130, -10], [250, 24]], 30, 7, '#3A2450');
  s += rama([[10, 210], [60, 96], [120, 80], [190, 112]], 18, 5, '#452D5C');
  s += rama([[-4, 660], [22, 490], [2, 330], [20, 170]], 12, 3, '#6B4A78');
  /* Cortinas de hojas: la parte alta más densa y las puntas sueltas. */
  for (let i = 0; i < 40; i += 1) {
    const x = i < 24 ? entre(-6, 190) : entre(30, 285);
    const y = entre(-14, 80) + Math.max(0, x - 180) * 0.1;
    const largo = entre(90, 390) * (1 - x / 520);
    const curva = entre(6, 34);
    const fondo = i < 14;
    s += `<path d="M${n(x)} ${n(y)}q${n(curva)} ${n(largo * 0.3)} ${n(curva * 0.55)} ${n(largo)}" fill="none" stroke="${fondo ? '#3F5560' : '#5F7F75'}" stroke-width="1.2"/>`;
    for (let u = 0.08; u < 1; u += 13 / largo) {
      const px = x + 2 * (1 - u) * u * curva + u * u * curva * 0.55;
      const py = y + 2 * (1 - u) * u * largo * 0.3 + u * u * largo;
      s += usar(fondo ? 'h3' : uno(['h1', 'h2', 'h2']), px, py, entre(-30, 30), entre(0.65, 1.05));
    }
  }
  return s;
}, 'xMinYMin meet');

const petaloLoto = (ancho, alto) =>
  `M0 0C${-ancho} ${-alto * 0.2} ${-ancho * 0.9} ${-alto * 0.72} 0 ${-alto}C${ancho * 0.9} ${-alto * 0.72} ${ancho} ${-alto * 0.2} 0 0Z`;

function loto(x, y, escala, apertura) {
  const petalo = (giro, ancho, alto, color) =>
    `<g transform="rotate(${n(giro * apertura)})"><path d="${petaloLoto(ancho, alto)}" fill="url(#${color})" stroke="#B05C82" stroke-width="1"/>` +
    `<path d="M0-8C-2 ${-alto * 0.4}-1 ${-alto * 0.62} 0 ${-alto * 0.82}" fill="none" stroke="#FBF7F4" stroke-width="1.4" stroke-opacity="0.75"/></g>`;
  return `<g transform="translate(${x} ${y}) scale(${escala})">` +
    petalo(-78, 20, 66, 'p3') + petalo(78, 20, 66, 'p3') + petalo(-48, 25, 82, 'p2') + petalo(48, 25, 82, 'p2') +
    petalo(0, 27, 96, 'p3') + petalo(-24, 24, 78, 'p1') + petalo(24, 24, 78, 'p1') +
    (apertura > 0.8 ? '<ellipse cy="-24" rx="16" ry="8" fill="#FFF1C9"/><ellipse cy="-27" rx="9" ry="5" fill="#E8C77E"/>' : petalo(0, 18, 60, 'p1')) +
    '</g>';
}
const nenufar = (x, y, r) =>
  `<g transform="translate(${x} ${y}) scale(1 0.3)"><path d="M0 0L${r} ${-r * 0.3}A${r * 1.04} ${r * 1.04} 0 1 1 ${r * 0.72} ${-r * 0.74}Z" fill="#6E9A88"/>` +
  `<path d="M0 0L${-r * 0.8} ${r * 0.3}M0 0L0 ${r * 0.85}M0 0L${-r * 0.6} ${-r * 0.6}M0 0L${r * 0.7} ${r * 0.45}" stroke="#A9C9B0" stroke-width="3" fill="none"/></g>`;
const coloresLoto = degradado('p1', [[0, '#FFF1F4'], [1, '#F4A6C0']]) + degradado('p2', [[0, '#F9C6D6'], [1, '#D9779F']]) +
  degradado('p3', [[0, '#F4A6C0'], [1, '#A85C90']]);

guardar('a/loto.svg', 260, 160, () =>
  `<defs>${coloresLoto}</defs>` +
  '<ellipse cx="130" cy="138" rx="124" ry="16" fill="#2E2048" fill-opacity="0.5"/>' +
  nenufar(58, 134, 52) + nenufar(204, 138, 44) + loto(130, 132, 1.22, 1) + nenufar(142, 148, 30), 'xMidYMax meet');

guardar('a/capullos.svg', 260, 118, () =>
  `<defs>${coloresLoto}</defs>` + nenufar(60, 92, 46) + nenufar(194, 96, 58) +
  '<path d="M52 92Q48 66 54 48M204 96Q212 74 204 62" stroke="#6E9A88" stroke-width="3" fill="none"/>' +
  loto(54, 56, 0.45, 0.18) + loto(204, 82, 0.55, 0.6), 'xMidYMax meet');

guardar('a/orilla.svg', 420, 110, () => {
  let s = `<defs>${degradado('or', [[0, '#7E9C86'], [0.5, '#4F6668'], [1, '#4A3566', 0]])}</defs>`;
  s += '<path d="M0 58C50 34 130 22 226 26C312 28 380 40 420 56C380 92 300 108 206 108C112 108 36 90 0 58Z" fill="url(#or)"/>';
  for (let i = 0; i < 90; i += 1) {
    const x = entre(14, 408);
    const y = 34 + Math.abs(x - 210) * 0.1 + entre(0, 30);
    s += `<path d="M${n(x)} ${n(y)}q${n(entre(-4, 4))} ${n(-entre(5, 11))} ${n(entre(-7, 7))} ${n(-entre(11, 20))}" stroke="${uno(['#BFDDBE', '#8FAE93', '#6E9A88'])}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  }
  for (const [x, h] of [[388, 64], [398, 48], [377, 40], [30, 46], [44, 32]]) {
    s += `<path d="M${x} ${62}q-3 ${-h / 2} 1 ${-h}" stroke="#8FAE93" stroke-width="2.4" fill="none"/><ellipse cx="${x + 1}" cy="${62 - h}" rx="3" ry="9" fill="#6B4A78"/>`;
  }
  for (let i = 0; i < 16; i += 1) s += usar('p', entre(70, 350), entre(34, 62), 0, entre(0.4, 0.8));
  return `<defs>${flor('p', '#F4A6C0', '#E8C77E')}</defs>` + s;
}, 'xMidYMid meet');

/* ───────────── B · Bosque de cerezos ───────────── */

const flores = flor('f1', '#FBD0DE', '#E8C77E') + flor('f2', '#F4A6C0', '#B05C82') + flor('f3', '#DC85A8', '#9A2F5C');

guardar('b/bosque.svg', 1200, 700, () => {
  let s = `<defs>${flores}${flor('l1', '#FCE4EC', '#FBF1E4')}${flor('l2', '#F7C9D8', '#FBE3EA')}${flor('l3', '#EDB4CB', '#F7C9D8')}</defs>`;
  s += loma(1200, 700, 470, 34, 9, '#D9ECD9', 1);
  /* Lejos: copas claras sobre troncos finos, abriendo ramas. */
  for (let x = 30; x < 1200; x += entre(105, 160)) {
    const y = entre(300, 370);
    s += rama([[x, 520], [x + 8, 450], [x - 8, 410], [x, y]], 14, 5, '#A58AA6');
    s += rama([[x, 440], [x - 14, 410], [x - 30, 400], [x - 46, y + 8]], 7, 2, '#A58AA6');
    s += rama([[x, 430], [x + 14, 400], [x + 30, 392], [x + 48, y + 16]], 7, 2, '#A58AA6');
    for (const [dx, dy] of [[0, -18], [-46, 6], [48, 14], [-12, 28]]) s += racimo(x + dx, y + dy, 42, 28, 24, ['l1', 'l2', 'l3'], [0.8, 1.6]);
  }
  s += loma(1200, 700, 530, 18, 7, '#CDE4C9', 2.4);
  /* Medio: dos troncos grandes en los bordes. */
  for (const [x, lado] of [[78, 1], [1122, -1]]) {
    s += rama([[x, 700], [x - 22 * lado, 520], [x + 26 * lado, 400], [x + 6 * lado, 250]], 50, 20, '#6E4C6E');
    s += rama([[x + 4 * lado, 380], [x + 40 * lado, 320], [x + 90 * lado, 300], [x + 140 * lado, 232]], 18, 4, '#6E4C6E');
    s += rama([[x + 6 * lado, 320], [x - 20 * lado, 260], [x - 30 * lado, 220], [x - 68 * lado, 190]], 16, 4, '#6E4C6E');
    s += rama([[x - 4 * lado, 640], [x - 8 * lado, 540], [x + 22 * lado, 430], [x + 10 * lado, 300]], 9, 3, '#8E6A8A');
    for (const [dx, dy] of [[6, 210], [90, 250], [142, 222], [-54, 188], [44, 170], [-20, 260]]) {
      s += racimo(x + dx * lado, dy + 4, 50, 34, 30, ['f1', 'f2', 'f3'], [0.8, 1.5]);
    }
  }
  return s;
}, 'xMidYMax slice');

guardar('b/rama.svg', 600, 320, () => {
  let s = `<defs>${flores}${hoja('h', '#8FAE93')}</defs>`;
  s += rama([[-20, 30], [130, 40], [220, 130], [430, 138]], 44, 10, '#5A3D5C');
  s += rama([[96, 56], [150, 30], [220, 40], [300, 16]], 18, 3, '#5A3D5C');
  s += rama([[210, 104], [240, 160], [300, 180], [330, 226]], 14, 3, '#5A3D5C');
  s += rama([[300, 134], [380, 100], [440, 104], [520, 76]], 12, 2, '#5A3D5C');
  s += rama([[0, 30], [120, 38], [220, 118], [420, 134]], 8, 2, '#8E6A8A');
  for (const [x, y, r] of [[40, 26, 56], [132, 42, 40], [226, 34, 38], [304, 20, 40], [330, 232, 30], [296, 174, 24], [440, 138, 46], [524, 74, 36], [386, 98, 26], [200, 128, 22]]) {
    for (let i = 0; i < 6; i += 1) s += usar('h', x + entre(-r, r), y + entre(-r / 2, r / 2), entre(0, 360), entre(0.8, 1.2));
    s += racimo(x, y, r, r * 0.62, Math.round(r * 0.75), ['f1', 'f2', 'f3'], [0.75, 1.35]);
  }
  for (let i = 0; i < 16; i += 1) s += usar(uno(['f1', 'f2']), entre(20, 560), entre(150, 310), entre(0, 360), entre(0.35, 0.65));
  return s;
}, 'xMinYMin meet');

guardar('b/suelo.svg', 1200, 240, () => {
  let s = `<defs>${flores}${degradado('su', [[0, '#BFDDBE'], [1, '#9FC4A4']])}</defs>`;
  s += loma(1200, 240, 66, 22, 8, 'url(#su)', 0.3);
  for (let i = 0; i < 70; i += 1) {
    s += `<ellipse cx="${n(entre(0, 1200))}" cy="${n(entre(80, 230))}" rx="${n(entre(14, 46))}" ry="${n(entre(3, 9))}" fill="${uno(['#E4F2DC', '#FBF1E4', '#D3EACB'])}"/>`;
  }
  for (let i = 0; i < 150; i += 1) {
    const y = entre(62, 232);
    s += `<g transform="translate(${n(entre(0, 1200))} ${n(y)}) scale(1 0.55)">${usar(uno(['f1', 'f2', 'f2', 'f3']), 0, 0, entre(0, 360), 0.3 + y / 420)}</g>`;
  }
  return s;
}, 'xMidYMin slice');

guardar('b/tocon.svg', 220, 90, () => {
  let s = `<defs>${degradado('to', [[0, '#8E6A7E'], [0.5, '#6E4C6E'], [1, '#4E3450']], false)}</defs>`;
  s += '<path d="M42 28C40 52 34 68 10 86C36 80 44 84 58 88C72 82 88 82 108 88C128 82 146 82 162 88C176 82 190 82 212 86C188 68 180 52 178 28Z" fill="url(#to)"/>';
  for (let x = 56; x < 168; x += entre(12, 24)) s += `<path d="M${n(x)} 40q${n(entre(-5, 5))} 18 ${n(entre(-4, 4))} ${n(entre(30, 40))}" stroke="#4E3450" stroke-width="2" fill="none"/>`;
  s += '<ellipse cx="110" cy="28" rx="68" ry="22" fill="#E9CDAE"/>';
  for (const [rx, ry] of [[52, 16], [34, 10], [17, 5]]) s += `<ellipse cx="${n(110 + entre(-3, 3))}" cy="28" rx="${rx}" ry="${ry}" fill="none" stroke="#B98F7A" stroke-width="2"/>`;
  return s + '<path d="M26 80q10-14 22-12q-4 12-22 12Z" fill="#8FAE93"/><path d="M196 80q-8-18-24-16q4 14 24 16Z" fill="#BFDDBE"/>';
}, 'xMidYMax meet');

/* ───────────── C · Túnel de glicinas ───────────── */

guardar('c/arcos.svg', 800, 1100, () => {
  const tonos = [
    ['#EADFF7', '#D6C3EE', '#C3AAE4'], ['#DDCBF2', '#C3A9E6', '#AB8FD6'], ['#CDB4EB', '#AE90D9', '#9678C6'],
    ['#BFA2E3', '#997ACA', '#8262B2'], ['#AE8FD6', '#8365B4', '#6A4C9A'],
  ];
  let s = `<defs>${degradado('luz', [[0, '#FFF6DC'], [1, '#FFF6DC', 0]])}`;
  tonos.forEach((t, i) => t.forEach((c, j) => { s += gota(`g${i}${j}`, c); }));
  s += `${gota('bl', '#FBF7F4')}${gota('ro', '#F4A6C0')}${hoja('h', '#8FAE93')}</defs>`;
  s += '<ellipse cx="400" cy="560" rx="150" ry="230" fill="#FFF6DC"/>';
  /* Cinco arcos, del más lejano y claro al más cercano y oscuro. */
  [[132, 260, 620, 0.55], [190, 360, 540, 0.7], [255, 460, 450, 0.85], [325, 570, 350, 1.05], [408, 700, 250, 1.3]].forEach(([rx, ry, cima, esc], i) => {
    const cy = cima + ry * 0.75;
    s += `<path d="M${n(400 - rx)} 1100V${n(cy)}C${n(400 - rx)} ${n(cima - ry * 0.12)} ${n(400 + rx)} ${n(cima - ry * 0.12)} ${n(400 + rx)} ${n(cy)}V1100" fill="none" stroke="#7A5A80" stroke-width="${n(5 + i * 3)}" stroke-opacity="0.75"/>`;
    const cuantos = 13 + i * 2;
    for (let k = 0; k <= cuantos; k += 1) {
      const a = Math.PI * (1 + k / cuantos);
      const x = 400 + Math.cos(a) * rx * entre(0.95, 1.08);
      const y = cy + Math.sin(a) * (ry * 0.84) * entre(0.95, 1.06);
      const colgante = entre(5, 10) * (k < 3 || k > cuantos - 3 ? 1.7 : 1);
      for (let h = 0; h < 2; h += 1) s += usar('h', x + entre(-20, 20) * esc, y + entre(-18, 6), entre(-70, 70), esc);
      for (let g = 0; g < colgante; g += 1) {
        const caida = g / colgante;
        const id = caida > 0.8 ? uno(['bl', 'ro', `g${i}0`]) : `g${i}${caida < 0.3 ? 2 : caida < 0.55 ? 1 : 0}`;
        for (const lado of [-1, 1]) {
          s += usar(id, x + lado * 6 * esc * (1 - caida) + entre(-3, 3), y + g * 10.5 * esc + entre(-3, 3), entre(-40, 40), esc * (1.25 - caida * 0.6));
        }
      }
    }
  });
  return s;
}, 'xMidYMid slice');

guardar('c/sendero.svg', 800, 220, () => {
  let s = `<defs>${degradado('se', [[0, '#FFF6DC'], [1, '#C9A9C8']])}${gota('p', '#B9A2DB')}${gota('q', '#FBF7F4')}</defs>`;
  s += '<path d="M0 220V60C130 40 280 34 340 12H460C520 34 670 40 800 60V220Z" fill="#A9C9A0"/>';
  s += '<path d="M370 12C384 80 300 140 170 220H630C500 140 416 80 430 12Z" fill="url(#se)"/>';
  for (let i = 0; i < 110; i += 1) {
    const y = entre(24, 214);
    s += usar(uno(['p', 'p', 'q']), entre(0, 800), y, entre(0, 360), 0.3 + y / 260);
  }
  return s;
}, 'xMidYMin slice');

/* ───────────── D · Colinas de jacarandá ───────────── */

function jacaranda(x, y, e, ids, tronco = '#4E3450') {
  let s = rama([[x, y], [x + 4 * e, y - 24 * e], [x - 6 * e, y - 40 * e], [x - 2 * e, y - 58 * e]], 9 * e, 4 * e, tronco);
  for (const [dx, dy] of [[-32, -76], [30, -80], [-6, -92], [14, -66]]) {
    s += rama([[x - 2 * e, y - 50 * e], [x + dx * 0.3 * e, y - 66 * e], [x + dx * 0.6 * e, y + (dy + 6) * e], [x + dx * e, y + dy * e]], 4 * e, 1.5 * e, tronco);
  }
  for (const [dx, dy, r] of [[-34, -80, 24], [32, -84, 26], [-6, -100, 28], [14, -72, 18], [-16, -66, 16]]) {
    s += racimo(x + dx * e, y + dy * e, r * e, r * 0.55 * e, Math.round(r * 0.9), ids, [0.55 * e, e]);
  }
  return s;
}

guardar('d/colinas.svg', 1200, 620, () => {
  let s = `<defs>${flor('j1', '#D9C3EE', '#E9DAF6')}${flor('j2', '#B9A2DB', '#D9C3EE')}${flor('j3', '#8E73C4', '#B9A2DB')}` +
    `${flor('r1', '#D2424A', '#E8C77E')}${flor('r2', '#B3202C', '#E8C77E')}${flor('r3', '#8E1B26', '#B3202C')}` +
    `${degradado('c1', [[0, '#C98BA8'], [1, '#A9709A']])}${degradado('c2', [[0, '#A06B93'], [1, '#835889']])}${degradado('c3', [[0, '#805478'], [1, '#6B4668']])}</defs>`;
  s += loma(1200, 620, 270, 46, 6, 'url(#c1)', 0.4);
  /* Baobabs al fondo: tronco ancho y copa rala. */
  for (const x of [190, 520, 1010]) {
    const y = entre(266, 286);
    s += `<path d="M${x - 15} ${n(y)}C${x - 8} ${n(y - 26)} ${x - 10} ${n(y - 44)} ${x - 6} ${n(y - 62)}H${x + 6}C${x + 10} ${n(y - 44)} ${x + 8} ${n(y - 26)} ${x + 15} ${n(y)}Z" fill="#8E5E84"/>`;
    for (const [dx, dy] of [[-30, -76], [-12, -88], [12, -86], [30, -74]]) {
      s += rama([[x, y - 58], [x + dx * 0.2, y - 72], [x + dx * 0.6, y - 70], [x + dx, y + dy]], 6, 2, '#8E5E84');
      s += `<ellipse cx="${x + dx}" cy="${n(y + dy - 2)}" rx="15" ry="6" fill="#8E5E84"/>`;
    }
  }
  s += loma(1200, 620, 345, 40, 7, 'url(#c2)', 2.6);
  for (const [x, y, e] of [[90, 356, 0.9], [330, 330, 0.7], [760, 348, 0.8], [1100, 352, 1]]) s += jacaranda(x, y, e, ['j1', 'j2', 'j3']);
  s += loma(1200, 620, 430, 34, 6, 'url(#c3)', 4.4);
  /* Un único flamboyán: ancho y aparasolado. */
  s += jacaranda(668, 424, 1.45, ['r1', 'r2', 'r3'], '#3F2846');
  s += jacaranda(236, 446, 1.1, ['j1', 'j2', 'j3']);
  s += loma(1200, 620, 520, 22, 9, '#56365A', 1.2);
  return s;
}, 'xMidYMax slice');

/* Loma con pasto: las puntas llegan al borde del reproductor y ahí terminan. */
guardar('d/pasto.svg', 600, 56, () => {
  let s = '';
  for (let x = 4; x < 596; x += entre(3, 7)) {
    const base = 24 + Math.pow((x - 300) / 300, 4) * 22;
    const h = entre(10, 22);
    const d = entre(-9, 9);
    s += `<path d="M${n(x - 3)} ${n(base + 6)}Q${n(x)} ${n(base - h * 0.6)} ${n(x + d)} ${n(base - h)}Q${n(x + 2)} ${n(base - h * 0.5)} ${n(x + 4)} ${n(base + 6)}Z" fill="${uno(['#56365A', '#6B4668', '#805478', '#4E3450'])}"/>`;
  }
  return s + '<path d="M0 52C20 34 90 26 180 25S420 22 510 27S590 38 600 52C430 58 170 58 0 52Z" fill="#56365A"/>';
}, 'xMidYMin slice');

/* ───────────── E · Árbol de la noche ───────────── */

guardar('e/arbol.svg', 800, 700, () => {
  let s = `<defs>${gota('c1', '#F9CBDA')}${gota('c2', '#E58FB4')}${gota('c3', '#9C5C9E')}${gota('c4', '#FFF1F4')}` +
    `${degradado('lob', [[0, '#F4A6C0', 0.9], [1, '#6E3E86', 0.95]])}${degradado('tr', [[0, '#8A5C92'], [1, '#E8C77E']])}</defs>`;
  /* Copa: el loto del amanecer, invertido y gigante. Siete lóbulos que cuelgan desde arriba. */
  const lobulos = [[-69, 284, 54], [69, 284, 54], [-46, 326, 62], [46, 326, 62], [-23, 330, 66], [23, 330, 66], [0, 308, 70]];
  for (const [giro, largo, ancho] of lobulos) {
    const d = petaloLoto(ancho, largo);
    s += `<g transform="translate(400 74) rotate(${180 + giro})"><path d="${d}" fill="url(#lob)" fill-opacity="0.7" stroke="#F4A6C0" stroke-width="2"/>`;
    for (let i = 0; i < 90; i += 1) {
      const u = Math.pow(azar(), 0.7);
      const medio = Math.sin(Math.PI * Math.min(0.97, u * 0.9 + 0.06)) * ancho * 0.8;
      const id = u > 0.82 ? uno(['c4', 'c1']) : u > 0.45 ? uno(['c1', 'c2', 'c2']) : uno(['c2', 'c3', 'c3']);
      s += usar(id, entre(-medio, medio), -u * largo * 0.97, entre(0, 360), entre(0.7, 1.9));
    }
    s += `<path d="M0-6C${n(entre(-6, 6))} ${-largo * 0.35} ${n(entre(-6, 6))} ${-largo * 0.6} 0 ${-largo * 0.82}" fill="none" stroke="#E8C77E" stroke-width="2.4" stroke-opacity="0.8"/></g>`;
  }
  s += racimo(400, 108, 140, 82, 190, ['c4', 'c1', 'c2'], [1, 2.1]);
  /* Tronco de hebras trenzadas. */
  for (let i = 0; i < 16; i += 1) {
    const x = 332 + i * 9;
    const cruz = 400 + (400 - x) * entre(0.5, 1);
    s += rama([[x + entre(-6, 6), 612], [cruz, 530], [x - entre(-20, 20), 430], [400 + (x - 400) * entre(0.3, 1.8), 210]], entre(9, 17), 3, i % 4 === 0 ? 'url(#tr)' : uno(['#5E3C72', '#74508A', '#4C2F60']));
  }
  /* Raíces que salen del suelo y llegan hacia cada red. */
  for (const fin of [20, 150, 280, 520, 650, 780]) {
    s += rama([[400 + (fin - 400) * 0.1, 590], [400 + (fin - 400) * 0.3, 640], [400 + (fin - 400) * 0.7, 610], [fin, entre(640, 690)]], 20, 2, '#74508A');
    s += rama([[400 + (fin - 400) * 0.1, 592], [400 + (fin - 400) * 0.34, 636], [400 + (fin - 400) * 0.68, 616], [fin, 660]], 3, 1, '#E8C77E');
  }
  /* Raíces aéreas del baniano. */
  for (let i = 0; i < 22; i += 1) {
    const x = entre(160, 640);
    if (Math.abs(x - 400) < 70) continue;
    s += `<path d="M${n(x)} ${n(entre(230, 330))}q${n(entre(-14, 14))} ${n(entre(60, 120))} ${n(entre(-8, 8))} ${n(entre(230, 330))}" fill="none" stroke="${uno(['#8A5C92', '#B77CA6', '#E8C77E'])}" stroke-width="${n(entre(1, 3))}" stroke-opacity="0.75"/>`;
  }
  return s;
}, 'xMidYMax meet');

guardar('e/orilla.svg', 1200, 340, () => {
  let s = `<defs>${degradado('ag', [[0, '#241B4C'], [0.25, '#1A1438'], [1, '#1A1438']])}</defs><rect y="26" width="1200" height="314" fill="url(#ag)"/>`;
  s += loma(1200, 40, 26, 8, 10, '#241B4C', 1);
  for (let i = 0; i < 90; i += 1) {
    const x = entre(0, 1140);
    const y = entre(40, 320);
    const cerca = Math.max(0, 1 - Math.abs(x + 30 - 600) / 420);
    const largo = entre(20, 80) * (0.6 + cerca);
    s += `<path d="M${n(x)} ${n(y)}q${n(largo / 2)} -2 ${n(largo)} 0q${n(-largo / 2)} 3 ${n(-largo)} 0Z" fill="${uno(['#5E3C82', '#F4A6C0', '#E8C77E', '#8E73C4'])}" fill-opacity="${n(0.18 + cerca * 0.45)}"/>`;
  }
  return s;
}, 'xMidYMin slice');

guardar('e/estrellas.svg', 800, 600, () => {
  let s = '';
  for (let i = 0; i < 90; i += 1) {
    s += `<circle cx="${n(entre(0, 800))}" cy="${n(Math.pow(azar(), 1.4) * 600)}" r="${n(entre(0.6, 1.9))}" fill="${uno(['#FBF7F4', '#FBF7F4', '#E8C77E', '#D8CDE8'])}" fill-opacity="${n(entre(0.45, 1))}"/>`;
  }
  return s;
}, 'xMidYMin slice');

/* ───────────── Iconos (trazo de la hebra, un solo grosor) ───────────── */
const simbolo = (id, cuerpo) => `<symbol id="${id}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${cuerpo}</symbol>`;
writeFileSync(`${ARTE}iconos.svg`, `<svg xmlns="http://www.w3.org/2000/svg">${[
  simbolo('menu', '<path d="M4 7c5-2 11-2 16 0M4 12h16M4 17c5 2 11 2 16 0"/>'),
  simbolo('cerrar', '<path d="M6 6c4 4 8 8 12 12M18 6c-4 4-8 8-12 12"/>'),
  simbolo('anterior', '<path d="M15 5c-3 3-6 5-8 7c2 2 5 4 8 7"/>'),
  simbolo('siguiente', '<path d="M9 5c3 3 6 5 8 7c-2 2-5 4-8 7"/>'),
  simbolo('ver', '<path d="M8 5c5 2 8 4 11 7c-3 3-6 5-11 7c-1-4-1-10 0-14Z"/>'),
  simbolo('pausa', '<path d="M9 5v14M15 5v14"/>'),
  simbolo('tiktok', '<path d="M13 4v11.5a3.5 3.500 0 1 1-3.500-3.500M13 4c.5 3 2.500 4.800 5.500 5"/>'),
  simbolo('instagram', '<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.500"/><path d="M16.5 7.5h.01"/>'),
  simbolo('youtube', '<path d="M4 8c0-1.500 1-2.500 2.500-2.700C10 5 14 5 17.500 5.300C19 5.500 20 6.500 20 8c.3 2.700.3 5.300 0 8c0 1.500-1 2.500-2.500 2.700c-3.500.3-7.500.3-11 0C5 18.500 4 17.500 4 16c-.3-2.700-.3-5.300 0-8ZM10 9l5 3l-5 3Z"/>'),
  simbolo('discord', '<path d="M5 6c2-1.300 4.500-2 7-2s5 .7 7 2c1.5 3 2 7 1.500 10c-1.500 1.200-3 2-4.500 2.400l-1.200-2M5 6c-1.500 3-2 7-1.500 10C5 17.200 6.500 18 8 18.400l1.200-2M7 15.500c3 1.400 7 1.400 10 0"/><path d="M9 11.500h.01M15 11.500h.01"/>'),
  simbolo('facebook', '<path d="M14 20v-7h3l.5-3H14V8c0-1.500.7-2.200 2.500-2H18V3.500c-4-.6-7 .8-7 4.500v2H8v3h3v7"/>'),
  simbolo('twitch', '<path d="M5 4h15v10l-4 4h-4l-3 3v-3H5ZM11 8v5M15.500 8v5"/>'),
  simbolo('kick', '<path d="M7 4v16M17 4c-2 4-5 7-10 8c5 1 8 4 10 8"/>'),
  simbolo('enlace', '<path d="M10 14c-2-2-2-4 0-6l3-3c2-2 4-2 6 0s2 4 0 6l-1.500 1.500M14 10c2 2 2 4 0 6l-3 3c-2 2-4 2-6 0s-2-4 0-6l1.500-1.500"/>'),
].join('')}</svg>\n`);

writeFileSync(fileURLToPath(new URL('../../../lotus-rose/imagenes/favicon.svg', import.meta.url)),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#1E1740"/><g transform="translate(32 49)">${
    [[-72, 26], [72, 26], [-40, 33], [40, 33], [0, 38]].map(([g, h]) => `<path d="${petaloLoto(h * 0.3, h)}" transform="rotate(${g})" fill="#F4A6C0" stroke="#FBF7F4" stroke-width="1.2"/>`).join('')
  }<circle cy="-4" r="4" fill="#E8C77E"/></g></svg>\n`);

/* ───────────── Marco de ramas de los videos y bordes de cada velo ───────────── */

guardar('c/marco.svg', 320, 90, () => {
  let s = `<defs>${gota('a', '#EADFF7')}${gota('b', '#B9A2DB')}${gota('c', '#8E73C4')}${hoja('h', '#8FAE93')}</defs>`;
  s += rama([[0, 66], [70, 6], [170, 22], [266, 44]], 11, 2, '#6E4C6E');
  s += rama([[320, 66], [250, 6], [150, 22], [54, 44]], 11, 2, '#6E4C6E');
  for (const [x, y, largo] of [[18, 48, 6], [46, 32, 4], [96, 22, 3], [160, 26, 2], [224, 22, 3], [274, 32, 4], [302, 48, 6]]) {
    for (let i = 0; i < 2; i += 1) s += usar('h', x + entre(-12, 12), y - 8, entre(-80, 80), 0.8);
    for (let g = 0; g < largo; g += 1) {
      for (const lado of [-1, 1]) s += usar(g < 2 ? 'c' : g < 4 ? 'b' : 'a', x + lado * (6 - g * 0.6), y + g * 8, entre(-30, 30), 1.1 - g * 0.09);
    }
  }
  return s;
}, 'xMidYMin meet');

/* Máscaras: solo importa la opacidad. El velo toma la forma del lugar, no la de una tarjeta. */
const BORDES = {
  b: 'M0 48V30C14 14 30 34 46 20C64 6 78 30 98 22C120 10 132 30 156 24C176 6 196 26 214 16C236 4 250 34 272 22C290 10 312 30 330 18C350 6 366 32 382 22L400 14V48Z',
  c: 'M0 48V38L150 8C170 2 230 2 250 8L400 38V48Z',
  d: 'M0 48V24C60 2 110 38 190 24C262 12 320 0 400 22V48Z',
  e: 'M0 48V42C90 40 120 4 200 4C280 4 310 40 400 42V48Z',
};
for (const [letra, camino] of Object.entries(BORDES)) {
  for (const [nombre, volteo] of [['velo-arriba', ''], ['velo-abajo', ' transform="translate(0 48) scale(1 -1)"']]) {
    guardar(`${letra}/${nombre}.svg`, 400, 48, () =>
      '<defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="48" gradientUnits="userSpaceOnUse">' +
      [[0, 0], [0.4, 0.55], [0.82, 1], [1, 1]].map(([o, a]) => `<stop offset="${o}" stop-color="#000" stop-opacity="${a}"/>`).join('') +
      '</linearGradient></defs>' +
      `<g${volteo}><path d="${camino}" fill="url(#v)"/></g>`, 'none');
  }
}
