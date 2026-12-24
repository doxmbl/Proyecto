/* Sirve lotus-rose/ con las cabeceras de su archivo _headers, como lo haría Cloudflare Pages. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('../../lotus-rose/', import.meta.url));
const PUERTO = Number(process.env.PUERTO || 4173);
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
};

function leerCabeceras() {
  const reglas = [];
  let actual = null;
  for (const linea of readFileSync(join(RAIZ, '_headers'), 'utf8').split('\n')) {
    if (!linea.trim() || linea.trim().startsWith('#')) continue;
    if (!/^\s/.test(linea)) {
      actual = { patron: new RegExp(`^${linea.trim().replace(/[.]/g, '\\.').replace(/\*/g, '.*')}$`), pares: [] };
      reglas.push(actual);
    } else if (actual) {
      const corte = linea.indexOf(':');
      actual.pares.push([linea.slice(0, corte).trim(), linea.slice(corte + 1).trim()]);
    }
  }
  return reglas;
}

const REGLAS = leerCabeceras();

createServer(async (pedido, respuesta) => {
  let ruta = decodeURIComponent(new URL(pedido.url, 'http://local').pathname);
  if (ruta.endsWith('/')) ruta += 'index.html';
  const archivo = normalize(join(RAIZ, ruta));
  const cabeceras = {};
  for (const { patron, pares } of REGLAS) if (patron.test(ruta)) for (const [n, v] of pares) cabeceras[n] = v;
  try {
    if (!archivo.startsWith(RAIZ.endsWith(sep) ? RAIZ : RAIZ + sep) || ruta === '/_headers') throw new Error('fuera');
    const cuerpo = await readFile(archivo);
    respuesta.writeHead(200, { 'Content-Type': TIPOS[extname(archivo)] || 'application/octet-stream', ...cabeceras });
    respuesta.end(cuerpo);
  } catch {
    const cuerpo = await readFile(join(RAIZ, '404.html')).catch(() => 'No encontrado');
    respuesta.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8', ...cabeceras });
    respuesta.end(cuerpo);
  }
}).listen(PUERTO, '127.0.0.1', () => console.log(`http://127.0.0.1:${PUERTO}/`));
