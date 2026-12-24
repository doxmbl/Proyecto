/*
  Fase 5 en 3D, con cada clima suelto: los árboles responden al toque (con tope y sin fugas), los
  animalitos reaccionan y tienen prioridad, y las abejas van de flor en flor soltando polen.
*/
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { vigilar } from './comun.mjs';
import { preparar, irA, montar, datos, destruir, cuadrosPasados } from './banco/ayudas-clima.mjs';

const CLIMAS = {
  lago: { seccion: '#inicio', ancla: '.lago', modulo: '/js/3d/lago.js', fabrica: 'crearLago', en: 0 },
  cerezos: { seccion: '#donadores', ancla: '.escena', modulo: '/js/3d/clima-b.js', fabrica: 'crearCerezos', en: 0.45 },
  glicinas: { seccion: '#videos', ancla: '.escena', modulo: '/js/3d/clima-c.js', fabrica: 'crearGlicinas', en: 0.3 },
  colinas: { seccion: '#directo', ancla: '.escena', modulo: '/js/3d/clima-d.js', fabrica: 'crearColinas', en: 0 },
  arbol: { seccion: '#redes', ancla: '.escena', modulo: '/js/3d/clima-e.js', fabrica: 'crearArbol', en: 0.35 },
};

/* Dónde está cada árbol, en píxeles de la escena, según el tamaño. */
const ARBOLES = {
  lago: { ancho: [[150, 180]], estrecho: [[60, 148]] },
  cerezos: { ancho: [[210, 90], [20, 495], [1330, 378]], estrecho: [[60, 74], [8, 444]] },
  glicinas: { ancho: [[173, 270], [1224, 270]], estrecho: [[43, 222], [306, 222]] },
  colinas: { ancho: [[60, 450], [1253, 477]], estrecho: [[20, 274], [295, 289]] },
  arbol: { ancho: [[720, 270]], estrecho: [[180, 222]] },
};

async function abrirClima(page, clave, { movil = false } = {}) {
  const clima = CLIMAS[clave];
  await preparar(page, clima, { cuantos: 3 });
  await irA(page, clima, clima.en);
  await montar(page, clima, { movil });
  await cuadrosPasados(page, 3);
  return clima;
}

/* Un clic en la escena, como el que llega desde el contenido que está delante del lienzo. */
const tocar = (page, clima, x, y, donde = null) => page.evaluate(([c, px, py, sobre]) => {
  const seccion = document.querySelector(c.seccion);
  const r = seccion.querySelector(c.ancla).getBoundingClientRect();
  const nodo = sobre ? seccion.querySelector(sobre) : seccion;
  nodo.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: r.left + px, clientY: r.top + py }));
}, [clima, x, y, donde]);

for (const viewport of [{ width: 360, height: 740 }, { width: 1440, height: 900 }]) {
  const estrecho = viewport.width < 600;
  const sitios = (clave) => ARBOLES[clave][estrecho ? 'estrecho' : 'ancho'];

  test.describe(`árboles a ${viewport.width} px`, () => {
    test.use({ viewport });

    for (const clave of Object.keys(CLIMAS)) {
      test(`${clave}: cada árbol responde, con tope de hojas y sin fugas`, async ({ page }) => {
        const problemas = vigilar(page);
        const clima = await abrirClima(page, clave, { movil: estrecho });
        expect((await datos(page)).sacudidas).toBe(0);
        let n = 0;
        for (const [x, y] of sitios(clave)) {
          await tocar(page, clima, x, y);
          n += 1;
          const d = await datos(page);
          expect(d.sacudidas, `árbol en ${x},${y}`).toBe(n);
          expect(d.hojas).toBeGreaterThan(0);
        }
        await cuadrosPasados(page, 4);
        await page.screenshot({ path: `${test.info().project.outputDir}/../arbol-${clave}-${viewport.width}.png` });
        const [x, y] = sitios(clave)[0];
        for (let i = 0; i < 20; i += 1) await tocar(page, clima, x, y);
        expect((await datos(page)).hojas).toBeLessThanOrEqual(estrecho ? 24 : 72);
        expect(await destruir(page)).toEqual({ geometrias: 0, texturas: 0, hijos: 0 });
        await tocar(page, clima, x, y);
        expect(await page.evaluate(() => window.__clima.fallos)).toEqual([]);
        expect(problemas).toEqual([]);
      });
    }
  });
}

test.describe('lo que no sacude un árbol', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('un arrastre y un control encima no cuentan; el cursor de mano sí avisa', async ({ page }) => {
    const clima = await abrirClima(page, 'glicinas');
    const [x, y] = ARBOLES.glicinas.ancho[0];
    const punto = await page.evaluate(([px, py]) => {
      const r = document.querySelector('#videos .escena').getBoundingClientRect();
      return { x: r.left + px, y: r.top + py };
    }, [x, y]);
    await page.mouse.move(punto.x, punto.y);
    await expect(page.locator('#videos')).toHaveCSS('cursor', 'pointer');
    await page.mouse.down();
    await page.mouse.move(punto.x + 8, punto.y + 40);
    await page.mouse.up();
    expect((await datos(page)).sacudidas).toBe(0);
    /* El mismo punto, pero el clic llega desde un botón o un enlace que está delante. */
    await tocar(page, clima, x, y, '.carrusel button');
    await tocar(page, clima, x, y, '.carrusel a');
    expect((await datos(page)).sacudidas).toBe(0);
    await page.mouse.click(punto.x, punto.y);
    expect((await datos(page)).sacudidas).toBe(1);
  });

  test('con movimiento reducido no cae ninguna hoja', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const clima = CLIMAS.cerezos;
    await preparar(page, clima, { cuantos: 3 });
    await irA(page, clima, clima.en);
    await montar(page, clima, { movil: false });
    for (const [x, y] of ARBOLES.cerezos.ancho) await tocar(page, clima, x, y);
    const d = await datos(page);
    expect([d.sacudidas, d.hojas]).toEqual([0, 0]);
  });
});

test.describe('animalitos', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('el conejo salta y se esconde, el pájaro canta y vuela, la ardilla suelta una bellota', async ({ page }) => {
    const clima = await abrirClima(page, 'cerezos');
    await page.evaluate(async () => {
      window.__trinos = 0;
      (await import('/js/sonido.js')).ponerSonido({ trino: () => { window.__trinos += 1; } });
    });
    await expect.poll(async () => (await datos(page)).conejos.some((c) => c.fuera > 0.9), { timeout: 60000 }).toBe(true);
    let d = await datos(page);
    const i = d.conejos.findIndex((c) => c.fuera > 0.9);
    await tocar(page, clima, d.conejos[i].x, d.conejos[i].y);
    await expect.poll(async () => (await datos(page)).conejos[i].fuera, { timeout: 30000 }).toBe(0);

    d = await datos(page);
    await tocar(page, clima, d.ardilla.x, d.ardilla.y);
    await expect.poll(async () => (await datos(page)).bellota).toBe(true);
    const pajaro = (await datos(page)).pajaros[1].sitio;
    await tocar(page, clima, pajaro.x, pajaro.y);
    await expect.poll(async () => (await datos(page)).pajaros[1].volando).toBe(true);
    expect(await page.evaluate(() => window.__trinos)).toBe(1);
    /* Ninguno de esos toques sacudió el árbol de detrás. */
    expect((await datos(page)).sacudidas).toBe(0);
  });

  test('el zorrito abre un ojo y lo vuelve a cerrar', async ({ page }) => {
    const clima = await abrirClima(page, 'glicinas');
    expect((await datos(page)).ojo).toBe(0);
    const [x, y] = await page.evaluate(() => {
      const e = document.querySelector('#videos .escena');
      return [e.clientWidth * 0.1, e.clientHeight * 0.86];
    });
    await tocar(page, clima, x, y);
    await expect.poll(async () => (await datos(page)).ojo, { timeout: 30000, intervals: [50] }).toBeGreaterThan(0.9);
    await expect.poll(async () => (await datos(page)).ojo, { timeout: 60000 }).toBe(0);
    expect((await datos(page)).sacudidas).toBe(0);
  });

  test('las abejas van de flor en flor soltando polen, y se quitan si baja la calidad', async ({ page }) => {
    const problemas = vigilar(page);
    await abrirClima(page, 'glicinas');
    expect((await datos(page)).abejas.length).toBe(5);
    await expect.poll(async () => (await datos(page)).abejas.some((a) => a.posada), { timeout: 60000 }).toBe(true);
    await expect.poll(async () => (await datos(page)).polen, { timeout: 60000, intervals: [100] }).toBeGreaterThan(0);
    await page.evaluate(() => window.__clima.calidad('media'));
    const d = await datos(page);
    expect([d.abejas.length, d.polen]).toEqual([0, 0]);
    expect(problemas).toEqual([]);
  });
});

test.describe('cervatillos en vertical', () => {
  for (const viewport of [{ width: 360, height: 640 }, { width: 360, height: 740 }, { width: 768, height: 1024 }]) {
    test.describe(`${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport });

      test('se ven enteros, por encima del reproductor, y levantan la cabeza', async ({ page }) => {
        const clima = await abrirClima(page, 'colinas', { movil: true });
        const { cervatillos } = await datos(page);
        expect(cervatillos.length).toBe(2);
        const arriba = await page.evaluate(() => document.querySelector('#directo .pantalla').getBoundingClientRect().top -
          document.querySelector('#directo .escena').getBoundingClientRect().top);
        for (const { x, y, k } of cervatillos) {
          expect(y, 'los cascos quedan sobre el reproductor').toBeLessThan(arriba);
          expect(x - 120 * k).toBeGreaterThan(0);
          expect(x + 120 * k).toBeLessThan(viewport.width);
        }
        const [c] = cervatillos;
        await tocar(page, clima, c.x, c.y - 60 * c.k);
        await expect.poll(async () => (await datos(page)).alza, { timeout: 30000 }).toBeGreaterThan(0.6);
        expect((await datos(page)).sacudidas).toBe(0);
      });
    });
  }
});
