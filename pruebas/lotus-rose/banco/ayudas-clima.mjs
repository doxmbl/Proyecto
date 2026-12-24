/*
  Lo común a las pruebas de un clima suelto, montado sobre la página real por banco-clima.js (hace
  lo mismo que motor.js). SwiftShader sirve para contar y mirar, no para medir fps.
*/
import { readFileSync } from 'node:fs';
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar, donadores } from '../datos/variantes.mjs';
import { vigilar, anchoSobrante } from '../comun.mjs';

const BANCO = readFileSync(new URL('./banco-clima.js', import.meta.url), 'utf8');
export const TAMANOS = [{ width: 360, height: 740 }, { width: 1440, height: 900 }];
export const servirBanco = (page) =>
  page.route('**/__banco/banco-clima.js', (r) => r.fulfill({ contentType: 'text/javascript; charset=utf-8', body: BANCO }));

export async function preparar(page, clima, { cuantos = 8 } = {}) {
  await usar(page, (d) => {
    d.donadores = donadores(cuantos);
    return d;
  });
  await servirBanco(page);
  await page.goto('/?calidad=base', { waitUntil: 'load' });
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    await document.fonts.ready;
  });
  await irA(page, clima, 0.15);
}

/* p: de 0 (arriba de la sección) a 1 (abajo). Espera dos fotogramas: el cielo apunta la hora. */
export function irA(page, { seccion }, p) {
  return page.evaluate(([id, k]) => new Promise((listo) => {
    const s = document.querySelector(id);
    window.scrollTo(0, s.offsetTop + Math.max(0, s.offsetHeight - window.innerHeight) * k);
    requestAnimationFrame(() => requestAnimationFrame(listo));
  }), [seccion, p]);
}

export const montar = (page, { modulo, fabrica }, opciones = {}) => page.evaluate(async (o) => {
  const banco = await import('/__banco/banco-clima.js');
  window.__clima = await banco.montar(o);
}, { modulo, fabrica, ...opciones });

export const datos = (page) => page.evaluate(() => window.__clima.datos());
export const destruir = (page) => page.evaluate(() => window.__clima.destruir());
export const foto = (page) => page.locator('canvas.lienzo3d').evaluate((c) => c.toDataURL());
export const cuadrosPasados = async (page, n) => {
  const desde = (await datos(page)).cuadros;
  await expect.poll(async () => (await datos(page)).cuadros, { timeout: 30000 }).toBeGreaterThanOrEqual(desde + n);
};

/* Parte del lienzo con algo pintado. */
export const cubierto = (page) => page.locator('canvas.lienzo3d').evaluate((c) => {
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

/*
  climas: { letra: { seccion, modulo, fabrica, base, animadas } }. `base` son las piezas que el 3D
  sustituye; `animadas`, las que además laten y por eso no vuelven a una opacidad fija.
*/
export function pruebasDeClima(climas) {
  for (const viewport of TAMANOS) {
    for (const [letra, clima] of Object.entries(climas)) {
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
          for (const pieza of [...clima.base, ...(clima.animadas || [])]) await expect(page.locator(pieza)).toHaveCSS('opacity', '0');
          expect(await anchoSobrante(page)).toBe(0);
          await page.screenshot({ path: `${test.info().project.outputDir}/../clima-${letra}-${viewport.width}.png` });
          expect(await page.evaluate(() => window.__clima.fallos)).toEqual([]);
          expect(problemas).toEqual([]);
        });

        test('la escena se mueve y al desmontar libera geometrías y texturas', async ({ page }) => {
          const problemas = vigilar(page);
          await preparar(page, clima);
          /* Cada pieza de la base vuelve a su opacidad de antes (algún reflejo ya es tenue). */
          const opacidades = () => page.evaluate((piezas) => piezas.map((p) => getComputedStyle(document.querySelector(p)).opacity), clima.base);
          const deFabrica = await opacidades();
          expect(deFabrica).not.toContain('0');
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
          await expect.poll(opacidades).toEqual(deFabrica);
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
}
