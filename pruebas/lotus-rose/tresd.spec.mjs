/* El lago en 3D a 360, 768 y 1440 px: aparece, no ensucia la consola, cabe y el nombre se lee. */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar } from './datos/variantes.mjs';
import { vigilar, recorrer, anchoSobrante, contrasteCon, medirContraste } from './comun.mjs';

/* Por software el dibujo va despacio: se espera al estado, no a un tiempo fijo. */
const lienzo = (page) => page.locator('canvas.lienzo3d');

async function abrir3d(page) {
  await page.goto('/?calidad=alta');
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  await expect(page.locator('html')).toHaveClass(/con-3d/, { timeout: 30000 });
  await expect(lienzo(page)).toHaveAttribute('data-momento', 'fin', { timeout: 60000 });
}

test.beforeEach(async ({ page }) => {
  await usar(page, (d) => d);
});

test('el lienzo aparece sobre la base, con la consola limpia y sin scroll horizontal', async ({ page }, info) => {
  const problemas = vigilar(page);
  await abrir3d(page);
  await expect(page.locator('canvas')).toHaveCount(1);
  await expect(lienzo(page)).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('h1')).toHaveText('Lotus Rose');
  await expect(page.locator('.lago__loto')).toHaveCSS('opacity', '0');
  expect(await lienzo(page).evaluate((c) => getComputedStyle(c).pointerEvents)).toBe('none');
  const llamadas = Number(await lienzo(page).getAttribute('data-llamadas'));
  expect(llamadas).toBeGreaterThan(5);
  expect(llamadas).toBeLessThanOrEqual(60);
  await page.screenshot({ path: `${info.config.rootDir}/capturas/${info.project.name}-3d-inicio.png` });
  await recorrer(page, 16, async () => expect(await anchoSobrante(page)).toBe(0));
  console.log(`      ${llamadas} llamadas de dibujo`);
  expect(problemas).toEqual([]);
});

/* Mide el h1 contra lo que tiene detrás; lo que quede bajo la barra o fuera de pantalla no cuenta. */
async function medirNombre(page, hoja) {
  const rects = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    const rango = document.createRange();
    rango.selectNodeContents(h1);
    const barra = Array.from(document.querySelectorAll('.barra > a, .barra > button'))
      .filter((b) => getComputedStyle(b).visibility !== 'hidden').map((b) => b.getBoundingClientRect()).filter((b) => b.width);
    h1.style.transition = 'none';
    h1.style.color = 'transparent';
    h1.style.textShadow = 'none';
    return Array.from(rango.getClientRects())
      .filter((x) => x.top >= 0 && !barra.some((b) => x.left < b.right && x.right > b.left && x.top < b.bottom && x.bottom > b.top))
      .map((x) => ({ x: x.left, y: x.top, width: x.width, height: x.height }));
  });
  const ratios = [];
  for (const rect of rects) {
    const imagen = (await page.screenshot({ clip: rect })).toString('base64');
    ratios.push(await contrasteCon(hoja, imagen, 'rgb(251, 247, 244)'));
  }
  await page.evaluate(() => { document.querySelector('h1').removeAttribute('style'); });
  return ratios;
}

test('el nombre se lee sobre la escena 3D en varias horas del amanecer', async ({ page, context }, info) => {
  await abrir3d(page);
  const hoja = await context.newPage();
  const ratios = [];
  for (const parte of [0, 0.04, 0.08]) {
    await page.evaluate((p) => new Promise((listo) => {
      window.scrollTo(0, Math.round(window.innerHeight * p));
      requestAnimationFrame(() => requestAnimationFrame(listo));
    }), parte);
    await page.waitForTimeout(600);
    ratios.push(...await medirNombre(page, hoja));
  }
  /* En pausa la hora es la del sol ya fuera (t = 0,10): el agua más clara con el nombre a la vista. */
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.getByRole('button', { name: 'Menú' }).click();
  await page.getByRole('button', { name: 'Pausar movimiento' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.cielo')).toHaveAttribute('data-t', '0.100');
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${info.config.rootDir}/capturas/${info.project.name}-3d-quieto.png` });
  ratios.push(...await medirNombre(page, hoja));

  const minimo = Math.min(...ratios);
  console.log(`      nombre sobre 3D: ${ratios.length} mediciones, mínimo ${minimo.toFixed(2)}`);
  expect(ratios.length).toBeGreaterThanOrEqual(4);
  expect(minimo).toBeGreaterThanOrEqual(4.5);
});

/* Sección, clima y en qué punto de ella se ve mejor su paisaje. */
const CLIMAS = [
  ['a', 'inicio', 'lago', 0], ['b', 'donadores', 'cerezos', 0.3], ['c', 'videos', 'glicinas', 0.3],
  ['d', 'directo', 'colinas', 0], ['e', 'redes', 'arbol', 0],
];

async function irAlClima(page, [, id, clima, parte]) {
  await page.evaluate(([seccion, k]) => {
    const s = document.getElementById(seccion);
    window.scrollTo(0, s.offsetTop + Math.max(0, s.offsetHeight - window.innerHeight) * k);
  }, [id, parte]);
  await expect(lienzo(page)).toHaveAttribute('data-clima', clima, { timeout: 60000 });
  await expect(page.locator(`#${id}`)).toHaveClass(/con-clima/, { timeout: 30000 });
}

test('los cinco climas salen en 3D al llegar, con un solo lienzo', async ({ page }, info) => {
  test.setTimeout(240000);
  const problemas = vigilar(page);
  await abrir3d(page);
  for (const clima of CLIMAS) {
    await irAlClima(page, clima);
    /* Un par de segundos de escena en marcha antes de la captura. */
    const cuadros = Number(await lienzo(page).getAttribute('data-cuadros'));
    await expect.poll(async () => Number(await lienzo(page).getAttribute('data-cuadros')), { timeout: 60000 }).toBeGreaterThan(cuadros + 20);
    await expect(lienzo(page)).toHaveCount(1);
    expect(Number(await lienzo(page).getAttribute('data-llamadas'))).toBeLessThanOrEqual(60);
    expect(await anchoSobrante(page)).toBe(0);
    await page.screenshot({ path: `${info.config.rootDir}/capturas/${info.project.name}-3d-${clima[0]}.png` });
  }
  expect(problemas).toEqual([]);
});

test('los textos de cada clima se leen con el 3D detrás', async ({ page, context }, info) => {
  test.setTimeout(600000);
  /* En directo el cielo de las colinas brilla: es su momento más claro. */
  await usar(page, (d) => { d.directo.enVivo = true; return d; });
  await abrir3d(page);
  const minimos = [];
  const fallos = [];
  for (const clima of CLIMAS) {
    await irAlClima(page, clima);
    /* En pausa la foto es estable: lo que se mide es lo que se ve. */
    await page.evaluate(async () => { (await import('/js/estado.js')).ponerPausa(true); });
    const medida = await medirContraste(page, context, [0.3, 0.7], `#${clima[1]}`);
    minimos.push(`${clima[0]} ${medida.minimo.toFixed(2)}`);
    fallos.push(...medida.fallos);
    await page.evaluate(async () => {
      document.documentElement.classList.remove('oculta');
      (await import('/js/estado.js')).ponerPausa(false);
    });
  }
  console.log(`      contraste mínimo sobre 3D (${info.project.name}): ${minimos.join(', ')}`);
  expect(fallos).toEqual([]);
});
