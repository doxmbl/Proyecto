/*
  Climas D (colinas de jacarandá) y E (árbol de la noche) sueltos. Lo común con B y C está en
  banco/ayudas-clima.mjs.
*/
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar } from './datos/variantes.mjs';
import { vigilar } from './comun.mjs';
import { TAMANOS, servirBanco, preparar, irA, montar, datos, destruir, cuadrosPasados, pruebasDeClima } from './banco/ayudas-clima.mjs';

const CLIMAS = {
  d: { seccion: '#directo', modulo: '/js/3d/clima-d.js', fabrica: 'crearColinas', base: ['.colinas__sol', '.colinas__perfil'] },
  e: {
    seccion: '#redes', modulo: '/js/3d/clima-e.js', fabrica: 'crearArbol',
    base: ['.noche__orilla', '.noche__arbol', '.noche__reflejo'], animadas: ['.noche__estrellas', '.aurora--1'],
  },
};

pruebasDeClima(CLIMAS);

/* Toca con clics de verdad en una rejilla por la parte baja de la escena hasta dar con un cervatillo. */
const buscarCervatillo = (page, selector = '#directo') => page.evaluate((sel) => {
  const destino = document.querySelector(sel);
  const r = document.querySelector('#directo .escena').getBoundingClientRect();
  const antes = window.__clima.datos().toques;
  for (let fy = 0.7; fy <= 0.92; fy += 0.02) {
    for (let fx = 0.03; fx < 1; fx += 0.04) {
      const punto = { clientX: r.left + r.width * fx, clientY: r.top + r.height * fy };
      destino.dispatchEvent(new MouseEvent('click', { bubbles: true, ...punto }));
      if (window.__clima.datos().toques > antes) return punto;
    }
  }
  return null;
}, selector);

test.describe('colinas', () => {
  test.use({ viewport: TAMANOS[0] });

  test('el cervatillo tocado levanta la cabeza y luego vuelve a pastar', async ({ page }) => {
    const problemas = vigilar(page);
    await preparar(page, CLIMAS.d);
    await irA(page, CLIMAS.d, 0);
    await montar(page, CLIMAS.d);
    await cuadrosPasados(page, 2);
    expect((await datos(page)).alza).toBeLessThan(0.1);
    expect(await buscarCervatillo(page)).not.toBeNull();
    await expect.poll(async () => (await datos(page)).alza, { timeout: 30000 }).toBeGreaterThan(0.8);
    await expect.poll(async () => (await datos(page)).alza, { timeout: 60000 }).toBeLessThan(0.1);
    expect(problemas).toEqual([]);
  });

  test('tocar un enlace encima del cervatillo no cuenta, ni después de desmontar', async ({ page }) => {
    await preparar(page, CLIMAS.d);
    await irA(page, CLIMAS.d, 0);
    await montar(page, CLIMAS.d);
    const punto = await buscarCervatillo(page);
    const toques = await page.evaluate((p) => {
      const enlace = document.createElement('a');
      document.querySelector('#directo .lugar__cuerpo').appendChild(enlace);
      const antes = window.__clima.datos().toques;
      enlace.dispatchEvent(new MouseEvent('click', { bubbles: true, ...p }));
      const despues = window.__clima.datos().toques;
      window.__clima.destruir();
      document.querySelector('#directo').dispatchEvent(new MouseEvent('click', { bubbles: true, ...p }));
      return [despues - antes, window.__clima.datos().toques - despues];
    }, punto);
    expect(toques).toEqual([0, 0]);
  });

  for (const enVivo of [false, true]) {
    test(`${enVivo ? 'en directo el cielo brilla y caen' : 'sin directo no hay'} pétalos rojos`, async ({ page }) => {
      const problemas = vigilar(page);
      await preparar(page, CLIMAS.d);
      if (enVivo) {
        await usar(page, (d) => { d.directo.enVivo = true; return d; });
        await page.reload({ waitUntil: 'load' });
        await irA(page, CLIMAS.d, 0.15);
        await expect(page.locator('html')).toHaveClass(/en-directo/);
      }
      await montar(page, CLIMAS.d);
      await cuadrosPasados(page, 3);
      const d = await datos(page);
      expect(d.vivo).toBe(enVivo ? 1 : 0);
      if (enVivo) expect(d.rojos).toBeGreaterThan(0);
      else expect(d.rojos).toBe(0);
      /* Los pétalos de la base no se suman a los del 3D. */
      if (enVivo) await expect(page.locator('#directo .flamboyan-petalos')).toBeHidden();
      expect(problemas).toEqual([]);
      await destruir(page);
    });
  }
});

test.describe('árbol de la noche', () => {
  for (const viewport of TAMANOS) {
    test(`el caballo queda por delante del lienzo a ${viewport.width} px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await servirBanco(page);
      await preparar(page, CLIMAS.e);
      await montar(page, CLIMAS.e);
      const orden = await page.locator('#redes [data-caballo]').evaluate((n) => Number(getComputedStyle(n).zIndex));
      expect(orden).toBeGreaterThan(0);
      await destruir(page);
    });
  }
});

test('colinas: estrechar la ventana con tres cervatillos montados no rompe la escena', async ({ page }) => {
  const problemas = vigilar(page);
  await page.setViewportSize(TAMANOS[1]);
  await preparar(page, CLIMAS.d);
  await montar(page, CLIMAS.d, { movil: false });
  await page.setViewportSize(TAMANOS[0]);
  await irA(page, CLIMAS.d, 0.15);
  await page.evaluate(() => window.__clima.ajustar());
  await cuadrosPasados(page, 3);
  expect(problemas).toEqual([]);
});
