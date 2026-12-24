/*
  Puerta de calidad del caballo: cada pose a 120 y 400 px de alto sobre el cielo de A, B y E.
  La juzga el diseñador mirando las imágenes. Desde la raíz del repositorio:
    node pruebas/lotus-rose/herramientas/puerta-caballo.mjs
  Deja pruebas/lotus-rose/capturas/puerta-caballo-<pose>.png
*/
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';

const PUERTO = '4199';
const carpeta = fileURLToPath(new URL('../capturas/', import.meta.url));
const servidor = spawn('node', [fileURLToPath(new URL('../servidor.mjs', import.meta.url))], {
  env: { ...process.env, PUERTO }, stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((listo) => { servidor.stdout.once('data', listo); });

const navegador = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
try {
  const page = await navegador.newPage({ viewport: { width: 1560, height: 600 } });
  await page.goto(`http://127.0.0.1:${PUERTO}/?calidad=base`);
  for (const pose of ['reposo', 'paso', 'contrapaso', 'galope', 'recogido', 'tumbado']) {
    await page.evaluate(async (nombre) => {
      const { crearSilueta } = await import('/js/caballo/silueta.js');
      const { POSES } = await import('/js/caballo/poses.js');
      const { colorEn } = await import('/js/dia.js');
      document.body.textContent = '';
      document.body.style.background = '#fff';
      const tablero = document.body.appendChild(document.createElement('div'));
      tablero.style.display = 'flex';
      [['A · amanecer', 0.1], ['B · mañana', 0.28], ['E · noche', 1]].forEach(([titulo, t], i) => {
        const c = colorEn(t);
        const panel = tablero.appendChild(document.createElement('div'));
        Object.assign(panel.style, {
          position: 'relative', width: '520px', height: '600px',
          background: `linear-gradient(180deg, ${c.cenit}, ${c.medio} 48%, ${c.horizonte} 82%, ${c.suelo} 82%)`,
        });
        const rotulo = panel.appendChild(document.createElement('p'));
        rotulo.textContent = `${titulo} · ${nombre}`;
        Object.assign(rotulo.style, { position: 'absolute', left: '10px', top: '6px', color: t > 0.9 ? '#FBF7F4' : '#3A2147' });
        [[400, 40, 160], [120, 20, 40]].forEach(([alto, x, y], j) => {
          const hueco = panel.appendChild(document.createElement('div'));
          Object.assign(hueco.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${(alto * 420) / 380}px`, height: `${alto}px` });
          const dibujo = hueco.appendChild(crearSilueta(POSES[nombre], `p${i}${j}`));
          dibujo.style.animation = 'none';
          dibujo.classList.toggle('caballo--pequeno', alto < 160);
        });
      });
    }, pose);
    await page.screenshot({ path: `${carpeta}puerta-caballo-${pose}.png` });
    console.log(`capturas/puerta-caballo-${pose}.png`);
  }
} finally {
  await navegador.close();
  servidor.kill();
}
