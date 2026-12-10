// Grafo de módulos ES del sitio: qué archivos .js importa cada página (directa o indirectamente).
// Lo usan scripts/precargas.mjs (modulepreload en el HTML), scripts/armar-dist.mjs (versiones ?v=) y las pruebas.
import { readFileSync } from 'node:fs';
import path from 'node:path';

// import … from './x.js'   ·   export … from './x.js'   ·   import './x.js'
const IMPORTACION = /(?:^|[;\n])\s*(?:import|export)\s+(?:[^'";]*?\sfrom\s*)?['"](\.{1,2}\/[^'"]+)['"]/g;

/** Especificadores relativos que importa un módulo, en el orden en que aparecen. */
export function importsDe(codigo) {
  return [...codigo.matchAll(IMPORTACION)].map((m) => m[1]);
}

/** Todos los módulos que carga `entrada` (ruta absoluta), en orden de dependencias (hojas primero). */
export function grafo(entrada, leer = (f) => readFileSync(f, 'utf8')) {
  const orden = [];
  const vistos = new Set();
  const visitar = (archivo) => {
    if (vistos.has(archivo)) return;
    vistos.add(archivo);
    for (const espec of importsDe(leer(archivo))) visitar(path.resolve(path.dirname(archivo), espec));
    orden.push(archivo);
  };
  visitar(entrada);
  return orden;
}

/** Módulo de entrada de una página HTML: <script type="module" src="…">. */
export function entradaDe(html, archivoHtml) {
  const m = html.match(/<script type="module" src="([^"?]+)[^"]*"><\/script>/);
  return m ? path.resolve(path.dirname(archivoHtml), m[1]) : null;
}
