/* contenido.js, seguridad, horarios, directo, videos, teclado y peso (a 390 px). */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { gzipSync } from 'node:zlib';
import { usar, donadores, ROTO } from './datos/variantes.mjs';
import { vigilar, abrir, recorrer, anchoSobrante } from './comun.mjs';

async function simularTerceros(page) {
  for (const host of ['www.tiktok.com', 'player.kick.com', 'player.twitch.tv', 'www.youtube-nocookie.com', 'www.youtube.com', 'www.facebook.com']) {
    await page.route(`https://${host}/**`, (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>simulado</title>' }));
  }
}

test('60 donadores: de 12 en 12, sin desajustar la hora del día', async ({ page }) => {
  const problemas = vigilar(page);
  await usar(page, (d) => { d.donadores = donadores(60).reverse(); return d; });
  await abrir(page);
  await expect(page.locator('.puesto__nombre')).toHaveText(['EJEMPLO Donador 1', 'EJEMPLO Donador 2', 'EJEMPLO Donador 3']);
  await expect(page.locator('.farol')).toHaveCount(12);
  const boton = page.getByRole('button', { name: 'Ver más farolitos' });
  for (const esperado of [24, 36, 48, 57]) {
    await boton.click();
    await expect(page.locator('.farol')).toHaveCount(esperado);
  }
  await expect(boton).toBeHidden();
  await page.waitForTimeout(200);
  await page.evaluate(() => window.scrollTo(0, document.getElementById('donadores').offsetTop));
  await page.waitForTimeout(200);
  expect(Number(await page.locator('.cielo').getAttribute('data-t'))).toBeCloseTo(0.24, 1);
  await recorrer(page, 12, async () => expect(await anchoSobrante(page)).toBe(0));
  expect(problemas).toEqual([]);
});

test('mensaje de 600 caracteres, nombre sin espacios y HTML escrito como texto', async ({ page }) => {
  const problemas = vigilar(page);
  const nombre = 'N'.repeat(40);
  const ataque = '<img src=x onerror="window.__roto=1">';
  await usar(page, (d) => {
    d.donadores = [
      { nombre, monto: 500, mensaje: 'palabra '.repeat(75) },
      { nombre: ataque, monto: 400, mensaje: ataque },
      { nombre, monto: 300, mensaje: 'x'.repeat(600) },
      { nombre, monto: 200, mensaje: 'x'.repeat(600) },
    ];
    d.perfil.frase = ataque;
    d.moneda = 'diamantes';
    d.loto = { mensaje: ataque };
    return d;
  });
  await page.addInitScript(() => window.localStorage.setItem('lotus-petalos', '11111')); // el loto ya florecido
  await abrir(page);
  await expect(page.locator('[data-despertado-mensaje]')).toHaveText(ataque);
  await expect(page.locator('[data-frase]')).toHaveText(ataque);
  await expect(page.locator('.puesto--2 .puesto__nombre')).toHaveText(ataque);
  await expect(page.locator('.puesto--1 .puesto__monto')).toContainText('500 diamantes');
  const leer = page.getByRole('button', { name: 'Leer todo' });
  while (await leer.count()) await leer.first().click({ force: true }); // el farol se mece: para Playwright nunca está quieto
  await expect(page.locator('.farol')).toHaveClass(/farol--abierto/); // es el único farolito
  const cortados = await page.evaluate(() => Array.from(document.querySelectorAll('.puesto__cartel, .farol__etiqueta, .mensaje'))
    .filter((n) => n.scrollWidth > n.clientWidth + 1 || n.scrollHeight > n.clientHeight + 10 || // la madera del farol sobresale 8 px
      n.getBoundingClientRect().right > window.innerWidth).length);
  expect(cortados).toBe(0);
  expect(await anchoSobrante(page)).toBe(0);
  expect(await page.evaluate(() => window.__roto)).toBeUndefined();
  expect(await page.locator('main img[src="x"]').count()).toBe(0);
  expect(problemas).toEqual([]);
});

test('datos mal escritos se ocultan y aparecen en ?revisar=1', async ({ page }) => {
  await usar(page, (d) => {
    d.donadores = [{ nombre: 'EJEMPLO con letras', monto: 'mucho' }, { nombre: 'EJEMPLO bien', monto: '25' }];
    d.redes = [{ red: 'Mala', enlace: 'javascript:alert(1)' }, { red: 'Sin https', enlace: 'http://example.com' }];
    d.videos = [{ enlace: 'no es un enlace' }, { enlace: 'https://example.com/video/1234567890123456789' }];
    d.horario.zona = 'Marte/Base';
    d.seguidores.cifra = 'mil';
    d.caballo3D = 'true';
    return d;
  });
  await abrir(page, '/?revisar=1');
  await expect(page.locator('.puesto')).toHaveCount(1);
  await expect(page.locator('.luciernaga')).toHaveCount(0);
  await expect(page.locator('.marco')).toHaveCount(0);
  await expect(page.locator('.turno')).toHaveCount(0);
  await expect(page.locator('[data-seguidores]')).toBeHidden();
  expect(await page.locator('a[href^="javascript"], a[href^="http:"]').count()).toBe(0);
  const lista = await page.locator('.revision li').allTextContents();
  expect(lista.join(' | ')).toContain('monto del donador 1');
  expect(lista.join(' | ')).toContain('Marte/Base');
  expect(lista.join(' | ')).toContain('caballo3D debe ser true o false');
  expect(lista.length).toBeGreaterThanOrEqual(6);
});

test('donadores empatados siguen el orden del archivo; un rango mal escrito se avisa', async ({ page }) => {
  await usar(page, (d) => {
    d.donadores = ['Primera', 'Segunda', 'Tercera'].map((n) => ({ nombre: `EJEMPLO ${n}`, monto: 30 }));
    d.rangos = [{ nombre: 'Brote', desde: 1 }, { nombre: 'Flor', desde: 'veinte' }];
    return d;
  });
  await abrir(page, '/?revisar=1');
  await expect(page.locator('.puesto__nombre')).toHaveText(['EJEMPLO Primera', 'EJEMPLO Segunda', 'EJEMPLO Tercera']);
  await expect(page.locator('.puesto__rango')).toHaveText(['Brote', 'Brote', 'Brote']);
  await expect(page.locator('.revision li')).toHaveText(['El rango 2 necesita un número en "desde", sin letras ni símbolos.']);
});

test('el próximo directo sacado de un horario de ejemplo lleva la marca EJEMPLO', async ({ page }) => {
  await usar(page, (d) => d); // directo con datos propios, horario con ejemplo: true
  await abrir(page);
  await expect(page.locator('.pantalla__hueco .ejemplo')).toHaveText('EJEMPLO');
});

test('videos: largo con reproductor al tocar, corto y ejemplo sin él', async ({ page }) => {
  const problemas = vigilar(page);
  await simularTerceros(page);
  await usar(page, (d) => d);
  await abrir(page);
  await expect(page.locator('iframe')).toHaveCount(0);
  await expect(page.locator('.marco')).toHaveCount(3);
  await expect(page.getByRole('link', { name: 'Ver en TikTok' }).first()).toHaveAttribute('rel', 'noopener noreferrer');
  await page.getByRole('button', { name: 'Reproducir Prueba larga' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', 'https://www.tiktok.com/player/v1/1234567890123456789');
  await expect(page.locator('iframe')).toHaveAttribute('title', /Prueba larga/);
  await expect(page.locator('.marco').nth(1).getByRole('link', { name: 'Ver en TikTok' })).toBeVisible();
  await expect(page.locator('.marco').nth(2)).toContainText('EJEMPLO');

  const posicion = page.locator('.carrusel__posicion');
  await expect(posicion).toHaveText('1 de 3');
  await page.getByRole('button', { name: 'Video siguiente' }).click();
  await expect(posicion).toHaveText('2 de 3');
  await page.locator('.carrusel__pista').focus();
  await page.keyboard.press('ArrowRight');
  await expect(posicion).toHaveText('3 de 3');
  await page.waitForTimeout(900);
  await page.keyboard.press('ArrowLeft');
  await expect(posicion).toHaveText('2 de 3');
  expect(problemas).toEqual([]);
});

test('uno a la vez: abrir otro video quita el anterior', async ({ page }) => {
  await simularTerceros(page);
  await usar(page, (d) => {
    d.videos = [1, 2].map((i) => ({ titulo: `V${i}`, enlace: `https://www.tiktok.com/@p/video/100000000000000000${i}` }));
    return d;
  });
  await abrir(page);
  await page.getByRole('button', { name: 'Reproducir V1' }).click();
  await page.getByRole('button', { name: 'Video siguiente' }).click();
  await page.getByRole('button', { name: 'Reproducir V2' }).click();
  await expect(page.locator('iframe')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Reproducir V1' })).toHaveCount(1);
});

test('sin videos se oculta el carrusel, no el lugar', async ({ page }) => {
  const problemas = vigilar(page);
  await usar(page, (d) => { d.videos = []; return d; });
  await abrir(page);
  await expect(page.locator('.carrusel')).toHaveCount(0);
  await expect(page.locator('#videos h2')).toBeVisible();
  await recorrer(page, 4);
  expect(problemas).toEqual([]);
});

const DIRECTOS = [
  ['kick', 'canal_prueba', '', 'https://player.kick.com/canal_prueba'],
  ['twitch', 'canal_prueba', '', 'https://player.twitch.tv/?channel=canal_prueba&parent=127.0.0.1'],
  ['youtube', '', 'https://www.youtube.com/watch?v=abcdefghijk', 'https://www.youtube-nocookie.com/embed/abcdefghijk'],
  ['youtube', `UC${'a'.repeat(22)}`, '', `https://www.youtube.com/embed/live_stream?channel=UC${'a'.repeat(22)}`],
  ['facebook', 'prueba', 'https://www.facebook.com/prueba/videos/123456',
    `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent('https://www.facebook.com/prueba/videos/123456')}&show_text=false`],
  ['tiktok', 'prueba', '', null],
];

for (const [plataforma, usuario, enlace, src] of DIRECTOS) {
  for (const enVivo of [true, false]) {
    test(`directo ${plataforma} ${usuario.slice(0, 6)} ${enVivo ? 'encendido' : 'apagado'}`, async ({ page }) => {
      const problemas = vigilar(page);
      await simularTerceros(page);
      await usar(page, (d) => { d.directo = { enVivo, plataforma, usuario, enlace }; return d; });
      if (plataforma === 'twitch') await page.setViewportSize({ width: 1440, height: 900 });
      await abrir(page);
      await expect(page.locator('.en-vivo'))[enVivo ? 'toBeVisible' : 'toBeHidden']();
      await expect(page.locator('#directo iframe')).toHaveCount(0);
      await expect(page.locator('.pantalla a[href^="https://"]')).toHaveCount(1);
      const boton = page.getByRole('button', { name: 'Ver aquí' });
      await expect(boton).toHaveCount(enVivo && src ? 1 : 0);
      if (enVivo && src) {
        await boton.click();
        await expect(page.locator('#directo iframe')).toHaveAttribute('src', src);
        await expect(page.locator('#directo iframe')).toHaveAttribute('title', /Directo/);
      } else if (!enVivo) {
        await expect(page.locator('.pantalla')).toContainText('Próximo (tu hora)');
      }
      expect(problemas).toEqual([]);
    });
  }
}

test('Twitch a 390 px no cabe: queda el enlace, sin reproductor', async ({ page }) => {
  await usar(page, (d) => { d.directo = { enVivo: true, plataforma: 'twitch', usuario: 'canal_prueba', enlace: '' }; return d; });
  await abrir(page);
  await expect(page.getByRole('button', { name: 'Ver aquí' })).toBeHidden();
  await expect(page.locator('.pantalla').getByRole('link', { name: 'Ver el directo' })).toHaveAttribute('href', 'https://www.twitch.tv/canal_prueba');
});

/* 24/12/2026 es jueves. El sábado 18:00 de Lima son las 23:00 UTC. */
for (const [zona, esperado] of [
  ['America/Lima', 'sábado 18:00 – 21:00'],
  ['Europe/Madrid', 'domingo 00:00 – 03:00'],
  ['Asia/Tokyo', 'domingo 08:00 – 11:00'],
]) {
  test.describe(zona, () => {
    test.use({ timezoneId: zona });
    test(`horario visto desde ${zona}`, async ({ page }) => {
      await page.clock.setFixedTime(new Date('2026-12-24T12:00:00Z'));
      await usar(page, (d) => d);
      await abrir(page);
      await expect(page.locator('.turno__tuya')).toHaveText(`Tu hora: ${esperado}`);
      await expect(page.locator('.turno__suya')).toHaveText('Hora de Lotus: sábado 18:00 – 21:00');
    });
  });
}

const animaciones = (page) => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('sin animaciones y con el color fijo por sección', async ({ page }) => {
    await usar(page, (d) => d);
    await abrir(page);
    expect(await animaciones(page)).toBe(0);
    const vistos = [];
    await recorrer(page, 24, async () => vistos.push(await page.locator('.cielo').getAttribute('data-t')));
    expect(Array.from(new Set(vistos))).toEqual(['0.10', '0.28', '0.50', '0.74', '1.00']);
    expect(await animaciones(page)).toBe(0);
  });
});

test('"Pausar movimiento" hace lo mismo sin recargar y se recuerda', async ({ page }) => {
  await usar(page, (d) => d);
  await abrir(page);
  expect(await animaciones(page)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Menú' }).click();
  const pausa = page.getByRole('button', { name: 'Pausar movimiento' });
  await pausa.click();
  await expect(pausa).toHaveAttribute('aria-pressed', 'true');
  expect(await animaciones(page)).toBe(0);
  await expect(page.locator('.cielo')).toHaveAttribute('data-t', '0.10');
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/quieto/);
});

test('menú con teclado: abre, salta, Escape devuelve el foco', async ({ page }) => {
  await usar(page, (d) => d);
  await abrir(page);
  const menu = page.getByRole('button', { name: 'Menú' });
  await expect(page.locator('#menu')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(page.locator('.saltar')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('.loto')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(menu).toBeFocused();
  expect(await menu.evaluate((n) => getComputedStyle(n).boxShadow)).not.toBe('none');
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#menu a')).toHaveText(['Inicio', 'Donadores', 'Videos', 'Directo', 'Redes']);
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await expect(page.locator('#menu')).toBeHidden();
  await menu.click();
  await page.locator('#menu a', { hasText: 'Videos' }).click();
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#videos')).toBeInViewport();
});

test('contenido.js con error de escritura: aviso con la línea y página en pie', async ({ page }) => {
  await usar(page, ROTO);
  await abrir(page);
  const aviso = page.getByRole('alert');
  await expect(aviso).toBeVisible();
  const linea = Number((await aviso.textContent()).match(/línea (\d+)/)[1]);
  expect(Math.abs(linea - 4)).toBeLessThanOrEqual(1);
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.vado--de')).toHaveCount(1);
});

test('contenido.js vacío: aviso y página en pie', async ({ page }) => {
  await usar(page, ' ');
  await abrir(page);
  await expect(page.getByRole('alert')).toContainText('No se pudo leer contenido.js');
  await expect(page.locator('h1')).toBeVisible();
});

for (const bloque of ['directo', 'perfil', 'seguidores', 'horario', 'videos', 'moneda', 'rangos', 'donadores', 'redes', 'loto']) {
  test(`sin el bloque "${bloque}": la parte se oculta y no hay errores`, async ({ page }) => {
    const problemas = vigilar(page);
    await usar(page, (d) => { delete d[bloque]; return d; });
    await abrir(page);
    await expect(page.getByRole('alert')).toHaveCount(0);
    await recorrer(page, 4);
    await expect(page.locator('h1')).toHaveText('Lotus Rose');
    expect(problemas).toEqual([]);
  });
}

test('el contenido.js real carga sin avisos ni enlaces de ejemplo que naveguen', async ({ page }) => {
  const problemas = vigilar(page);
  await abrir(page, '/?revisar=1');
  await expect(page.locator('.revision')).toContainText('No se encontraron datos mal escritos');
  await expect(page.getByRole('alert')).toHaveCount(0);
  expect(await page.locator('main a[href^="http"]').count()).toBe(0);
  await expect(page.locator('[data-despertado-mensaje]')).toContainText('EJEMPLO');
  await expect(page.locator('[data-gracias]')).toContainText('EJEMPLO');
  expect(problemas).toEqual([]);
});

test.describe('sin JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('la página sigue siendo presentable', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('h2')).toHaveCount(4);
    await expect(page.locator('.sin-js')).toHaveCount(1);
    await expect(page.locator('#menu a')).toHaveCount(5);
    await expect(page.locator('#menu a').first()).toBeVisible();
    expect(await anchoSobrante(page)).toBe(0);
    await page.screenshot({ path: `${info.config.rootDir}/capturas/sin-js.png` });
  });
});

test('primera carga por debajo de 500 KB, solo del propio dominio', async ({ page }) => {
  const respuestas = [];
  page.on('response', (r) => respuestas.push(r));
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  let peso = 0;
  for (const r of respuestas) {
    expect(new URL(r.url()).host).toBe('127.0.0.1:4173');
    expect(r.url()).not.toContain('/vendor/'); // three solo viaja con caballo3D: true
    peso += gzipSync(await r.body().catch(() => Buffer.alloc(0))).length; // como lo sirve Cloudflare
  }
  console.log(`      ${respuestas.length} peticiones, ${(peso / 1024).toFixed(0)} KB comprimidos`);
  expect(peso).toBeLessThan(500 * 1024);
});

test('con red y equipo lentos la portada sale antes de 2,5 s y nada salta de sitio', async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 90000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await page.addInitScript(() => {
    window.__lcp = 0;
    window.__cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__lcp = e.startTime; })).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  const { lcp, cls } = await page.evaluate(() => ({ lcp: window.__lcp, cls: window.__cls }));
  console.log(`      LCP ${(lcp / 1000).toFixed(2)} s, CLS ${cls.toFixed(3)}`);
  expect(lcp).toBeGreaterThan(0);
  expect(lcp).toBeLessThan(2500);
  expect(cls).toBeLessThan(0.1);
});
