/* El caballo a 360, 768 y 1440 px: dónde está, que no estorbe y la puerta del modelo 3D. */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar, donadores } from './datos/variantes.mjs';
import { glbDePrueba } from './datos/glb.mjs';
import { vigilar, abrir, recorrer, correr, parar } from './comun.mjs';

const SECCIONES = ['inicio', 'donadores', 'videos', 'directo', 'redes'];
const solo360 = () => test.skip(test.info().project.name !== '360', 'no depende del ancho');

test.beforeEach(async ({ page }) => {
  await usar(page, (d) => { d.donadores = donadores(3); return d; });
});

test('hay un caballo en cada lugar, decorativo, en reposo y dentro de su tamaño', async ({ page }) => {
  const problemas = vigilar(page);
  await abrir(page);
  await expect(page.locator('#inicio .caballo')).toBeVisible();
  const estrecho = page.viewportSize().width < 600;
  for (const [i, id] of SECCIONES.entries()) {
    const caja = page.locator(`#${id} [data-caballo]`);
    await expect(caja).toHaveCount(1);
    await expect(caja.locator('svg.caballo')).toHaveAttribute('aria-hidden', 'true');
    await expect(caja.locator('[data-trazo]')).toHaveCount(19);
    const dato = await caja.evaluate((n) => ({
      alto: n.offsetHeight / window.innerHeight,
      toque: getComputedStyle(n).pointerEvents,
      oculto: Boolean(n.closest('[aria-hidden="true"]')),
    }));
    expect(dato.toque).toBe('none');
    expect(dato.oculto).toBe(true);
    /* En el túnel, a lo estrecho no hay hueco y sale de cuadro. */
    if (id === 'videos' && estrecho) expect(dato.alto).toBe(0);
    else expect(dato.alto).toBeGreaterThan(0.12);
    expect(dato.alto).toBeLessThanOrEqual(i === 0 || i === 4 ? 0.34 : 0.22);
  }
  const ids = await page.evaluate(() => Array.from(document.querySelectorAll('[id]'), (n) => n.id));
  expect(ids.length).toBe(new Set(ids).size);
  expect(problemas).toEqual([]);
});

/* Puntos de cada texto y control a la vista que, al preguntar quién está encima, dan el caballo. */
const tapados = (page) => page.evaluate(() => {
  const fallos = [];
  document.querySelectorAll('main *, .barra a, .barra button').forEach((nodo) => {
    const control = nodo.matches('a, button');
    const texto = Array.from(nodo.childNodes).some((h) => h.nodeType === 3 && h.textContent.trim());
    if ((!control && !texto) || nodo.closest('[aria-hidden="true"], [hidden]')) return;
    /* Lo que no se ve (la marca en la portada) no se puede tapar. */
    if (getComputedStyle(nodo).visibility === 'hidden') return;
    Array.from(nodo.getClientRects()).forEach((r) => {
      [0.1, 0.5, 0.9].forEach((fx) => [0.25, 0.5, 0.75].forEach((fy) => {
        const arriba = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
        if (arriba && arriba.closest('[data-caballo]')) fallos.push(nodo.textContent.trim().slice(0, 30));
      }));
    });
  });
  return fallos;
});

test('el caballo nunca queda por encima de un texto, un botón o un enlace', async ({ page }) => {
  await abrir(page);
  /*
    Para preguntar "quién está encima" el caballo tiene que contar: se le devuelve el puntero.
    Por CSSOM, porque la CSP no deja añadir una hoja de estilos.
  */
  await page.evaluate(() => document.querySelectorAll('[data-caballo], [data-caballo] *')
    .forEach((n) => n.style.setProperty('pointer-events', 'auto', 'important')));
  const fallos = new Set();
  await recorrer(page, 60, async () => (await tapados(page)).forEach((f) => fallos.add(f)));
  expect(Array.from(fallos)).toEqual([]);

  /* Control de la propia prueba: con el caballo subido a propósito, sí lo detecta. */
  await page.evaluate(() => {
    const caja = document.querySelector('#inicio [data-caballo]');
    window.scrollTo(0, 0);
    const boton = document.querySelector('[data-al-directo]').getBoundingClientRect();
    Object.assign(caja.style, { position: 'fixed', zIndex: '50', left: `${boton.left}px`, top: `${boton.top - 60}px`,
      right: 'auto', bottom: 'auto', width: '200px', height: '180px' });
    document.querySelector('.lugar__cuerpo').style.zIndex = '0';
    document.body.appendChild(caja);
  });
  expect((await tapados(page)).length).toBeGreaterThan(0);
});

test('en la portada no se cruza con ningún texto y el botón del directo se puede pulsar', async ({ page }) => {
  await abrir(page);
  await expect(page.locator('[data-al-directo]')).toBeVisible();
  const cruces = await page.evaluate(() => {
    const c = document.querySelector('#inicio [data-caballo]').getBoundingClientRect();
    return Array.from(document.querySelectorAll('#inicio h1, #inicio .velo--a p, #inicio .velo--a strong, #inicio .velo--a a'))
      .filter((n) => Array.from(n.getClientRects()).some((r) => r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top))
      .map((n) => n.textContent);
  });
  expect(cruces).toEqual([]);
  await page.locator('[data-al-directo]').click();
  await expect(page).toHaveURL(/#directo$/);
});

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('el caballo reposa: sin animación, sin estela y sin modelo aunque esté activado', async ({ page }) => {
    await usar(page, (d) => { d.caballo3D = true; return d; });
    const pedidas = [];
    page.on('request', (r) => { if (/modelos\/|caballo-glb|GLTFLoader/.test(r.url())) pedidas.push(r.url()); });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    const dato = await page.evaluate(async () => {
      const { crearSilueta } = await import('/js/caballo/silueta.js');
      const trazos = (raiz) => Array.from(raiz.querySelectorAll('[data-trazo] path'), (p) => p.getAttribute('d')).join();
      return {
        reposo: trazos(document.querySelector('#inicio .caballo')) === trazos(crearSilueta()),
        animaciones: document.getAnimations().length,
        piezas: Array.from(document.querySelectorAll('[data-caballo]'), (n) => n.children.length),
      };
    });
    expect(dato).toEqual({ reposo: true, animaciones: 0, piezas: [1, 1, 1, 1, 1] });
    expect(pedidas).toEqual([]);
  });

  test('el de la noche descansa junto al agradecimiento, a la vista y sin tapar texto', async ({ page }) => {
    await abrir(page);
    const caja = page.locator('#redes [data-caballo]');
    await caja.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'auto' }));
    await expect(caja).toBeInViewport({ ratio: 1 });
    await expect(caja).toHaveAttribute('data-aire', 'tumbado');
    await expect(page.locator('#redes [data-gracias]')).toBeInViewport();
    const dato = await caja.evaluate((n) => {
      const c = n.getBoundingClientRect();
      const gracias = document.querySelector('#redes [data-gracias]').getBoundingClientRect();
      const cruces = Array.from(document.querySelectorAll('#redes h2, #redes p, #redes a'))
        .filter((t) => Array.from(t.getClientRects()).some((r) => r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top));
      /* Nada lo tapa: preguntando en su centro, contesta él. */
      n.style.setProperty('pointer-events', 'auto');
      const encima = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2);
      n.style.removeProperty('pointer-events');
      return {
        cruces: cruces.map((t) => t.textContent), delante: Boolean(encima && n.contains(encima)),
        oculto: Boolean(n.closest('[aria-hidden="true"]')), separacion: c.top - gracias.bottom,
      };
    });
    expect(dato).toMatchObject({ cruces: [], delante: true, oculto: true });
    expect(dato.separacion).toBeGreaterThanOrEqual(0);
    expect(dato.separacion).toBeLessThan(80);
  });
});

test.describe('modelo 3D opcional', () => {
  const vigiladas = /modelos\/|caballo-glb|GLTFLoader/;
  const conModelo = (page) => usar(page, (d) => { d.caballo3D = true; return d; });
  const espiar = (page) => {
    const pedidas = [];
    page.on('request', (r) => { if (vigiladas.test(r.url())) pedidas.push(new URL(r.url()).pathname); });
    return pedidas;
  };
  const sirve = (page, cuerpo) => page.route('**/modelos/caballo.glb', (r) => r.fulfill({ contentType: 'model/gltf-binary', body: cuerpo }));

  test.beforeEach(() => solo360());

  test('con caballo3D en false no se pide nada del modelo', async ({ page }) => {
    const pedidas = espiar(page);
    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveClass(/con-3d/, { timeout: 30000 });
    await page.waitForTimeout(1500);
    expect(pedidas).toEqual([]);
  });

  test('sin archivo sigue la silueta; la única línea en consola es el 404 del navegador', async ({ page }) => {
    await conModelo(page);
    const pedidas = espiar(page);
    const errores = [];
    page.on('pageerror', (e) => errores.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errores.push(`${m.text()} ${m.location().url}`); });
    await page.goto('/?revisar=1');
    await expect(page.locator('.revision')).toContainText('no se pudo usar modelos/caballo.glb: no se encontró el archivo', { timeout: 30000 });
    await expect(page.locator('#inicio .caballo')).toBeVisible();
    await expect(page.locator('.caballo-modelo')).toHaveCount(0);
    expect(pedidas).toContain('/modelos/caballo.glb');
    /* Esa línea la escribe el navegador ante cualquier 404: desde la página no se puede callar. */
    expect(errores.filter((e) => !/status of 404.*modelos\/caballo\.glb/.test(e))).toEqual([]);
  });

  for (const [caso, cuerpo, motivo] of [
    ['de más de 1 MB', glbDePrueba(1000000), 'pesa más de 1 MB'],
    ['roto', Buffer.from('esto no es un modelo'), 'no es un GLB que se pueda leer'],
  ]) {
    test(`un archivo ${caso} no sustituye a la silueta`, async ({ page }) => {
      await conModelo(page);
      await sirve(page, cuerpo);
      const problemas = vigilar(page);
      await page.goto('/?revisar=1');
      await expect(page.locator('.revision')).toContainText(motivo, { timeout: 30000 });
      await expect(page.locator('#inicio .caballo')).toBeVisible();
      await expect(page.locator('.caballo-modelo')).toHaveCount(0);
      expect(problemas).toEqual([]);
    });
  }

  test('un modelo válido ocupa el hueco del dibujo', async ({ page }) => {
    await conModelo(page);
    await sirve(page, glbDePrueba());
    const problemas = vigilar(page);
    await page.goto('/');
    const lienzo = page.locator('#inicio .caballo-modelo');
    await expect(lienzo).toBeVisible({ timeout: 30000 });
    await expect(page.locator('#inicio .caballo')).toBeHidden();
    await expect(page.locator('.caballo-modelo')).toHaveCount(5);
    const pintados = await lienzo.evaluate((c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data
      .reduce((n, v, i) => n + (i % 4 === 3 && v > 0 ? 1 : 0), 0));
    expect(pintados).toBeGreaterThan(500);
    expect(await lienzo.evaluate((c) => getComputedStyle(c).pointerEvents)).toBe('none');
    /* Sin galope en el modelo no hay cruce: no puede quedarse fuera de la escena. */
    await page.evaluate(() => window.scrollTo(0, document.getElementById('redes').offsetTop));
    await expect.poll(() => page.locator('#redes [data-caballo]').evaluate((n) => n.style.transform)).toBe('');
    expect(problemas).toEqual([]);
  });

  /* Lo pintado en el modelo del lago: a qué altura está su punta y si queda a la izquierda. */
  const punta = (page) => page.locator('#inicio .caballo-modelo').evaluate((c) => {
    const copia = document.createElement('canvas');
    copia.width = c.width;
    copia.height = c.height;
    const g = copia.getContext('2d', { willReadFrequently: true });
    g.drawImage(c, 0, 0);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    const primero = data.findIndex((v, i) => i % 4 === 3 && v > 128);
    const p = (primero - 3) / 4;
    return { alto: 1 - Math.floor(p / c.width) / c.height, izquierda: p % c.width < c.width / 2 };
  });

  test('con animaciones en inglés camina, galopa, se gira y reposa según el scroll, y cruza la noche', async ({ page }) => {
    await conModelo(page);
    await sirve(page, glbDePrueba(0, {
      'HorseArmature|Gallop_Jump': 3, 'HorseArmature|Gallop': 0.6, 'HorseArmature|Idle_HitReact': 3, 'HorseArmature|Idle': 0, 'HorseArmature|Walk': 0.3,
    }, true));
    const problemas = vigilar(page);
    await page.goto('/');
    await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    await expect(page.locator('#inicio .caballo-modelo')).toBeVisible({ timeout: 30000 });
    const alto = async () => (await punta(page)).alto;
    const reposo = await alto();
    expect((await punta(page)).izquierda).toBe(true);

    const caballo = page.locator('#inicio [data-caballo]');
    await correr(page, 0.35, { vaiven: 0.3 });
    await expect.poll(alto, { timeout: 15000 }).toBeGreaterThan(reposo + 0.05);
    await expect(caballo).toHaveAttribute('data-aire', 'paso');
    await expect.poll(async () => (await punta(page)).izquierda, { timeout: 15000 }).toBe(false); // al subir, se da la vuelta
    const paso = await alto();
    await correr(page, 3, { vaiven: 0.3 });
    await expect.poll(alto, { timeout: 15000 }).toBeGreaterThan(paso + 0.05);
    await expect(caballo).toHaveAttribute('data-aire', 'galope');
    await expect(caballo.locator('.estela i')).toHaveCount(8);
    await parar(page);
    await expect.poll(alto, { timeout: 15000 }).toBeLessThan(reposo + 0.02);
    await expect(caballo).toHaveAttribute('data-aire', 'reposo');

    const noche = page.locator('#redes [data-caballo]');
    await page.evaluate(() => window.scrollTo(0, document.getElementById('redes').offsetTop));
    await expect(noche).toHaveAttribute('data-aire', 'galope', { timeout: 15000 });
    await expect(noche).toHaveAttribute('data-aire', 'tumbado', { timeout: 30000 });

    /* En pausa, quieto y en reposo. */
    await page.evaluate(async () => {
      window.scrollTo(0, 0);
      (await import('/js/estado.js')).ponerPausa(true);
    });
    await expect.poll(alto, { timeout: 15000 }).toBeLessThan(reposo + 0.02);
    expect((await punta(page)).izquierda).toBe(true);
    expect(problemas).toEqual([]);
  });

  test('reconoce las animaciones por su nombre, en español o en inglés', async ({ page }) => {
    await abrir(page);
    const elegidos = await page.evaluate(async () => {
      const { elegirClips } = await import('/js/3d/caballo-glb.js');
      return [
        ['reposo', 'paso', 'galope', 'tumbado'],
        ['Attack_Kick', 'Death', 'Gallop_Jump', 'Gallop', 'Idle_2', 'Idle', 'Idle_HitReact_Left', 'Jump_toIdle', 'Walk'],
        ['Rig|HorseRun', 'Rig|WalkCycle.001', 'Rig|IDLE'],
        ['Take 001'],
        [],
      ].map((nombres) => Object.values(elegirClips(nombres.map((name) => ({ name })))).map((c) => c && c.name));
    });
    expect(elegidos).toEqual([
      ['reposo', 'paso', 'galope', 'tumbado'],
      ['Idle', 'Walk', 'Gallop', null],
      ['Rig|IDLE', 'Rig|WalkCycle.001', 'Rig|HorseRun', null],
      [null, null, null, null],
      [null, null, null, null],
    ]);
  });

  test('"true" entre comillas no activa nada y queda avisado', async ({ page }) => {
    await usar(page, (d) => { d.caballo3D = 'true'; return d; });
    const pedidas = espiar(page);
    await abrir(page, '/?revisar=1');
    await expect(page.locator('.revision')).toContainText('caballo3D debe ser true o false');
    expect(pedidas).toEqual([]);
  });
});

test('las seis poses usan los mismos trazos con el mismo número de puntos', async ({ page }) => {
  solo360();
  await abrir(page);
  const formas = await page.evaluate(async () => {
    const { POSES } = await import('/js/caballo/poses.js');
    return Object.values(POSES).map((p) => ({
      trazos: p.trazos.map((t) => `${t.id}:${t.puntos.length}:${t.anchos.length}`),
      patas: Object.values(p.patas).map((t) => `${t.id}:${t.puntos.length}`),
      cuerpo: p.cuerpo.length,
      cabeza: [p.orejaLejos.length, p.orejaDentro.length, p.nariz.length],
      numeros: [p.cuerpo, p.orejaLejos, p.orejaDentro, p.nariz, ...p.trazos.map((t) => t.puntos)].flat(2).every(Number.isFinite),
    }));
  });
  expect(formas).toHaveLength(6);
  expect(formas[0].trazos).toHaveLength(19);
  formas.slice(1).forEach((forma) => expect(forma).toEqual(formas[0]));
});
