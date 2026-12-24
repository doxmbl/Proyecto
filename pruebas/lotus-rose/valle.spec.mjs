/* El valle: que carga, que está vivo, que el caballo lo recorre, que los árboles se mueven por partes y que el loto florece. */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar } from './datos/variantes.mjs';
import { glbDePrueba } from './datos/glb.mjs';
import { vigilar, abrir, irA, recorrer, caballo, anchoSobrante, medirContraste } from './comun.mjs';

const LUGARES = ['inicio', 'donadores', 'videos', 'directo', 'redes'];
const LETRAS = 'abcde';

for (const [clase, viewport] of [['movil', { width: 390, height: 844 }], ['pc', { width: 1440, height: 900 }]]) {
  test.describe(clase, () => {
    test.use({ viewport, deviceScaleFactor: 1, hasTouch: clase === 'movil', isMobile: clase === 'movil' });

    test('carga sin errores, sin scroll horizontal, botones de 44 px y capturas', async ({ page }, info) => {
      const problemas = vigilar(page);
      await abrir(page);
      await expect(page.locator('.corcel')).toHaveAttribute('data-haciendo', /./);
      await recorrer(page, 14, async () => expect(await anchoSobrante(page)).toBeLessThanOrEqual(0));
      for (const [i, id] of LUGARES.entries()) {
        await irA(page, id, 0);
        await page.waitForTimeout(1100);
        await page.screenshot({ path: `${info.config.rootDir}/capturas/final/${clase}-${LETRAS[i]}.png` });
      }
      const chicos = await page.evaluate(() => Array.from(document.querySelectorAll('a[href], button'))
        .filter((n) => n.getClientRects().length && !n.classList.contains('saltar') && getComputedStyle(n).visibility !== 'hidden')
        .map((n) => [n.textContent.trim() || n.getAttribute('aria-label'), n.offsetWidth, n.offsetHeight]).filter(([, w, h]) => w < 44 || h < 44));
      expect(chicos).toEqual([]);
      expect(problemas).toEqual([]);
    });

    test('todo el texto con contraste AA sobre lo que tiene detrás', async ({ page, context }) => {
      await abrir(page);
      await page.waitForTimeout(1200);
      const { fallos, minimo, medidos } = await medirContraste(page, context);
      console.log(`      contraste ${clase}: ${medidos} mediciones, mínimo ${minimo.toFixed(2)}`);
      expect(fallos).toEqual([]);
    });
  });
}

for (const [width, height] of [[360, 640], [768, 1024]]) {
  test(`a ${width}x${height}: consola limpia, sin scroll horizontal y con contraste AA`, async ({ page, context }) => {
    const problemas = vigilar(page);
    await page.setViewportSize({ width, height });
    await abrir(page);
    await recorrer(page, 14, async () => expect(await anchoSobrante(page)).toBeLessThanOrEqual(0));
    const { fallos, minimo, medidos } = await medirContraste(page, context);
    console.log(`      contraste ${width}: ${medidos} mediciones, mínimo ${minimo.toFixed(2)}`);
    expect(fallos).toEqual([]);
    expect(problemas).toEqual([]);
  });
}

/*
  Lo pintado del caballo (sus píxeles, no su caja) contra cada texto y cada botón. Detrás de las letras
  puede pasar; por delante, solo dentro de la vereda, donde la bruma ya se las ha llevado.
*/
const tapados = (page) => page.evaluate(async () => {
  const mapa = document.createElement('canvas');
  const g = mapa.getContext('2d', { willReadFrequently: true });
  const fin = document.documentElement.scrollHeight - window.innerHeight;
  const tope = window.innerHeight - document.querySelector('.vereda').offsetHeight;
  const cuadro = () => new Promise((listo) => { requestAnimationFrame(listo); });
  const lugares = Array.from(document.querySelectorAll('.lugar'));
  const visto = {};
  const fallos = new Set();
  const paradas = Array.from({ length: 81 }, (_, i) => (fin * i) / 80);
  for (const meta of paradas.concat(paradas.slice().reverse().filter((_, i) => i % 3 === 0))) {
    const desde = window.pageYOffset;
    for (let k = 1; k <= 6; k += 1) { window.scrollTo(0, desde + ((meta - desde) * k) / 6); await cuadro(); }
    const corcel = document.querySelector('.corcel');
    const r = corcel.getBoundingClientRect();
    mapa.width = 90;
    mapa.height = Math.round((90 * r.height) / r.width);
    g.drawImage(corcel.querySelector('canvas'), 0, 0, mapa.width, mapa.height);
    const datos = g.getImageData(0, 0, mapa.width, mapa.height).data;
    const puntos = [];
    for (let i = 0; i < datos.length / 4; i += 1) {
      if (datos[i * 4 + 3] > 90) puntos.push([r.left + ((i % 90) + 0.5) * (r.width / 90), r.top + (Math.floor(i / 90) + 0.5) * (r.width / 90)]);
    }
    const dentro = puntos.filter(([x, y]) => x >= 0 && x <= window.innerWidth && y >= 0 && y <= window.innerHeight).length;
    if (!puntos.length || dentro < puntos.length * 0.9) fallos.add(`el caballo no se ve entero a ${Math.round(window.pageYOffset)} px`);
    const lugar = lugares.filter((l) => l.getBoundingClientRect().top < window.innerHeight * 0.55).pop().id;
    visto[lugar] = (visto[lugar] || 0) + 1;
    if (corcel.classList.contains('corcel--escena')) continue; // va por detrás de todo lo que se lee
    const altos = puntos.filter(([, y]) => y < tope);
    if (!altos.length) continue;
    document.querySelectorAll('main h1, main h2, main h3, main p, main strong, main li, main a, main button:not(.arbol)').forEach((n) => {
      if (n.closest('[aria-hidden="true"], [hidden]') || !n.textContent.trim()) return;
      const rango = document.createRange();
      rango.selectNodeContents(n);
      const cajas = n.matches('a, button') ? [n.getBoundingClientRect()] : Array.from(rango.getClientRects());
      const pisa = cajas.some((c) => altos.filter(([x, y]) => x > c.left && x < c.right && y > c.top && y < c.bottom).length > 4);
      if (pisa) fallos.add(`${n.textContent.trim().slice(0, 40)} · a ${Math.round(window.pageYOffset)} px`);
    });
  }
  return { fallos: Array.from(fallos), visto };
});
for (const [width, height] of [[390, 844], [360, 640], [1440, 900]]) {
  test(`a ${width}x${height} el caballo está en los cinco lugares y nunca pasa por delante de un texto o un botón`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await abrir(page);
    await expect(page.locator('.corcel')).toHaveAttribute('data-haciendo', /./);
    const { fallos, visto } = await tapados(page);
    expect(Object.keys(visto).sort()).toEqual([...LUGARES].sort());
    expect(fallos).toEqual([]);
  });
}

const correr = (page, hasta, ms) => page.evaluate(([y1, dura]) => new Promise((listo) => {
  const y0 = window.pageYOffset;
  const t0 = performance.now();
  const paso = (t) => {
    const u = Math.min(1, (t - t0) / dura);
    window.scrollTo(0, y0 + (y1 - y0) * u);
    if (u < 1) requestAnimationFrame(paso); else listo();
  };
  requestAnimationFrame(paso);
}), [hasta, ms]);

test('el caballo recorre todo el valle de una vez: baja, cruza los vados, vuelve y se tumba', async ({ page }) => {
  await abrir(page);
  await expect(page.locator('.corcel')).toHaveCount(1); // es uno solo, no uno por lugar
  await expect(page.locator('.corcel')).toHaveAttribute('data-haciendo', /./);
  const marca = await page.locator('.corcel').evaluateHandle((n) => n);
  const fin = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  const vistos = [];
  const mirar = async () => vistos.push({ ...(await caballo(page)), y: await page.evaluate(() => window.pageYOffset) });

  const bajada = correr(page, fin * 0.86, 5200);
  for (let i = 0; i < 14; i += 1) { await page.waitForTimeout(330); await mirar(); }
  await bajada;
  const enCamino = vistos.filter((v) => v.y > 500);
  expect(enCamino.length).toBeGreaterThan(8);
  enCamino.forEach((v) => {
    expect(v.aire, `a ${v.y.toFixed(0)} px`).not.toBe('reposo');
    expect(v.mira).toBe('derecha');
    /* Siempre a la vista, en el tercio de abajo. */
    expect(v.izquierda).toBeGreaterThan(-20);
    expect(v.derecha).toBeLessThan(410);
    expect(v.y > 500 && v.abajo).toBeGreaterThan(844 * 0.66);
  });
  /* Sin saltos ni reinicios: entre una mirada y la siguiente no cambia de sitio de golpe. */
  enCamino.slice(1).forEach((v, i) => expect(Math.abs(v.x - enCamino[i].x)).toBeLessThan(140));

  await correr(page, fin * 0.4, 1600);
  expect((await caballo(page)).mira).toBe('izquierda');
  const fin2 = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await correr(page, fin2, 1500);
  await expect(page.locator('.corcel')).toHaveAttribute('data-aire', 'tumbado', { timeout: 6000 });
  expect(await marca.evaluate((n) => n.isConnected)).toBe(true);
});

test('parado también está vivo; tocarle relincha y tocar el suelo lo trae; nunca tapa un botón', async ({ page }) => {
  await abrir(page);
  await irA(page, 'donadores', 60);
  await page.waitForTimeout(1200);
  const foto = () => page.locator('.corcel__lienzo').evaluate((c) => c.toDataURL().length + c.toDataURL().slice(-4000));
  const a = await foto();
  await page.waitForTimeout(500);
  expect(await foto()).not.toBe(a);
  const antes = await caballo(page);
  await page.mouse.click(antes.x, antes.y);
  await expect(page.locator('.corcel')).toHaveAttribute('data-haciendo', 'salto');
  await expect(page.locator('.corcel')).not.toHaveAttribute('data-haciendo', 'salto', { timeout: 3000 });
  await page.mouse.click(340, 815);
  await expect.poll(async () => (await caballo(page)).x, { timeout: 3000 }).toBeGreaterThan(280);
  /* Deja pasar todos los toques: está encima solo a la vista. */
  await expect(page.locator('.corcel')).toHaveCSS('pointer-events', 'none');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('[data-al-directo]').click();
  await expect.poll(() => page.evaluate(() => window.location.hash)).toBe('#directo');
});

test('cada árbol se mueve por partes y entrega su pétalo; con los cinco florece el loto', async ({ page }) => {
  const problemas = vigilar(page);
  await abrir(page);
  const partes = {};
  for (const [i, id] of LUGARES.entries()) {
    await irA(page, id);
    const boton = page.locator(`#${id} .arbol:not(.arbol--dado)`).first();
    const { x, y, nombre } = await boton.evaluate((n) => {
      const s = n.querySelector('.senal').getBoundingClientRect();
      return { x: s.left, y: s.top, nombre: n.dataset.arbol };
    });
    await page.mouse.click(x, y + 4);
    /* Varias piezas del mismo árbol, cada una con su giro: no se sacude como un bloque. */
    await expect.poll(async () => {
      const giros = await page.locator(`#${id} [data-de="${nombre}"]`).evaluateAll((n) => n.map((p) => getComputedStyle(p).transform).filter((t) => t !== 'none'));
      partes[id] = Math.max(partes[id] || 0, new Set(giros).size);
      return partes[id];
    }, { intervals: [60], timeout: 1500 }).toBeGreaterThanOrEqual(3);
    await expect(page.locator('[data-loto-cuenta]')).toHaveText(`${i + 1} de 5 pétalos`, { timeout: 5000 });
  }
  console.log(`      piezas en movimiento por árbol: ${JSON.stringify(partes)}`);
  await expect(page.locator('.loto')).toHaveClass(/loto--florecido/);
  await expect(page.locator('[data-despertado]')).toBeVisible();
  await expect(page.locator('[data-despertado-mensaje]')).toContainText('EJEMPLO');
  await page.reload();
  await expect(page.locator('.loto')).toHaveClass(/loto--florecido/); // se recuerda
  await page.locator('.loto').click();
  await page.getByRole('button', { name: 'Empezar otra vez' }).click();
  await expect(page.locator('[data-loto-cuenta]')).toHaveText('0 de 5 pétalos');
  expect(problemas).toEqual([]);
});

test('los animales contestan y el teclado también sacude', async ({ page }) => {
  await abrir(page);
  await irA(page, 'videos', 60);
  const r = await page.locator('.zorro').evaluate((n) => { const c = n.getBoundingClientRect(); return { x: Math.max(12, c.left + c.width * 0.4), y: c.top + c.height * 0.5 }; });
  await page.mouse.click(r.x, r.y);
  await expect.poll(() => page.locator('.zorro__ojo').evaluate((n) => Number(getComputedStyle(n).opacity)), { intervals: [60] }).toBeGreaterThan(0.5);
  await page.locator('[data-arbol="glicina"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-loto-cuenta]')).toHaveText('1 de 5 pétalos', { timeout: 4000 });
});

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('el valle duerme, lo dice, responde con suavidad y se despierta con un botón', async ({ page }) => {
    await abrir(page);
    await expect(page.locator('.caballo-quieto.relevado')).toHaveCount(1); // el caballo dibujado ya está en su sitio
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
    const aviso = page.getByRole('button', { name: 'El valle duerme. Despertarlo' });
    await expect(aviso).toBeVisible();
    /* El aviso no tapa nada que se lea o se pulse. */
    const cruces = await aviso.evaluate((b) => {
      const r = b.getBoundingClientRect();
      return Array.from(document.querySelectorAll('#inicio h1, #inicio p, #inicio a, .barra > *')).filter((n) => {
        const o = n.getBoundingClientRect();
        return o.width && o.left < r.right && o.right > r.left && o.top < r.bottom && o.bottom > r.top;
      }).map((n) => n.className || n.tagName);
    });
    expect(cruces).toEqual([]);
    await page.mouse.click(60, 130);
    await expect(page.locator('[data-loto-cuenta]')).toHaveText('1 de 5 pétalos');
    await aviso.click();
    await expect(aviso).toBeHidden();
    await expect(page.locator('html')).not.toHaveClass(/quieto/);
    await expect(page.locator('.corcel')).toHaveAttribute('data-haciendo', 'salto', { timeout: 4000 });
  });
});

test.describe('modelo 3D opcional del caballo', () => {
  test('un modelo válido sustituye al dibujo; uno roto lo deja y se explica en ?revisar=1', async ({ page }) => {
    await usar(page, (d) => { d.caballo3D = true; return d; });
    let cuerpo = glbDePrueba();
    await page.route('**/modelos/caballo.glb', (r) => r.fulfill({ contentType: 'model/gltf-binary', body: cuerpo }));
    await page.goto('/');
    await expect(page.locator('.corcel .caballo-modelo')).toBeVisible({ timeout: 20000 });
    cuerpo = Buffer.from('esto no es un modelo');
    await page.goto('/?revisar=1');
    await expect(page.locator('.revision')).toContainText('no es un GLB que se pueda leer', { timeout: 20000 });
    await expect(page.locator('.caballo-modelo')).toHaveCount(0);
  });
});
