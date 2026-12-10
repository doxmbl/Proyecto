// Arma dist/ con solo los archivos públicos del sitio (sin pruebas, SQL ni documentos) y les pone versión:
// cada .js, .css y fuente se pide como «archivo?v=<huella del contenido>». Así pueden quedar en caché un año
// (ver _headers) y, cuando algo cambia, cambia su huella y el navegador baja la versión nueva.
// La huella de un módulo incluye las de lo que importa: si cambia ui.js, cambian también quienes lo importan.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';

const DIST = path.resolve('dist');
rmSync(DIST, { recursive: true, force: true });
mkdirSync(DIST);
for (const ruta of ['index.html', '_headers', 'pages', 'css', 'js', 'fuentes']) cpSync(ruta, path.join(DIST, ruta), { recursive: true });

const archivos = (dir) => readdirSync(dir).flatMap((n) => {
  const f = path.join(dir, n);
  return statSync(f).isDirectory() ? archivos(f) : [f];
});
const huellaDe = (contenido) => crypto.createHash('sha256').update(contenido).digest('hex').slice(0, 10);
const huellas = new Map(); // ruta absoluta → huella del contenido final

// 1. Fuentes: su huella es la del archivo.
for (const f of archivos(path.join(DIST, 'fuentes'))) huellas.set(f, huellaDe(readFileSync(f)));

/** Reemplaza cada referencia relativa (que `patron` captura en el grupo 2) por la misma con ?v=huella. */
function versionar(contenido, desde, patron) {
  return contenido.replace(patron, (todo, antes, ref, despues) => {
    const destino = path.resolve(path.dirname(desde), ref);
    const huella = huellas.get(destino);
    if (!huella) throw new Error(`${path.relative(DIST, desde)}: no se conoce la huella de ${ref}`);
    return `${antes}${ref}?v=${huella}${despues}`;
  });
}

// 2. CSS: versiona sus url(...) y calcula su huella.
for (const f of archivos(path.join(DIST, 'css'))) {
  const css = versionar(readFileSync(f, 'utf8'), f, /(url\(["']?)(\.{1,2}\/[^"')?]+)(["']?\))/g);
  writeFileSync(f, css);
  huellas.set(f, huellaDe(css));
}

// 3. JS: de las hojas hacia arriba (cada módulo después de lo que importa).
const IMPORT = /((?:^|[;\n])\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s*)?['"])(\.{1,2}\/[^'"?]+)(['"])/g;
// import('./x.js') con una ruta fija: módulos que se cargan solo cuando se necesitan (p. ej. js/pdf.js).
const IMPORT_DINAMICO = /(\bimport\(\s*['"])(\.{1,2}\/[^'"?]+)(['"]\s*\))/g;
const listos = new Set();
function procesar(f, cadena = []) {
  if (listos.has(f)) return;
  if (cadena.includes(f)) throw new Error(`Importación circular: ${[...cadena, f].map((x) => path.relative(DIST, x)).join(' → ')}`);
  const codigo = readFileSync(f, 'utf8');
  for (const patron of [IMPORT, IMPORT_DINAMICO]) {
    for (const [, , ref] of codigo.matchAll(patron)) procesar(path.resolve(path.dirname(f), ref), [...cadena, f]);
  }
  const final = versionar(versionar(codigo, f, IMPORT), f, IMPORT_DINAMICO);
  writeFileSync(f, final);
  huellas.set(f, huellaDe(final));
  listos.add(f);
}
for (const f of archivos(path.join(DIST, 'js'))) if (f.endsWith('.js')) procesar(f);

// 4. HTML: hojas de estilo, módulos, precargas y la fuente precargada.
const HTML_REF = /((?:src|href)=")(\.{0,2}\/?(?:js|css|fuentes)\/[^"?]+)(")/g;
for (const f of [path.join(DIST, 'index.html'), ...archivos(path.join(DIST, 'pages'))]) {
  writeFileSync(f, versionar(readFileSync(f, 'utf8'), f, HTML_REF));
}

console.log(`dist/ listo: ${huellas.size} archivos con versión`);
