// Copia solo los archivos públicos del sitio a dist/ (sin pruebas, SQL ni documentos).
import { cpSync, rmSync, mkdirSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const ruta of ['index.html', '_headers', 'pages', 'css', 'js']) cpSync(ruta, `dist/${ruta}`, { recursive: true });
console.log('dist/ listo');
