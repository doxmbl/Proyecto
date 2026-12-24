/*
  Imagen para compartir (1200x630) e icono de Apple, sacados de la propia página.
  Con el servidor encendido: node pruebas/lotus-rose/herramientas/generar-imagenes.mjs
*/
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const destino = fileURLToPath(new URL('../../../lotus-rose/imagenes/', import.meta.url));
const navegador = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
const pagina = await navegador.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
await pagina.goto('http://127.0.0.1:4173/');
await pagina.evaluate(async () => {
  await document.fonts.ready;
  document.querySelector('.barra').style.display = 'none';
  document.querySelector('.velo--a').style.display = 'none';
  const poner = (selector, estilos) => Object.assign(document.querySelector(selector).style, estilos);
  poner('.lugar--a .lugar__cuerpo', { paddingTop: '96px' });
  poner('.escenario-a', { height: '340px' });
  poner('.caballo-caja', { height: '330px' });
  poner('.lago', { webkitMaskImage: 'none', maskImage: 'none' });
  /* En una imagen fija, las franjas del reflejo y la hebra suelta parecen un fallo. */
  const fundido = 'linear-gradient(transparent 10%, #000)'; // va volteado: opaco junto al nombre
  poner('.nombre__reflejo', { webkitMaskImage: fundido, maskImage: fundido });
  poner('.hebra--a', { display: 'none' });
});
await pagina.waitForTimeout(400);
await pagina.screenshot({ path: `${destino}compartir.jpg`, type: 'jpeg', quality: 86 });

await pagina.setViewportSize({ width: 180, height: 180 });
const favicon = readFileSync(`${destino}favicon.svg`, 'utf8').replace('rx="14"', 'rx="0"'); // iOS recorta las esquinas
await pagina.setContent(`<body style="margin:0"><img width="180" height="180" src="data:image/svg+xml;base64,${Buffer.from(favicon).toString('base64')}"></body>`);
await pagina.screenshot({ path: `${destino}apple-touch-icon.png` });
await navegador.close();
