// Escribe en cada página los <link rel="modulepreload"> de todos sus módulos, entre <!-- precargas --> y <!-- /precargas -->.
// Así el navegador pide todos los .js a la vez en lugar de descubrirlos uno detrás de otro.
// En index.html (login) agrega además <link rel="prefetch"> de lo que Láser necesita y el login no: después de ingresar,
// Láser ya lo tiene en caché.
// Uso: npm run precargas   (una prueba e2e avisa si quedó desactualizado)
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grafo, entradaDe } from './grafo-modulos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PAGINAS = ['index.html', 'pages/laser.html', 'pages/ventas.html', 'pages/stock.html', 'pages/caja.html', 'pages/ajustes.html'];
const BLOQUE = /([ \t]*)<!-- precargas -->[\s\S]*?<!-- \/precargas -->/;

const relativo = (desdeHtml, archivo) => path.relative(path.dirname(desdeHtml), archivo).split(path.sep).join('/');

/** Contenido esperado del bloque de precargas de una página. */
export function bloqueDe(archivoHtml) {
  const html = readFileSync(archivoHtml, 'utf8');
  const entrada = entradaDe(html, archivoHtml);
  const propios = grafo(entrada);
  const lineas = propios.filter((f) => f !== entrada).map((f) => `<link rel="modulepreload" href="${relativo(archivoHtml, f)}">`);
  if (path.basename(archivoHtml) === 'index.html') {
    const laser = grafo(path.join(RAIZ, 'js', 'laser.js')).filter((f) => !propios.includes(f));
    lineas.push(...laser.map((f) => `<link rel="prefetch" href="${relativo(archivoHtml, f)}">`));
  }
  return ['<!-- precargas -->', ...lineas, '<!-- /precargas -->'];
}

export function actualizar(archivoHtml, { escribir = true } = {}) {
  const html = readFileSync(archivoHtml, 'utf8');
  if (!BLOQUE.test(html)) throw new Error(`${archivoHtml}: falta el bloque <!-- precargas --> … <!-- /precargas -->`);
  const nuevo = html.replace(BLOQUE, (_, sangria) => bloqueDe(archivoHtml).map((l) => sangria + l).join('\n'));
  if (escribir && nuevo !== html) writeFileSync(archivoHtml, nuevo);
  return nuevo === html;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const p of PAGINAS) console.log(`${actualizar(path.join(RAIZ, p)) ? 'sin cambios' : 'actualizado'}  ${p}`);
}
