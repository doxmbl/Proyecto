/*
  Fase 5 sobre la página (sin 3D): insignias, nivel, efecto de habilidad, música, mariposas,
  árboles de la base y el botón de la portada en pantallas bajas.
*/
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar } from './datos/variantes.mjs';
import { vigilar, abrir } from './comun.mjs';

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
    [4999, 'Nivel 4', 'Faltan 1 para el nivel 5 (meta: 5,000)'],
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

test.describe('mariposas', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const primera = (page) => page.locator('.mariposa').first().evaluate((n) => {
    const r = n.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });

  test('siguen al cursor con retraso, no recogen toques y se van al quedarse quieto', async ({ page }) => {
    const problemas = vigilar(page);
    await abrir(page);
    await expect(page.locator('.mariposa')).toHaveCount(0);
    await page.mouse.move(200, 400);
    await expect(page.locator('.mariposa')).toHaveCount(4);
    await expect(page.locator('.mariposa--azul')).toHaveCount(2);
    await expect(page.locator('.mariposa--rosa')).toHaveCount(2);
    await page.mouse.move(1100, 300);
    expect(Math.abs((await primera(page)).x - 1100)).toBeGreaterThan(150);
    await expect.poll(async () => Math.abs((await primera(page)).x - 1100), { intervals: [100] }).toBeLessThan(120);
    const donde = await primera(page);
    expect(await page.evaluate(({ x, y }) => Boolean(document.elementFromPoint(x, y).closest('.mariposas')), donde)).toBe(false);
    await expect(page.locator('.mariposas')).toHaveClass(/mariposas--fuera/, { timeout: 6000 });
    await expect(page.locator('.mariposas')).toHaveCSS('opacity', '0');
    expect(problemas).toEqual([]);
  });

  test('con movimiento reducido no salen', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrir(page);
    await page.mouse.move(200, 400);
    await page.mouse.move(600, 300);
    await page.waitForTimeout(300);
    await expect(page.locator('.mariposa')).toHaveCount(0);
  });

  test('al pausar el movimiento o ir justo de fotogramas, desaparecen', async ({ page }) => {
    await abrir(page);
    await page.mouse.move(200, 400);
    await expect(page.locator('.mariposa')).toHaveCount(4);
    await abrirMenu(page);
    const pausa = page.getByRole('button', { name: 'Pausar movimiento' });
    await pausa.click();
    await expect(page.locator('.mariposa')).toHaveCount(0);
    await pausa.click();
    await page.mouse.move(300, 400);
    await expect(page.locator('.mariposa')).toHaveCount(4);
    await page.evaluate(async () => (await import('/js/estado.js')).quitarExtras());
    await expect(page.locator('.mariposa')).toHaveCount(0);
    await page.mouse.move(700, 400);
    await page.waitForTimeout(200);
    await expect(page.locator('.mariposa')).toHaveCount(0);
  });
});

test('un parón suelto no quita los adornos; ir lento de verdad, sí', async ({ page }) => {
  await page.route('**/vendor/three/**', (r) => r.abort()); // solo se prueba el bucle de fuera del 3D
  await con(page);
  await page.goto('/');
  /* Reloj fingido: cada fotograma dura lo que diga `duracion`, tarde lo que tarde el de verdad. */
  const quedan = (cual) => page.evaluate(async (caso) => {
    const { animar } = await import('/js/bucle.js');
    const { hayExtras } = await import('/js/estado.js');
    const duracion = caso === 'parones' ? (n) => (n % 40 ? 16 : 400) : () => 40;
    const real = window.requestAnimationFrame;
    let marca = window.performance.now();
    let n = 0;
    window.requestAnimationFrame = (fn) => real.call(window, () => { fn(marca); });
    await new Promise((listo) => {
      animar(() => {
        n += 1;
        marca += duracion(n);
        if (n < 260) return true;
        listo();
        return false;
      });
    });
    window.requestAnimationFrame = real;
    return hayExtras();
  }, cual);
  expect(await quedan('parones')).toBe(true);
  expect(await quedan('lento')).toBe(false);
});

test.describe('mariposas con el dedo', () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true });

  test('son dos, no frenan el desplazamiento y arrastrar el dedo no sacude árboles', async ({ page, context }) => {
    await abrir(page);
    const sesion = await context.newCDPSession(page);
    const dedo = (type, y) => sesion.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 60, y }] });
    await dedo('touchStart', 500); // empieza sobre el sauce
    for (let i = 1; i <= 10; i += 1) await dedo('touchMove', 500 - i * 35);
    await dedo('touchEnd');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
    await expect(page.locator('.mariposa')).toHaveCount(2);
    await expect(page.locator('.hojita')).toHaveCount(0);
  });
});

test.describe('árboles sin 3D', () => {
  test.use({ viewport: { width: 1280, height: 800 } });
  const SAUCE = { x: 110, y: 170 };
  const hojas = (page) => page.locator('.hojita');

  test('el sauce suelta hojas al tocarlo, con tope, y el cursor lo dice', async ({ page }) => {
    const problemas = vigilar(page);
    await abrir(page);
    await page.mouse.move(SAUCE.x, SAUCE.y);
    await expect(page.locator('#inicio')).toHaveCSS('cursor', 'pointer');
    await page.mouse.click(SAUCE.x, SAUCE.y);
    await expect(page.locator('.hojita--sauce').first()).toBeAttached();
    for (let i = 0; i < 12; i += 1) await page.mouse.click(SAUCE.x, SAUCE.y);
    expect(await hojas(page).count()).toBeLessThanOrEqual(30);
    await expect(hojas(page)).toHaveCount(0, { timeout: 6000 });
    expect(problemas).toEqual([]);
  });

  test('ni un arrastre, ni un botón, ni el movimiento reducido sacuden nada', async ({ page }) => {
    await abrir(page);
    await page.mouse.move(SAUCE.x, SAUCE.y);
    await expect(hojas(page)).toHaveCount(2); // las del cursor
    await expect(hojas(page)).toHaveCount(0, { timeout: 6000 });
    /* Arrastrar con el ratón: el cursor puede soltar sus dos hojas, pero no hay toque. */
    await page.mouse.move(SAUCE.x, SAUCE.y);
    await page.mouse.down();
    await page.mouse.move(SAUCE.x + 10, SAUCE.y + 60);
    await page.mouse.up();
    expect(await hojas(page).count()).toBeLessThanOrEqual(2);
    await expect(hojas(page)).toHaveCount(0, { timeout: 6000 });
    await page.locator('[data-al-directo]').click();
    expect(await hojas(page).count()).toBe(0);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.click(SAUCE.x, SAUCE.y);
    expect(await hojas(page).count()).toBe(0);
  });
});

test('un botón de EJEMPLO, aunque no enlace, no sacude el árbol que tiene detrás', async ({ page }) => {
  await con(page);
  await abrir(page);
  await page.evaluate(() => window.scrollTo(0, document.getElementById('redes').offsetTop));
  const hojasAlTocar = (selector) => page.evaluate((sel) => {
    const r = document.querySelector('#redes .escena').getBoundingClientRect();
    document.querySelector(sel).dispatchEvent(new MouseEvent('click', {
      bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height * 0.3,
    }));
    return document.querySelectorAll('.hojita').length;
  }, selector);
  expect(await hojasAlTocar('#redes .luciernaga.sin-enlace')).toBe(0);
  expect(await hojasAlTocar('#redes')).toBeGreaterThan(0);
});

test('tocar el paisaje no oscurece la sección entera (resalte de toque del iPhone)', async ({ page }) => {
  await abrir(page);
  const resaltes = await page.evaluate(() => Array.from(document.querySelectorAll('.lugar'), (n) => getComputedStyle(n).webkitTapHighlightColor));
  expect(new Set(resaltes)).toEqual(new Set(['rgba(0, 0, 0, 0)']));
  expect(await page.locator('[data-al-directo]').evaluate((n) => getComputedStyle(n).webkitTapHighlightColor)).not.toBe('rgba(0, 0, 0, 0)');
});

test.describe('portada en pantallas bajas', () => {
  for (const viewport of [{ width: 1024, height: 600 }, { width: 1280, height: 650 }]) {
    test.describe(`${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport });

      test('el botón del directo se ve sin bajar', async ({ page }) => {
        await abrir(page);
        const caja = await page.locator('[data-al-directo]').boundingBox();
        expect(caja.y + caja.height).toBeLessThanOrEqual(viewport.height);
        const h1 = await page.locator('h1').boundingBox();
        expect(h1.y).toBeGreaterThanOrEqual(0);
      });
    });
  }
});

test.describe('rendimiento del caballo', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('quieto o fuera de pantalla no vuelve a calcular sus trazos', async ({ page }) => {
    await abrir(page);
    const contar = () => page.evaluate(() => new Promise((listo) => {
      let cambios = 0;
      const mirar = new MutationObserver((lista) => { cambios += lista.filter((m) => m.attributeName === 'd').length; });
      document.querySelectorAll('[data-caballo]').forEach((n) => mirar.observe(n, { subtree: true, attributes: true }));
      window.setTimeout(() => { mirar.disconnect(); listo(cambios); }, 700);
    }));
    await page.waitForTimeout(1500);
    expect(await contar()).toBe(0);
    /* Mientras se baja, solo se redibujan los caballos a la vista. */
    const fuera = await page.evaluate(() => new Promise((listo) => {
      let malos = 0;
      const mirar = new MutationObserver((lista) => lista.forEach((m) => {
        if (m.attributeName !== 'd') return;
        const r = m.target.closest('[data-caballo]').getBoundingClientRect();
        if (r.bottom < -200 || r.top > window.innerHeight + 200) malos += 1;
      }));
      document.querySelectorAll('[data-caballo]').forEach((n) => mirar.observe(n, { subtree: true, attributes: true }));
      let y = 0;
      const paso = window.setInterval(() => {
        y += 120;
        window.scrollTo(0, y);
        if (y < 1800) return;
        window.clearInterval(paso);
        mirar.disconnect();
        listo(malos);
      }, 60);
    }));
    expect(fuera).toBe(0);
  });
});
