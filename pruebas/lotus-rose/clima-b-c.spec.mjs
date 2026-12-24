/*
  Climas B (bosque de cerezos) y C (túnel de glicinas) sueltos. Los tamaños se fijan en las ayudas:
  basta con un proyecto de la configuración.
*/
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar, donadores } from './datos/variantes.mjs';
import { vigilar } from './comun.mjs';
import { TAMANOS, servirBanco, preparar, irA, montar, datos, destruir, cuadrosPasados, pruebasDeClima } from './banco/ayudas-clima.mjs';

const CLIMAS = {
  b: { seccion: '#donadores', modulo: '/js/3d/clima-b.js', fabrica: 'crearCerezos', base: ['.bosque__fondo', '.bosque__suelo', '.bosque__rama'] },
  c: { seccion: '#videos', modulo: '/js/3d/clima-c.js', fabrica: 'crearGlicinas', base: ['.tunel__arcos', '.tunel__sendero'] },
};

pruebasDeClima(CLIMAS);

test.describe('toques', () => {
  test.use({ viewport: TAMANOS[0] });

  test('B: el farolito tocado se aclara y suelta pétalos; "Leer todo" no cuenta', async ({ page }) => {
    const problemas = vigilar(page);
    await usar(page, (d) => {
      d.donadores = donadores(6);
      d.donadores[3].mensaje = 'EJEMPLO mensaje largo. '.repeat(12);
      return d;
    });
    await servirBanco(page);
    await page.goto('/?calidad=base', { waitUntil: 'load' });
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    await irA(page, CLIMAS.b, 0.5);
    await montar(page, CLIMAS.b);
    const farol = page.locator('.farol').first();
    /* Los farolitos se mecen sin parar: para Playwright nunca están quietos, para un dedo sí se tocan. */
    await farol.evaluate((n) => n.scrollIntoView({ block: 'center' }));
    await farol.getByRole('button', { name: 'Leer todo' }).click();
    await expect(farol).not.toHaveClass(/farol--encendido/);
    expect((await datos(page)).toques).toBe(0);

    const papel = farol.locator('.farol__dibujo path').nth(1);
    const apagado = await papel.evaluate((n) => getComputedStyle(n).fill);
    await farol.locator('.farol__dibujo').click({ force: true });
    await expect(farol).toHaveClass(/farol--encendido/);
    await expect.poll(() => papel.evaluate((n) => getComputedStyle(n).fill)).not.toBe(apagado);
    expect((await datos(page)).toques).toBe(1);
    await cuadrosPasados(page, 4);
    await page.screenshot({ path: `${test.info().project.outputDir}/../clima-b-toque.png` });

    await destruir(page);
    await expect(page.locator('.farol--encendido')).toHaveCount(0);
    await farol.locator('.farol__dibujo').click({ force: true });
    await expect(farol).not.toHaveClass(/farol--encendido/);
    expect(problemas).toEqual([]);
  });

  test('B sin donadores: los capullos también se encienden', async ({ page }) => {
    await preparar(page, CLIMAS.b, { cuantos: 0 });
    await montar(page, CLIMAS.b);
    const capullo = page.locator('.capullos svg').first();
    await capullo.click({ force: true });
    await expect(capullo).toHaveClass(/farol--encendido/);
    expect((await datos(page)).toques).toBe(1);
  });

  test('B con movimiento pausado: el farolito se aclara, sin pétalos en vuelo', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await preparar(page, CLIMAS.b);
    await montar(page, CLIMAS.b);
    const farol = page.locator('.farol').first();
    await farol.locator('.farol__dibujo').click({ force: true });
    await expect(farol).toHaveClass(/farol--encendido/);
    expect((await datos(page)).toques).toBe(0);
  });

  test('C: el túnel avanza al bajar y el zorrito mueve la oreja al tocarlo', async ({ page }) => {
    const problemas = vigilar(page);
    await preparar(page, CLIMAS.c);
    await irA(page, CLIMAS.c, 0);
    await montar(page, CLIMAS.c);
    const avances = [];
    for (const p of [0, 0.5, 1]) {
      await irA(page, CLIMAS.c, p);
      await cuadrosPasados(page, 25);
      avances.push((await datos(page)).avance);
    }
    expect(avances[1]).toBeGreaterThan(avances[0] + 0.3);
    expect(avances[2]).toBeGreaterThan(avances[1] + 0.3);

    /* El zorrito está abajo a la izquierda de la escena, junto a los mandos del carrusel. */
    const sitio = await page.evaluate(() => {
      const r = document.querySelector('#videos .escena').getBoundingClientRect();
      return { x: r.left + 14, y: r.top + r.height * 0.875 };
    });
    await page.mouse.click(sitio.x, sitio.y);
    expect((await datos(page)).toques).toBe(1);
    expect(problemas).toEqual([]);
  });
});
