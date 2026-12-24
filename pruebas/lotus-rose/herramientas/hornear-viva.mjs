/*
  Hornea la "pintura viva": cada paisaje, separado en las piezas que se mueven por su cuenta (cada
  mata de una copa, cada racimo, cada nube, cada animal). No se publica.

  Las escenas 3D de las que salen están en ../estudio/ (una copia congelada de la página con three.js).
  Se sirven desde aquí mismo; la web publicada ya no las lleva.

  Desde la raíz del repositorio, con el servidor de pruebas encendido:
    node pruebas/lotus-rose/herramientas/hornear-viva.mjs [a b c d e animales vereda]
  Escribe arte/<letra>/*.webp, css/cuadros.css y los bloques <!-- cuadro:x --> de index.html.
*/
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { existsSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { usar } from '../datos/variantes.mjs';
import { prepararPagina, partir, sacarAnimales, pintarVereda } from './estudio-pagina.mjs';

const WEB = fileURLToPath(new URL('../../../lotus-rose/', import.meta.url));
const ESTUDIO = fileURLToPath(new URL('../estudio/', import.meta.url));
const FICHA = fileURLToPath(new URL('./cuadros.json', import.meta.url));
const tramo = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

const VERSIONES = {
  movil: { ancho: 380, alto: 760, escala: 1.6, media: '(max-aspect-ratio: 9/10) and (max-width: 599px)' },
  tableta: { ancho: 800, alto: 1040, escala: 1, media: '(max-aspect-ratio: 9/10)' },
  ancha: { ancho: 1440, alto: 860, escala: 1, media: '' },
};

/*
  Planos de atrás adelante. `planos`: qué mallas lleva (renderOrder). `k`: en cuántas matas se parte.
  `clase`: cómo se mueve (css/movimiento.css). `cuelga`: se parte a lo ancho, como lo que cuelga.
  `arbol`: a qué árbol pertenece, para sacudirlo. `hondo`: cuánto se mueve al bajar (0, lejos).
*/
const CUADROS = {
  b: { modulo: 'clima-b', fabrica: 'crearCerezos', t: 0.28, planos: [
    { hondo: 0.1, piezas: [{ id: 'fondo', planos: [0, 1, 2, 3], q: 62 }] },
    { hondo: 0.3, piezas: [
      { id: 'troncos', planos: [4], q: 60 },
      { id: 'cerezo', planos: [5], k: 5, clase: 'mata', arbol: 'cerezo' },
    ] },
    { hondo: 0.45, piezas: [{ id: 'suelo', planos: [6, 7, 9], q: 62 }], hueco: 'conejo' },
    { hondo: 0.7, piezas: [
      { id: 'roble', planos: [10], q: 60 },
      { grupo: 'rama', arbol: 'rama', piezas: [
        { id: 'rama', planos: [11, 13], q: 62 },
        { id: 'flor', planos: [12], k: 7, clase: 'mata', arbol: 'rama' },
      ], hueco: 'pajaros' },
    ], hueco: 'ardilla' },
  ] },
  c: { modulo: 'clima-c', fabrica: 'crearGlicinas', t: 0.5, planos: [
    { hondo: 0, piezas: [{ id: 'fondo', planos: [0, 1], q: 55 }] },
    { hondo: 0.1, zoom: 0.03, piezas: [{ id: 'lejos', planos: tramo(2, 7), q: 60 }] },
    { hondo: 0.1, zoom: 0.07, piezas: [{ id: 'arco4', planos: [8, 9], clase: 'cuelga-suave', q: 60 }] },
    { hondo: 0.1, zoom: 0.13, piezas: [
      { id: 'arco5', planos: [10], q: 58 },
      { id: 'racimo5', planos: [11], k: 3, cuelga: true, clase: 'racimo', arbol: 'glicina' },
    ] },
    { hondo: 0.1, piezas: [{ id: 'rayos', planos: [20], clase: 'rayos', q: 50 }] },
    { hondo: 0.1, zoom: 0.22, piezas: [
      { id: 'arco6', planos: [12], q: 58 },
      { id: 'racimo6', planos: [13], k: 5, cuelga: true, clase: 'racimo', arbol: 'glicina' },
    ], hueco: 'zorro' },
    { hondo: 0.1, zoom: 0.34, piezas: [
      { id: 'arco7', planos: [14], q: 56 },
      { id: 'racimo7', planos: [15], k: 4, cuelga: true, clase: 'racimo', arbol: 'glicina', q: 55 },
    ], hueco: 'abejas' },
  ] },
  d: { modulo: 'clima-d', fabrica: 'crearColinas', t: 0.7, planos: [
    { hondo: 0, piezas: [{ id: 'sol', planos: [0], clase: 'sol', q: 60 }] },
    { hondo: 0.05, piezas: [{ id: 'nubes', planos: [1], k: 3, clase: 'nube', q: 58 }] },
    { hondo: 0.15, piezas: [{ id: 'fondo', planos: [2, 3, 4, 5], q: 60 }] },
    { hondo: 0.4, piezas: [
      { id: 'troncos', planos: [7], q: 60 },
      { id: 'loma', planos: [8, 9], q: 55 },
      { id: 'jacaranda', planos: [10], k: 5, clase: 'mata', arbol: 'jacaranda' },
      { id: 'flamboyan', planos: [11], k: 4, clase: 'mata', arbol: 'flamboyan' },
    ], hueco: 'ciervos' },
    { hondo: 0.8, piezas: [{ id: 'cerca', planos: [12, 20], q: 55 }] },
  ] },
  e: { modulo: 'clima-e', fabrica: 'crearArbol', t: 1, planos: [
    { hondo: 0.05, piezas: [{ id: 'aurora', planos: [1], k: 4, cuelga: true, clase: 'cortina-luz', q: 55 }] },
    { hondo: 0.15, piezas: [{ id: 'fondo', planos: [3, 4], q: 58 }, { id: 'halo', planos: [5], clase: 'halo', q: 50, reducir: 0.4 }] },
    { hondo: 0.35, piezas: [
      { id: 'agua', planos: [6, 7, 21], q: 58 },
      { id: 'reflejo', planos: [8, 9, 10, 11], clase: 'reflejo', q: 45 },
      { id: 'hilos', planos: [12, 19], k: 3, cuelga: true, clase: 'racimo', arbol: 'noche', q: 55 },
      { id: 'dentro', planos: [13], q: 50 },
      { id: 'tronco', planos: [14, 16], q: 62 },
      { id: 'savia', planos: [15, 17], clase: 'savia', q: 60 },
      { id: 'copa', planos: [18], k: 8, clase: 'mata', arbol: 'noche', q: 60 },
    ] },
    { hondo: 0.8, piezas: [{ id: 'pasto', planos: [22], q: 50 }] },
  ] },
};

const pedidas = process.argv.slice(2);
const toca = (nombre) => !pedidas.length || pedidas.includes(nombre);
const ficha = existsSync(FICHA) ? JSON.parse(readFileSync(FICHA, 'utf8')) : {};
let total = 0;

/* PNG desde la página; el WebP final lo hace Pillow, que comprime mejor la transparencia. */
function guardar(ruta, dato, q = 60) {
  const png = `${WEB}arte/${ruta}.tmp.png`;
  writeFileSync(png, Buffer.from(dato.split(',')[1], 'base64'));
  const bytes = Number(execFileSync('python3', ['-c', `
import sys, os
from PIL import Image
Image.open(sys.argv[1]).convert('RGBA').save(sys.argv[2], 'WEBP', quality=int(sys.argv[3]), alpha_quality=72, method=6)
print(os.path.getsize(sys.argv[2]), end='')`, png, `${WEB}arte/${ruta}`, String(q)]));
  rmSync(png);
  total += bytes;
  return bytes;
}

const navegador = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--no-proxy-server'] });
const TIPOS = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
async function abrir({ ancho, alto }, densidad = 1) {
  const pagina = await navegador.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: densidad });
  /* Primero el estudio; lo que no esté ahí (fuentes, three) sale de la web. */
  await pagina.route('**/*', (r) => {
    let camino = new URL(r.request().url()).pathname;
    if (camino.endsWith('/')) camino += 'index.html';
    const local = ESTUDIO + camino.slice(1);
    if (!existsSync(local)) return r.fallback();
    return r.fulfill({ contentType: TIPOS[extname(local)] || 'application/octet-stream', body: readFileSync(local) });
  });
  await usar(pagina, (d) => d);
  await pagina.goto('http://127.0.0.1:4173/?calidad=base', { waitUntil: 'load' });
  await pagina.evaluate(prepararPagina);
  await pagina.evaluate(`window.partir = ${partir.toString()}`);
  return pagina;
}

const limpiar = (letra, nombres) => {
  readdirSync(`${WEB}arte/${letra}`).filter((n) => nombres.some((x) => new RegExp(`^${x}(-|\\.)`).test(n))).forEach((n) => rmSync(`${WEB}arte/${letra}/${n}`));
};
const hojear = (planos, hacer) => planos.forEach((p) => p.piezas.forEach((x) => (x.grupo ? x.piezas.forEach(hacer) : hacer(x))));

/* ───── A: el lago se compone con piezas sueltas ───── */
if (toca('a')) {
  const LAGO = { modulo: 'lago', fabrica: 'crearLago', t: 0.055, sinTexto: true };
  ficha.a = {};
  for (const [nombre, version] of [['movil', VERSIONES.movil], ['ancha', VERSIONES.ancha]]) {
    const pagina = await abrir(version);
    await pagina.evaluate((o) => window.montarEscena(o), { ...LAGO, escala: version.escala });
    const agua = await pagina.evaluate(() => window.hornear({ planos: [0], recorte: window.cajaDe('.lago__agua') }));
    console.log('a/agua', nombre, guardar(`a/agua-${nombre}.webp`, agua, 58));
    if (nombre === 'ancha') {
      const luz = (planos) => pagina.evaluate((p) => {
        const { y } = window.cajaDe('.lago__agua');
        return window.hornear({ planos: p, recorte: { x: 0, y: y - 150, w: window.innerWidth, h: 330 }, reducir: 0.5 });
      }, planos);
      console.log('a/luz', guardar('a/luz.webp', await luz([1]), 50), guardar('a/bruma.webp', await luz([2]), 50));
    }
    await pagina.close();
  }
  const pagina = await abrir(VERSIONES.ancha, 2);
  await pagina.evaluate((o) => window.montarEscena(o), { ...LAGO, escala: 2 });
  limpiar('a', ['sauce', 'cortina', 'tronco']);
  const pintar = (planos) => pagina.evaluate((p) => window.hornear({ planos: p, recorte: window.cajaDe('.lago__sauce'), reducir: 0.72 }), planos);
  const trozos = [
    ...(await pagina.evaluate((o) => window.partir(o), { dato: await pintar([11]), k: 1 })).map((x) => ({ ...x, id: 'tronco' })),
    ...(await pagina.evaluate((o) => window.partir(o), { dato: await pintar([12, 13]), k: 5, cuelga: true, borde: 26 })).map((x, i) => ({ ...x, id: `cortina${i}` })),
  ];
  trozos.forEach(({ dato, caja, id }) => { ficha.a[id] = caja; console.log('a/', id, guardar(`a/${id}.webp`, dato, 56)); });
  await pagina.close();
}

/* ───── B a E ───── */
for (const [letra, { modulo, fabrica, t, planos }] of Object.entries(CUADROS)) {
  if (!toca(letra)) continue;
  ficha[letra] = {};
  const nombres = [];
  hojear(planos, (x) => nombres.push(x.id));
  limpiar(letra, nombres.map((n) => `${n}\\d*`));
  for (const [nombre, version] of Object.entries(VERSIONES)) {
    const pagina = await abrir(version);
    await pagina.evaluate((o) => window.montarEscena(o), { modulo, fabrica, t, escala: version.escala });
    const lista = [];
    hojear(planos, (x) => lista.push(x));
    const antes = total;
    for (const pieza of lista) {
      const dato = await pagina.evaluate((o) => window.hornear(o), { planos: pieza.planos });
      const trozos = await pagina.evaluate((o) => window.partir(o), { dato, k: pieza.k || 1, cuelga: pieza.cuelga, borde: 20 * version.escala, reducir: pieza.reducir });
      trozos.forEach(({ dato: d, caja }, i) => {
        const id = pieza.k ? `${pieza.id}${i}` : pieza.id;
        (ficha[letra][id] = ficha[letra][id] || {})[nombre] = caja;
        guardar(`${letra}/${id}-${nombre}.webp`, d, pieza.q || 58);
      });
    }
    console.log(letra, nombre, `${((total - antes) / 1024).toFixed(0)} KB`);
    await pagina.close();
  }
}

if (toca('animales')) {
  for (const [modulo, fabrica] of [['clima-b', 'crearCerezos'], ['clima-c', 'crearGlicinas'], ['clima-d', 'crearColinas']]) {
    const pagina = await abrir(VERSIONES.movil);
    await pagina.evaluate((o) => window.montarEscena(o), { modulo, fabrica, t: 0.5, escala: 1 });
    Object.entries(await pagina.evaluate(sacarAnimales, modulo)).forEach(([n, d]) => console.log('vida/', n, guardar(`vida/${n}.webp`, d, 66)));
    await pagina.close();
  }
}
if (toca('vereda')) {
  const pagina = await abrir(VERSIONES.ancha);
  Object.entries(await pagina.evaluate(pintarVereda)).forEach(([n, d]) => console.log('vereda/', n, guardar(`vereda/${n}.webp`, d, 58)));
  await pagina.close();
}
await navegador.close();
writeFileSync(FICHA, `${JSON.stringify(ficha, null, 1)}\n`);

/* ───── Posiciones y marcado ───── */
const pct = (v) => `${Math.round(v * 10000) / 100}%`;
const regla = (letra, id, c) => `.p-${letra}-${id} { left: ${pct(c.x)}; top: ${pct(c.y)}; width: ${pct(c.w)}; height: ${pct(c.h)}; }`;
const bloque = (nombre) => zonas(nombre).concat(Object.entries(ficha).filter(([l]) => l !== 'a').flatMap(([letra, piezas]) =>
  Object.entries(piezas).map(([id, porVersion]) => (porVersion[nombre] ? regla(letra, id, porVersion[nombre]) : `.p-${letra}-${id} { display: none; }`))));
const dentro = (lineas) => lineas.map((l) => `  ${l}`).join('\n');
/* Cada árbol: su especie (qué suelta), qué pétalo del loto guarda y cómo se nombra en voz alta. */
const ARBOLES = {
  b: { rama: ['cerezo', 1, 'Sacudir la rama del cerezo'], cerezo: ['cerezo', 1, 'Sacudir los cerezos del fondo'] },
  c: { glicina: ['glicina', 2, 'Sacudir las glicinas'] },
  d: { jacaranda: ['jacaranda', 3, 'Sacudir el jacarandá'], flamboyan: ['flamboyan', 3, 'Sacudir el flamboyán'] },
  e: { noche: ['noche', 4, 'Sacudir el árbol de la noche'] },
};
/* La zona de toque de un árbol: la caja que envuelve todas sus matas. */
function zonaDe(letra, arbol, version) {
  const ids = [];
  const mirar = (x) => { if (x.arbol === arbol && x.k && !(letra === 'c' && x.id === 'racimo5')) ids.push(...piezasDe(letra, x)); };
  CUADROS[letra].planos.forEach((p) => p.piezas.forEach((x) => (x.grupo ? x.piezas.forEach(mirar) : mirar(x))));
  const cajas = ids.map((id) => ficha[letra][id][version]).filter(Boolean);
  const x = Math.min(...cajas.map((c) => c.x));
  const y = Math.min(...cajas.map((c) => c.y));
  return { x, y, w: Math.max(...cajas.map((c) => c.x + c.w)) - x, h: Math.max(...cajas.map((c) => c.y + c.h)) - y };
}
const zonas = (version) => Object.entries(ARBOLES).flatMap(([letra, suyos]) => (ficha[letra] ? Object.keys(suyos).map((arbol) => {
  const c = zonaDe(letra, arbol, version);
  return `.z-${letra}-${arbol} { left: ${pct(c.x)}; top: ${pct(c.y)}; width: ${pct(c.w)}; height: ${pct(c.h)}; }`;
}) : []));

function imagen(letra, id, clase, arbol) {
  const v = ficha[letra][id];
  const uno = v.ancha || v.tableta || v.movil;
  const fuente = (n) => (v[n] ? `<source media="${VERSIONES[n].media}" srcset="arte/${letra}/${id}-${n}.webp">` : '');
  const clases = ['pieza', clase, `p-${letra}-${id}`].filter(Boolean).join(' ');
  return `<div class="${clases}"${arbol ? ` data-de="${arbol}"` : ''}><picture>${fuente('movil')}${fuente('tableta')}<img src="arte/${letra}/${id}-${v.ancha ? 'ancha' : 'tableta'}.webp" width="${uno.px}" height="${uno.py}" alt="" loading="lazy" decoding="async"></picture></div>`;
}
function piezasDe(letra, x) {
  return Object.keys(ficha[letra]).filter((id) => (x.k ? new RegExp(`^${x.id}\\d+$`).test(id) : id === x.id));
}
function marcado(letra) {
  const salida = [];
  CUADROS[letra].planos.forEach((p) => {
    salida.push(`<div class="plano" data-hondo="${p.hondo}"${p.zoom ? ` data-zoom="${p.zoom}"` : ''}>`);
    p.piezas.forEach((x) => {
      if (!x.grupo) { piezasDe(letra, x).forEach((id) => salida.push(`  ${imagen(letra, id, x.clase, x.arbol)}`)); return; }
      salida.push(`  <div class="grupo grupo--${x.grupo}" data-de="${x.arbol}"><div class="grupo__vaiven">`);
      x.piezas.forEach((y) => piezasDe(letra, y).forEach((id) => salida.push(`    ${imagen(letra, id, y.clase, y.arbol)}`)));
      if (x.hueco) salida.push(`    <div data-vida="${x.hueco}"></div>`);
      salida.push('  </div></div>');
    });
    if (p.hueco) salida.push(`  <div data-vida="${p.hueco}"></div>`);
    salida.push('</div>');
  });
  Object.entries(ARBOLES[letra]).forEach(([arbol, [tipo, petalo, nombre]]) => {
    salida.push(`<button class="arbol z-${letra}-${arbol}" type="button" data-arbol="${arbol}" data-petalo="${petalo}" data-tipo="${tipo}" aria-label="${nombre}"><span class="senal" aria-hidden="true"><i></i><b>Toca el árbol</b></span></button>`);
  });
  return salida.map((l) => `          ${l}`).join('\n');
}
writeFileSync(`${WEB}css/cuadros.css`, `/* Generado por pruebas/lotus-rose/herramientas/hornear-viva.mjs: dónde va cada pieza en su paisaje. No editar a mano. */
${Object.entries(ficha.a || {}).map(([id, c]) => regla('a', id, c)).join('\n')}
${bloque('ancha').join('\n')}
@media ${VERSIONES.tableta.media} {
${dentro(bloque('tableta'))}
}
@media ${VERSIONES.movil.media} {
${dentro(bloque('movil'))}
}
`);

let html = readFileSync(`${WEB}index.html`, 'utf8');
Object.keys(CUADROS).forEach((letra) => {
  if (!ficha[letra]) return;
  const marca = new RegExp(`(<!-- cuadro:${letra}[^>]*-->)[\\s\\S]*?( *<!-- /cuadro:${letra} -->)`);
  html = html.replace(marca, (_, abre, cierra) => `${abre}\n${marcado(letra)}\n${cierra}`);
});
writeFileSync(`${WEB}index.html`, html);
console.log('total de esta tanda', (total / 1024).toFixed(0), 'KB');
