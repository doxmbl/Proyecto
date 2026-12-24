/*
  Climas B (bosque de cerezos) y C (túnel de glicinas) sueltos, montados sobre la página real por
  banco/banco-clima.js, que hace lo que hará motor.js. Los tamaños se fijan aquí: basta con un
  proyecto de la configuración. SwiftShader sirve para contar y mirar, no para medir fps.
*/
import { readFileSync } from 'node:fs';
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar, donadores } from './datos/variantes.mjs';
import { vigilar, anchoSobrante } from './comun.mjs';

const BANCO = readFileSync(new URL('./banco/banco-clima.js', import.meta.url), 'utf8');
const CLIMAS = {
  b: { seccion: '#donadores', modulo: '/js/3d/clima-b.js', fabrica: 'crearCerezos', base: ['.bosque__fondo', '.bosque__suelo', '.bosque__rama'] },
  c: { seccion: '#videos', modulo: '/js/3d/clima-c.js', fabrica: 'crearGlicinas', base: ['.tunel__arcos', '.tunel__sendero'] },
};
const TAMANOS = [{ width: 360, height: 740 }, { width: 1440, height: 900 }];

async function preparar(page, clima, { cuantos = 8 } = {}) {
  await usar(page, (d) => {
    d.donadores = donadores(cuantos);
    return d;
  });
  await page.route('**/__banco/banco-clima.js', (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: BANCO }));
  await page.goto('/?calidad=base', { waitUntil: 'load' });
  await page.addStyleTag({ url: '/css/clima-b-c.css' });
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    await document.fonts.ready;
  });
  await irA(page, clima, 0.15);
}

/* p: de 0 (arriba de la sección) a 1 (abajo). Espera dos fotogramas: el cielo apunta la hora. */
function irA(page, { seccion }, p) {
  return page.evaluate(([id, k]) => new Promise((listo) => {
    const s = document.querySelector(id);
    window.scrollTo(0, s.offsetTop + Math.max(0, s.offsetHeight - window.innerHeight) * k);
    requestAnimationFrame(() => requestAnimationFrame(listo));
  }), [seccion, p]);
}

const montar = (page, { modulo, fabrica }, opciones = {}) => page.evaluate(async (o) => {
  const banco = await import('/__banco/banco-clima.js');
  window.__clima = await banco.montar(o);
}, { modulo, fabrica, ...opciones });

const datos = (page) => page.evaluate(() => window.__clima.datos());
const destruir = (page) => page.evaluate(() => window.__clima.destruir());
const foto = (page) => page.locator('canvas.lienzo3d').evaluate((c) => c.toDataURL());
const cuadrosPasados = async (page, n) => {
  const desde = (await datos(page)).cuadros;
  await expect.poll(async () => (await datos(page)).cuadros, { timeout: 30000 }).toBeGreaterThanOrEqual(desde + n);
};

/* Parte del lienzo con algo pintado. */
const cubierto = (page) => page.locator('canvas.lienzo3d').evaluate((c) => {
  const copia = document.createElement('canvas');
  copia.width = 100;
  copia.height = 100;
  const g = copia.getContext('2d');
  g.drawImage(c, 0, 0, 100, 100);
  const px = g.getImageData(0, 0, 100, 100).data;
  let pintados = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i] > 8) pintados += 1;
  return pintados / 10000;
});

for (const viewport of TAMANOS) {
  for (const [letra, clima] of Object.entries(CLIMAS)) {
    test.describe(`clima ${letra.toUpperCase()} a ${viewport.width} px`, () => {
      test.use({ viewport });

      test('se dibuja con 16 a 60 llamadas, sin errores, y retira la base que sustituye', async ({ page }) => {
        const problemas = vigilar(page);
        await preparar(page, clima);
        await montar(page, clima);
        for (const p of [0, 0.5, 1]) {
          await irA(page, clima, p);
          await cuadrosPasados(page, 3);
          const d = await datos(page);
          expect(d.llamadas, `llamadas en ${p}`).toBeGreaterThanOrEqual(16);
          expect(d.llamadas, `llamadas en ${p}`).toBeLessThanOrEqual(60);
          expect(await cubierto(page)).toBeGreaterThan(0.25);
        }
        await irA(page, clima, 0.25);
        await cuadrosPasados(page, 3);
        for (const pieza of clima.base) await expect(page.locator(pieza)).toHaveCSS('opacity', '0');
        expect(await anchoSobrante(page)).toBe(0);
        await page.screenshot({ path: `${test.info().project.outputDir}/../clima-${letra}-${viewport.width}.png` });
        expect(await page.evaluate(() => window.__clima.fallos)).toEqual([]);
        expect(problemas).toEqual([]);
      });

      test('la escena se mueve y al desmontar libera geometrías y texturas', async ({ page }) => {
        const problemas = vigilar(page);
        await preparar(page, clima);
        const recuentos = [];
        for (let i = 0; i < 4; i += 1) {
          await montar(page, clima);
          await cuadrosPasados(page, 2);
          const antes = await datos(page);
          if (i === 0) {
            const primera = await foto(page);
            await cuadrosPasados(page, 8);
            expect(await foto(page)).not.toBe(primera);
          }
          /* Medir varias veces (cambios de tamaño) no acumula nada. */
          await page.evaluate(() => { window.__clima.ajustar(); window.__clima.ajustar(); });
          const despues = await datos(page);
          expect(despues.geometrias).toBe(antes.geometrias);
          expect(despues.texturas).toBe(antes.texturas);
          recuentos.push(`${despues.geometrias}/${despues.texturas}`);
          expect(await destruir(page)).toEqual({ geometrias: 0, texturas: 0, hijos: 0 });
          await expect(page.locator('canvas.lienzo3d')).toHaveCount(0);
        }
        expect(new Set(recuentos).size).toBe(1);
        for (const pieza of clima.base) await expect(page.locator(pieza)).toHaveCSS('opacity', '1');
        expect(problemas).toEqual([]);
      });

      test('con movimiento reducido es una foto quieta, también al cambiar de tamaño', async ({ page }) => {
        const problemas = vigilar(page);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await preparar(page, clima);
        await montar(page, clima);
        const primera = await foto(page);
        await page.waitForTimeout(1200);
        const d = await datos(page);
        expect(d.corriendo).toBe(false);
        expect(d.cuadros).toBe(1);
        expect(await foto(page)).toBe(primera);
        await page.evaluate(() => window.__clima.ajustar());
        expect(await foto(page)).toBe(primera);
        expect(await cubierto(page)).toBeGreaterThan(0.25);
        expect(problemas).toEqual([]);
      });

      test('pétalos: un tercio en móvil y menos todavía al bajar la calidad', async ({ page }) => {
        await preparar(page, clima);
        await montar(page, clima, { movil: false });
        await irA(page, clima, 1);
        await cuadrosPasados(page, 2);
        const escritorio = (await datos(page)).petalos;
        await destruir(page);
        await montar(page, clima, { movil: true });
        const movil = (await datos(page)).petalos;
        expect(movil).toBeLessThanOrEqual(Math.ceil(escritorio / 3));
        await page.evaluate(() => window.__clima.calidad('baja'));
        const baja = (await datos(page)).petalos;
        expect(baja).toBeLessThan(movil);
        expect(baja).toBeGreaterThan(0);
        await destruir(page);
      });
    });
  }
}

test.describe('toques', () => {
  test.use({ viewport: TAMANOS[0] });

  test('B: el farolito tocado se aclara y suelta pétalos; "Leer todo" no cuenta', async ({ page }) => {
    const problemas = vigilar(page);
    await usar(page, (d) => {
      d.donadores = donadores(6);
      d.donadores[3].mensaje = 'EJEMPLO mensaje largo. '.repeat(12);
      return d;
    });
    await page.route('**/__banco/banco-clima.js', (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: BANCO }));
    await page.goto('/?calidad=base', { waitUntil: 'load' });
    await page.addStyleTag({ url: '/css/clima-b-c.css' });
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
