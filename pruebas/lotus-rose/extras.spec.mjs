/* Insignias, nivel, efecto de habilidad, música, toques que no cuentan y portada en pantallas bajas. */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar } from './datos/variantes.mjs';
import { vigilar, abrir, irA } from './comun.mjs';

const CINCO = [{ nombre: 'Brote', desde: 1 }, { nombre: 'Capullo', desde: 20 }, { nombre: 'Flor', desde: 50 },
  { nombre: 'Loto Dorado', desde: 100 }, { nombre: 'Loto Eterno', desde: 200 }];
/* contenido.js de prueba: parte de la variante base y cambia lo que haga falta. */
const con = (page, cambiar = () => {}) => usar(page, (d) => {
  cambiar(d);
  return d;
});
const conMusica = (page) => con(page, (d) => { d.musica = true; });
const abrirMenu = (page) => page.getByRole('button', { name: 'Menú' }).click();

test.describe('insignias de rango', () => {
  test('cada monto, justo en los límites, lleva su rango y su flor', async ({ page }) => {
    const casos = [[0.5, null], [1, 'Brote'], [19.99, 'Brote'], [20, 'Capullo'], [49, 'Capullo'], [50, 'Flor'],
      [99, 'Flor'], [100, 'Loto Dorado'], [199, 'Loto Dorado'], [200, 'Loto Eterno'], [1000, 'Loto Eterno']];
    await con(page, (d) => {
      d.rangos = CINCO;
      d.donadores = casos.map(([monto], i) => ({ nombre: `EJEMPLO ${i}`, monto, mensaje: '' }));
    });
    await abrir(page);
    const mas = page.getByRole('button', { name: 'Ver más farolitos' });
    while (await mas.isVisible()) await mas.evaluate((b) => b.click());
    const vistos = await page.locator('.puesto, .farol').evaluateAll((nodos) => nodos.map((n) => {
      const rango = n.querySelector('.puesto__rango, .farol__rango');
      return [n.querySelector('.puesto__nombre, .farol__nombre').textContent, rango && rango.textContent,
        rango && rango.querySelector('svg.insignia').dataset.flor];
    }));
    expect(vistos.length).toBe(casos.length);
    for (const [i, [, rango]] of casos.entries()) {
      const visto = vistos.find(([nombre]) => nombre === `EJEMPLO ${i}`);
      expect(visto.slice(1), `monto ${casos[i][0]}`).toEqual([rango, rango && rango.toLowerCase().replace(' ', '-')]);
    }
    /* Cinco dibujos distintos, no solo cinco etiquetas. */
    const dibujos = await page.locator('svg.insignia').evaluateAll((nodos) => [...new Set(nodos.map((n) => n.innerHTML))].length);
    expect(dibujos).toBe(5);
  });

  test('con nombres propios, la flor sigue el lugar en la lista', async ({ page }) => {
    await con(page, (d) => {
      d.rangos = [{ nombre: 'Semilla', desde: 1 }, { nombre: 'Rocío', desde: 15 }, { nombre: 'Luna', desde: 25 }];
    });
    await abrir(page);
    const flores = await page.locator('.puesto').evaluateAll((nodos) => nodos.map((n) =>
      [n.querySelector('.puesto__rango').textContent, n.querySelector('svg.insignia').dataset.flor]));
    expect(flores).toEqual([['Luna', 'flor'], ['Rocío', 'capullo'], ['Semilla', 'brote']]);
  });
});

test.describe('nivel de seguidores', () => {
  const casos = [
    [1000, 'Nivel 1', 'Faltan 1,000 para el nivel 2 (meta: 5,000)'],
    [2000, 'Nivel 2', 'Faltan 1,000 para el nivel 3 (meta: 5,000)'],
    [4999, 'Nivel 4', 'Falta 1 para el nivel 5 (meta: 5,000)'],
    [5000, 'Nivel 5', '¡Meta de 5,000 cumplida!'],
  ];
  for (const [cifra, nivel, nota] of casos) {
    test(`${cifra} seguidores es ${nivel}`, async ({ page }) => {
      await con(page, (d) => { d.seguidores.cifra = cifra; });
      await abrir(page);
      await expect(page.locator('.nivel')).toHaveText(nivel);
      await expect(page.locator('[data-seguidores] .nota')).toHaveText(nota);
      await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', new RegExp(`^${nivel}:`));
    });
  }
});

test.describe('efecto de habilidad', () => {
  test('aparece, dura menos de un segundo y el enlace va al momento', async ({ page }) => {
    const problemas = vigilar(page);
    await abrir(page);
    await page.locator('[data-al-directo]').click();
    expect(new URL(page.url()).hash).toBe('#directo');
    const efecto = page.locator('.habilidad');
    await expect(efecto).toHaveCount(1);
    await expect(efecto).toHaveCSS('pointer-events', 'none');
    await expect(efecto).toHaveCount(0, { timeout: 1000 });
    const duraciones = await page.evaluate(() => [...document.styleSheets].flatMap((h) => [...h.cssRules])
      .filter((r) => r.selectorText && r.selectorText.startsWith('.habilidad'))
      .map((r) => parseFloat(r.style.animationDuration) || 0));
    expect(Math.max(...duraciones)).toBeGreaterThan(0);
    expect(Math.max(...duraciones)).toBeLessThan(1);
    expect(problemas).toEqual([]);
  });

  test('un enlace a otra pestaña se abre igual', async ({ page, context }) => {
    await context.route('https://example.com/**', (r) => r.fulfill({ contentType: 'text/html', body: 'ok' }));
    await con(page);
    await abrir(page);
    const enlace = page.getByRole('link', { name: /Instagram/ });
    await enlace.scrollIntoViewIfNeeded();
    const nueva = context.waitForEvent('page');
    await enlace.click({ force: true }); // la luciérnaga flota sin parar: para Playwright nunca está quieta
    await (await nueva).close();
    await expect(page.locator('.habilidad')).toHaveCount(0, { timeout: 1000 });
  });

  test('con movimiento reducido solo cambia el brillo', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrir(page);
    const boton = page.locator('[data-al-directo]');
    await boton.click();
    await expect(boton).toHaveClass(/brillo/);
    await expect(page.locator('.habilidad')).toHaveCount(0);
    await expect(boton).not.toHaveClass(/brillo/, { timeout: 1000 });
  });
});

test.describe('música', () => {
  /* Cuenta los contextos de audio que crea la página, sin cambiar lo que hacen. */
  const espiarAudio = (page) => page.addInitScript(() => {
    window.__audios = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(...a) {
        super(...a);
        window.__audios.push(this);
      }
    };
  });
  const estado = (page) => page.evaluate(() => window.__audios.map((c) => c.state).join());
  const taparPestana = (page, oculta) => page.evaluate((si) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => si });
    document.dispatchEvent(new Event('visibilitychange'));
  }, oculta);

  test('nada de audio antes de tocar; se enciende, se apaga y calla con la pestaña oculta', async ({ page }) => {
    const problemas = vigilar(page);
    const pedidos = [];
    page.on('request', (r) => pedidos.push(r.url()));
    await espiarAudio(page);
    await conMusica(page);
    await abrir(page);
    await abrirMenu(page);
    const boton = page.getByRole('button', { name: 'Música' });
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    const caja = await boton.locator('.musica__flor').boundingBox();
    expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44);
    await page.waitForTimeout(500);
    expect(await estado(page)).toBe('');
    expect(pedidos.filter((u) => u.endsWith('/js/musica.js'))).toEqual([]);

    await boton.click();
    await expect(boton).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => estado(page)).toBe('running');
    expect(pedidos.filter((u) => u.endsWith('/js/musica.js')).length).toBe(1);
    await taparPestana(page, true);
    await expect.poll(() => estado(page)).toBe('suspended');
    await taparPestana(page, false);
    await expect.poll(() => estado(page)).toBe('running');

    /* Con un reproductor abierto en la página, la música se calla. */
    await page.evaluate(() => document.getElementById('contenido').appendChild(document.createElement('iframe')));
    await expect.poll(() => estado(page)).toBe('suspended');
    await page.evaluate(() => document.querySelector('#contenido > iframe').remove());
    await expect.poll(() => estado(page)).toBe('running');

    await boton.click();
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => estado(page)).toBe('suspended');
    await taparPestana(page, true);
    await taparPestana(page, false);
    await page.waitForTimeout(300);
    expect(await estado(page)).toBe('suspended');
    expect(problemas).toEqual([]);
  });

  test('si el navegador no da audio, el botón sigue en "apagada" y no hay errores', async ({ page }) => {
    const problemas = vigilar(page);
    await page.addInitScript(() => {
      window.AudioContext = class { constructor() { throw new Error('sin audio'); } };
    });
    await conMusica(page);
    await abrir(page);
    await abrirMenu(page);
    const boton = page.getByRole('button', { name: 'Música' });
    await boton.click();
    await expect(boton).toHaveAttribute('aria-pressed', 'false');
    await expect(boton.locator('.musica__estado')).toHaveText('apagada');
    expect(problemas).toEqual([]);
  });

  test('con musica: false no hay botón', async ({ page }) => {
    await con(page);
    await abrir(page);
    await abrirMenu(page);
    await expect(page.locator('.musica')).toBeHidden();
  });

  test('el canto de los pajaritos solo suena con la música encendida', async ({ page }) => {
    await page.addInitScript(() => {
      window.__voces = 0;
      const crear = window.AudioContext.prototype.createOscillator;
      window.AudioContext.prototype.createOscillator = function contar() {
        window.__voces += 1;
        return crear.call(this);
      };
    });
    await conMusica(page);
    await abrir(page);
    const trinar = () => page.evaluate(async () => {
      const antes = window.__voces;
      (await import('/js/sonido.js')).trinar();
      return window.__voces - antes;
    });
    expect(await trinar()).toBe(0);
    await abrirMenu(page);
    await page.getByRole('button', { name: 'Música' }).click();
    await expect.poll(() => page.evaluate(() => window.__voces)).toBeGreaterThan(0);
    expect(await trinar()).toBe(3);
    await page.getByRole('button', { name: 'Música' }).click();
    expect(await trinar()).toBe(0);
  });
});

test('tocar un botón de EJEMPLO o arrastrar no sacude el árbol que hay detrás; tocar el paisaje, sí', async ({ page }) => {
  await con(page);
  await abrir(page);
  await irA(page, 'redes');
  const cuenta = page.locator('[data-loto-cuenta]');
  const senal = await page.locator('#redes .arbol .senal').evaluate((n) => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top }; });
  const clic = (selector, antes = 0) => page.evaluate(([sel, { x, y }, dy]) => {
    const nodo = document.querySelector(sel);
    nodo.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, clientX: x, clientY: y + dy }));
    nodo.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x, clientY: y }));
  }, [selector, senal, antes]);
  await clic('#redes .luciernaga.sin-enlace');
  await clic('#redes', 60);
  await page.waitForTimeout(1800); // lo que tardaría el pétalo en llegar
  await expect(cuenta).toHaveText('0 de 5 pétalos');
  await clic('#redes');
  await expect(cuenta).toHaveText('1 de 5 pétalos', { timeout: 5000 });
});

for (const viewport of [{ width: 1024, height: 600 }, { width: 1280, height: 650 }]) {
  test.describe(`portada a ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test('el nombre y el botón del directo se ven sin bajar', async ({ page }) => {
      await abrir(page);
      await expect(page.locator('h1')).toBeInViewport({ ratio: 1 });
      await expect(page.locator('[data-al-directo]')).toBeInViewport({ ratio: 1 });
    });
  });
}
