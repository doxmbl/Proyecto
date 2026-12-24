/*
  Genera el arte que va en SVG (montes, pasto, estrellas, iconos y bordes de los velos) en
  lotus-rose/arte/. Las pinturas de la base salen de hornear-base.mjs. No se publica.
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

const petaloLoto = (ancho, alto) =>
  `M0 0C${-ancho} ${-alto * 0.2} ${-ancho * 0.9} ${-alto * 0.72} 0 ${-alto}C${ancho * 0.9} ${-alto * 0.72} ${ancho} ${-alto * 0.2} 0 0Z`;

/*
  En pantallas anchas la franja del cielo es baja: cadena propia, de lomas largas y suaves en tres
  planos, para que por encima se vea amanecer.
*/
guardar('a/montes-ancho.svg', 1600, 170, () => {
  let s = `<defs>${degradado('n0', [[0, '#C7A2C6'], [1, '#B58BB2']])}${degradado('n1', [[0, '#B58DB4'], [1, '#8D6E9E']])}${degradado('n2', [[0, '#8F6C98'], [1, '#5E4578']])}</defs>`;
  s += '<path d="M0 170V116C120 108 190 78 300 74C420 70 470 112 600 110C720 108 800 60 930 50C1050 42 1120 92 1240 96C1370 100 1450 72 1600 84V170Z" fill="url(#n0)"/>';
  s += '<path d="M0 170V96C90 92 160 118 270 122C400 126 480 96 610 98C760 100 830 130 980 128C1130 126 1200 100 1330 104C1450 108 1520 122 1600 112V170Z" fill="url(#n1)"/>';
  s += '<path d="M0 170V134C130 122 240 142 390 140C560 138 640 126 800 134C960 142 1090 144 1240 134C1400 124 1500 140 1600 136V170Z" fill="url(#n2)"/>';
  /* Arboleda por grupos, no en fila. */
  for (let x = 6; x < 1600; x += entre(8, 22) + (azar() < 0.13 ? entre(40, 120) : 0)) {
    const h = entre(8, 24);
    s += `<path d="M${n(x)} 164C${n(x - h * 0.4)} ${n(164 - h * 0.3)} ${n(x - h * 0.15)} ${n(164 - h)} ${n(x)} ${n(164 - h * 1.2)}C${n(x + h * 0.15)} ${n(164 - h)} ${n(x + h * 0.4)} ${n(164 - h * 0.3)} ${n(x)} 164Z" fill="${uno(['#5A4376', '#654C80', '#4F3A6B'])}"/>`;
  }
  return s + '<rect y="156" width="1600" height="14" fill="#4A3566"/>';
}, 'xMidYMax slice');

/* Pasto al pie del reproductor: las puntas llegan a su borde sin pisarlo y la raíz se pierde en la bruma. */
guardar('d/pasto.svg', 600, 56, () => {
  const tonos = ['#56365A', '#6B4668', '#805478', '#4E3450', '#A8687C'];
  let s = `<defs>${tonos.map((c, i) => `<linearGradient id="t${i}" gradientUnits="userSpaceOnUse" x1="0" y1="2" x2="0" y2="54"><stop offset="0" stop-color="${c}"/><stop offset="0.5" stop-color="${c}" stop-opacity="0.9"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>`).join('')}</defs>`;
  for (let mata = 0; mata < 120; mata += 1) {
    const cx = 6 + mata * 4.94 + entre(-5, 5);
    const orilla = Math.min(1, Math.min(cx, 600 - cx) / 90); // hacia los lados, más baja
    const alto = entre(14, 38) * (0.5 + 0.5 * orilla);
    for (let i = 0; i < 6; i += 1) {
      const x = cx + entre(-8, 8);
      const h = alto * entre(0.55, 1);
      const d = entre(-0.5, 0.35) * h;
      const pie = 54;
      const punta = 44 - h;
      s += `<path d="M${n(x - 1.8)} ${pie}Q${n(x - 0.6)} ${n(punta + h * 0.5)} ${n(x + d)} ${n(punta)}Q${n(x + 1.4)} ${n(punta + h * 0.55)} ${n(x + 1.8)} ${pie}Z" fill="url(#t${Math.floor(entre(0, 4.4))})"/>`;
    }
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

/* Máscaras: solo importa la opacidad. El velo toma la forma del lugar, no la de una tarjeta. */
const BORDES = {
  b: 'M0 48V30C14 14 30 34 46 20C64 6 78 30 98 22C120 10 132 30 156 24C176 6 196 26 214 16C236 4 250 34 272 22C290 10 312 30 330 18C350 6 366 32 382 22L400 14V48Z',
  c: 'M0 48V40C70 38 110 6 200 4C290 6 330 38 400 40V48Z',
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
