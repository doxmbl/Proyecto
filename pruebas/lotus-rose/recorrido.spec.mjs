/* El caballo en movimiento, a 360, 768 y 1440 px: aire según el scroll, cruce de la noche y quietud. */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar, donadores } from './datos/variantes.mjs';
import { vigilar, abrir, anchoSobrante, correr, parar } from './comun.mjs';

const LAGO = '#inicio [data-caballo]';
const NOCHE = '#redes [data-caballo]';

test.beforeEach(async ({ page }) => {
  await usar(page, (d) => { d.donadores = donadores(3); return d; });
});

const aire = (page, donde = LAGO) => page.locator(donde).getAttribute('data-aire');
const mira = (page) => page.locator(LAGO).getAttribute('data-mira');

/* ¿El dibujo del hueco es exactamente la pose aprobada de ese nombre? */
const esPose = (page, donde, nombre) => page.evaluate(async ([selector, pose]) => {
  const { crearSilueta } = await import('/js/caballo/silueta.js');
  const { POSES } = await import('/js/caballo/poses.js');
  const trazos = (raiz) => Array.from(raiz.querySelectorAll('[data-trazo] path'), (p) => p.getAttribute('d')).join();
  return trazos(document.querySelector(`${selector} .caballo`)) === trazos(crearSilueta(POSES[pose]));
}, [donde, nombre]);

const irA = (page, id) => page.evaluate((s) => window.scrollTo(0, document.getElementById(s).offsetTop), id);
const alFinal = (page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

test('parado reposa, despacio camina, deprisa galopa y al parar vuelve a reposar', async ({ page }) => {
  const problemas = vigilar(page);
  await abrir(page);
  await expect.poll(() => aire(page)).toBe('reposo');
  expect(await esPose(page, LAGO, 'reposo')).toBe(true);
  await expect(page.locator('.estela')).toHaveCount(0);

  await correr(page, 0.35, { vaiven: 0.3 });
  await expect.poll(() => aire(page)).toBe('paso');
  await page.waitForTimeout(500);
  expect(await aire(page)).toBe('paso');
  /* Con espera: el ciclo del paso pasa por el reposo una vez en cada vuelta. */
  await expect.poll(() => esPose(page, LAGO, 'reposo')).toBe(false);
  await expect(page.locator(`${LAGO} .estela i`)).toHaveCount(8);

  await correr(page, 3, { vaiven: 0.3 });
  await expect.poll(() => aire(page)).toBe('galope');
  await expect(page.locator(`${LAGO} .estela`)).toHaveCSS('opacity', '1');

  await parar(page);
  await expect.poll(() => aire(page)).toBe('reposo');
  await expect.poll(() => esPose(page, LAGO, 'reposo')).toBe(true);
  await expect(page.locator(`${LAGO} .estela`)).toHaveCSS('opacity', '0');
  expect(problemas).toEqual([]);
});

test('entre una pose y otra no hay saltos', async ({ page }) => {
  await abrir(page);
  /* Apunta, fotograma a fotograma, dónde está la mano cercana. */
  await page.evaluate(() => {
    const mano = document.querySelector('#inicio [data-trazo="pata-dc"]');
    window.__mano = [];
    const mirar = (ahora) => {
      const c = mano.getBBox();
      window.__mano.push([ahora, c.x, c.y + c.height]);
      window.requestAnimationFrame(mirar);
    };
    window.requestAnimationFrame(mirar);
  });
  await correr(page, 3, { vaiven: 0.3 });
  await page.waitForTimeout(900);
  await parar(page);
  await page.waitForTimeout(1200);
  const { mayor, recorrido, fotogramas } = await page.evaluate(() => {
    const m = window.__mano;
    let salto = 0;
    let cuantos = 0;
    for (let i = 1; i < m.length; i += 1) {
      /* Un fotograma atascado no es un salto del dibujo: solo cuentan los de ritmo normal. */
      if (m[i][0] - m[i - 1][0] > 40) continue;
      cuantos += 1;
      salto = Math.max(salto, Math.hypot(m[i][1] - m[i - 1][1], m[i][2] - m[i - 1][2]));
    }
    const xs = m.map((p) => p[1]);
    return { mayor: salto, recorrido: Math.max(...xs) - Math.min(...xs), fotogramas: cuantos };
  });
  expect(fotogramas).toBeGreaterThan(20);
  expect(recorrido).toBeGreaterThan(45); // la mano se movió de verdad
  expect(mayor).toBeLessThan(recorrido * 0.75);
});

test('en el celular el dibujo no se rehace en todos los fotogramas', async ({ page }) => {
  test.skip(page.viewportSize().width >= 768, 'solo en pantallas de celular');
  await abrir(page);
  await page.evaluate(() => {
    window.__cambios = [];
    /* La hora del fotograma, no la del reloj: es la misma que recibe el recorrido. */
    new MutationObserver(() => window.__cambios.push(document.timeline.currentTime))
      .observe(document.querySelector('#inicio [data-trazo="pata-dc"] path'), { attributes: true, attributeFilter: ['d'] });
  });
  await correr(page, 3, { vaiven: 0.3 });
  await page.waitForTimeout(1500);
  await parar(page);
  const pasos = await page.evaluate(() => window.__cambios.slice(1).map((t, i) => t - window.__cambios[i]));
  expect(pasos.length).toBeGreaterThan(10);
  expect(Math.min(...pasos)).toBeGreaterThanOrEqual(19.9);
});

test('al subir se da la vuelta y al parar vuelve a mirar al loto', async ({ page }) => {
  await abrir(page);
  await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.6));
  await expect.poll(() => aire(page)).toBe('reposo');
  await correr(page, -0.3);
  await expect.poll(() => mira(page)).toBe('derecha');
  await parar(page);
  await expect.poll(() => mira(page)).toBe('izquierda');
});

test('ni galopando, ni del revés, ni cruzando la noche se sale de la pantalla', async ({ page }) => {
  await abrir(page);
  /* Cada fotograma: ancho de la página y borde del dibujo del lago (el único sin escena que lo recorte). */
  await page.evaluate(() => {
    const dibujo = document.querySelector('#inicio .caballo > g');
    window.__sobra = 0;
    window.__fuera = 0;
    const mirar = () => {
      const raiz = document.documentElement;
      window.__sobra = Math.max(window.__sobra, raiz.scrollWidth - raiz.clientWidth);
      const c = dibujo.getBoundingClientRect();
      window.__fuera = Math.max(window.__fuera, c.right - raiz.clientWidth, -c.left);
      window.requestAnimationFrame(mirar);
    };
    window.requestAnimationFrame(mirar);
  });
  await correr(page, 3, { vaiven: 0.45 });
  await page.waitForTimeout(1800);
  await parar(page);
  await irA(page, 'redes');
  await expect.poll(() => aire(page, NOCHE), { timeout: 15000 }).toBe('tumbado');
  await alFinal(page);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => [window.__sobra, window.__fuera])).toEqual([0, 0]);
  expect(await anchoSobrante(page)).toBe(0);
});

test('las poses y los ciclos enteros caben en su lienzo, mirando a un lado y al otro', async ({ page }) => {
  await abrir(page);
  const fuera = await page.evaluate(async () => {
    const { crearSilueta, posar } = await import('/js/caballo/silueta.js');
    const { POSES, CICLOS, cicloEn } = await import('/js/caballo/poses.js');
    const salida = [];
    const todas = Object.entries(POSES);
    Object.keys(CICLOS).forEach((aire) => {
      for (let i = 0; i < 16; i += 1) todas.push([`${aire}-${i}`, cicloEn(CICLOS[aire], i / 16)]);
    });
    for (const [nombre, pose] of todas) {
      for (const lado of [1, -1]) {
        const dibujo = crearSilueta(pose, `caja-${nombre}-${lado}`);
        posar(dibujo, pose, lado);
        Object.assign(dibujo.style, { position: 'fixed', left: '0', top: '0', width: '420px', height: '380px', animation: 'none' });
        document.body.appendChild(dibujo);
        const marco = dibujo.getBoundingClientRect();
        const c = dibujo.querySelector(':scope > g').getBoundingClientRect();
        if (c.left < marco.left - 1 || c.right > marco.right + 1) salida.push([nombre, lado, c.left - marco.left, c.right - marco.left]);
        dibujo.remove();
      }
    }
    return salida;
  });
  expect(fuera).toEqual([]);
});

test('en el árbol cruza al galope desde la izquierda y acaba tumbado', async ({ page }) => {
  const problemas = vigilar(page);
  await abrir(page);
  const caja = () => page.locator(NOCHE).boundingBox();
  await irA(page, 'redes');
  await expect.poll(() => aire(page, NOCHE)).toBe('galope');
  const primera = await caja();
  await page.waitForTimeout(500);
  expect((await caja()).x).toBeGreaterThan(primera.x + 20);
  await expect(page.locator(NOCHE)).toHaveAttribute('data-mira', 'derecha');

  await expect.poll(() => aire(page, NOCHE), { timeout: 15000 }).toBe('tumbado');
  await expect.poll(() => esPose(page, NOCHE, 'tumbado'), { timeout: 15000 }).toBe(true);
  await expect(page.locator(NOCHE)).toHaveAttribute('data-mira', 'izquierda');
  /* Recién llegado, descansa al pie del árbol, por encima del texto. */
  const pie = await caja();
  const velo = await page.locator('.velo--e').boundingBox();
  expect(pie.y + pie.height).toBeLessThanOrEqual(velo.y + 4);

  /* Al final de la página sigue tumbado, entero en pantalla y junto al agradecimiento. */
  await alFinal(page);
  const alto = page.viewportSize().height;
  await expect.poll(async () => (await caja()).y).toBeGreaterThan(pie.y);
  await page.waitForTimeout(500);
  const final = await caja();
  expect(final.x).toBeGreaterThanOrEqual(0);
  expect(final.x + final.width).toBeLessThanOrEqual(page.viewportSize().width);
  expect(final.y + final.height).toBeLessThanOrEqual(alto);
  expect(await aire(page, NOCHE)).toBe('tumbado');
  await expect(page.locator('[data-gracias]')).toBeInViewport();

  /* Si se sube y se vuelve, lo repite. */
  await irA(page, 'directo');
  await expect.poll(() => aire(page, NOCHE)).toBe('reposo');
  await irA(page, 'redes');
  await expect.poll(() => aire(page, NOCHE)).toBe('galope');
  expect(problemas).toEqual([]);
});

test('al tocar el caballo del lago cabecea y vuelve al reposo, sin desplazar nada', async ({ page }) => {
  await abrir(page);
  await expect.poll(() => aire(page)).toBe('reposo');
  const r = await page.locator(LAGO).boundingBox();
  /* Posar el dedo o el botón todavía no es tocarlo: así empieza también un desplazamiento. */
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(400);
  expect(await esPose(page, LAGO, 'reposo')).toBe(true);
  await page.mouse.up();
  await expect.poll(() => esPose(page, LAGO, 'reposo')).toBe(false);
  await expect.poll(() => esPose(page, LAGO, 'reposo'), { timeout: 10000 }).toBe(true);
  expect(await page.evaluate(() => window.pageYOffset)).toBe(0);
});

test('"Pausar movimiento" en pleno galope lo deja en reposo y sin estela', async ({ page }) => {
  await abrir(page);
  await correr(page, 3, { vaiven: 0.3 });
  await expect.poll(() => aire(page)).toBe('galope');
  /* Por código: con la página moviéndose, un clic del ratón no encontraría el botón quieto. */
  await page.evaluate(() => document.querySelector('.pausa').click());
  await expect(page.locator(LAGO)).toHaveAttribute('data-aire', 'reposo');
  await expect(page.locator('.estela')).toHaveCount(0);
  expect(await esPose(page, LAGO, 'reposo')).toBe(true);
  await page.waitForTimeout(600); // sigue desplazándose: no se vuelve a mover
  expect(await aire(page)).toBe('reposo');
  expect(await esPose(page, LAGO, 'reposo')).toBe(true);

  await page.evaluate(() => document.querySelector('.pausa').click());
  await expect.poll(() => aire(page)).toBe('galope');
  await parar(page);
});

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('ni galope ni estela ni cruce: reposo en los lugares y tumbado bajo el árbol', async ({ page }) => {
    await abrir(page);
    await correr(page, 3, { vaiven: 0.3 });
    await page.waitForTimeout(700);
    expect(await aire(page)).toBe('reposo');
    expect(await esPose(page, LAGO, 'reposo')).toBe(true);
    await parar(page);

    await irA(page, 'redes');
    const antes = await page.locator(NOCHE).evaluate((n) => [n.style.transform, n.getAttribute('data-aire')]);
    expect(antes).toEqual(['', 'tumbado']);
    expect(await esPose(page, NOCHE, 'tumbado')).toBe(true);
    await expect(page.locator('.estela')).toHaveCount(0);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});
