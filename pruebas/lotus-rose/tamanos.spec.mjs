/* A 360, 768 y 1440 px, con 0 y 3 donadores: consola, desbordes, botones, contraste y capturas. */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar, donadores } from './datos/variantes.mjs';
import { vigilar, abrir, recorrer, anchoSobrante, medirContraste } from './comun.mjs';

const SECCIONES = ['inicio', 'donadores', 'videos', 'directo', 'redes'];

for (const cuantos of [0, 3]) {
  test.describe(`${cuantos} donadores`, () => {
    test.beforeEach(async ({ page }) => {
      await usar(page, (d) => { d.donadores = donadores(cuantos); return d; });
    });

    test('consola limpia, sin scroll horizontal y capturas', async ({ page }, info) => {
      const problemas = vigilar(page);
      await abrir(page);
      await page.waitForTimeout(3800); // la escritura del nombre termina
      await recorrer(page, 24, async () => expect(await anchoSobrante(page)).toBe(0));
      for (const id of SECCIONES) {
        await page.evaluate((s) => window.scrollTo(0, document.getElementById(s).offsetTop), id);
        await page.waitForTimeout(250);
        await page.screenshot({ path: `${info.config.rootDir}/capturas/${info.project.name}-${cuantos}-${id}.png` });
      }
      await expect(page.locator('.puesto')).toHaveCount(cuantos);
      await expect(page.locator('.capullos svg')).toHaveCount(cuantos ? 0 : 3);
      expect(problemas).toEqual([]);
    });

    test('botones y enlaces de 44 px o más', async ({ page }) => {
      await abrir(page);
      const chicos = await page.evaluate(() => Array.from(document.querySelectorAll('a[href], button'))
        .filter((n) => !n.closest('.saltar, [hidden]') && !n.classList.contains('saltar') && n.getClientRects().length &&
          getComputedStyle(n).visibility !== 'hidden')
        .map((n) => ({ texto: n.textContent.trim() || n.getAttribute('aria-label'), w: n.offsetWidth, h: n.offsetHeight }))
        .filter((n) => n.w < 44 || n.h < 44));
      expect(chicos).toEqual([]);
    });

    test('todo el texto con contraste AA sobre lo que tiene detrás', async ({ page, context }) => {
      await abrir(page);
      await page.waitForTimeout(3800);
      const { fallos, minimo, medidos } = await medirContraste(page, context);
      console.log(`      contraste: ${medidos} mediciones, mínimo ${minimo.toFixed(2)}`);
      expect(fallos).toEqual([]);
    });
  });
}

test('el cielo cambia de forma continua y respeta la tabla', async ({ page }) => {
  await usar(page, (d) => d);
  await abrir(page);
  const muestras = [];
  await recorrer(page, 200, async () => {
    muestras.push(await page.evaluate(() => {
      const cielo = document.querySelector('.cielo');
      return { t: Number(cielo.dataset.t), colores: ['cenit', 'medio', 'horizonte', 'niebla'].map((c) => cielo.style.getPropertyValue(`--${c}`)) };
    }));
  });
  const salto = await page.evaluate(async (lista) => {
    const { hexAOklab } = await import('/js/dia.js');
    const lab = (rgb) => hexAOklab(`#${rgb.match(/\d+/g).map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`);
    let mayor = 0;
    for (let i = 1; i < lista.length; i += 1) {
      lista[i].colores.forEach((color, k) => {
        const a = lab(lista[i - 1].colores[k]);
        const b = lab(color);
        mayor = Math.max(mayor, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      });
    }
    return mayor;
  }, muestras);
  console.log(`      salto de color máximo entre pasos: ΔE OK ${salto.toFixed(4)}`);
  expect(salto).toBeLessThanOrEqual(0.05);
  expect(muestras[0].t).toBe(0);
  expect(muestras[muestras.length - 1].t).toBe(1);
  muestras.forEach((m, i) => { if (i) expect(m.t).toBeGreaterThanOrEqual(muestras[i - 1].t); });

  const tabla = await page.evaluate(async () => {
    const { PARADAS, colorEn } = await import('/js/dia.js');
    return PARADAS.map(([t, cenit]) => [colorEn(t).cenit.match(/\d+/g).map(Number), [1, 3, 5].map((i) => parseInt(cenit.slice(i, i + 2), 16))]);
  });
  /* La ida y vuelta por OKLab redondea como mucho una unidad de 255. */
  tabla.forEach(([obtenido, esperado]) => obtenido.forEach((v, k) => expect(Math.abs(v - esperado[k])).toBeLessThanOrEqual(1)));
});

test('el vado entre el directo y la noche mide al menos una pantalla y no tiene texto', async ({ page }) => {
  await usar(page, (d) => d);
  await abrir(page);
  const vado = await page.locator('.vado--de').evaluate((n) => ({ alto: n.offsetHeight, texto: n.textContent.trim(), pantalla: window.innerHeight }));
  expect(vado.alto).toBeGreaterThanOrEqual(vado.pantalla);
  expect(vado.texto).toBe('');
});
