// Ayudas de Playwright para las pruebas e2e (sin @playwright/test: node:test + playwright).
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const { chromium } = createRequire(import.meta.url)('playwright');

// CDN que el sitio usa de verdad (se guardan en memoria para no descargarlos en cada contexto).
const CDN = /^https:\/\/(esm\.sh|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
// El proyecto real de Supabase NUNCA debe recibir peticiones desde las pruebas.
const PROHIBIDO = /^https?:\/\/([^/?#]*\.)?supabase\.(co|com|in|net)([/:?#]|$)/i;

export const ESCRITORIO = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 };
export const MOVIL = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true };

/** Texto sin espacios raros (Intl usa NBSP en "S/ 1.00"). */
export const limpio = (s) => String(s ?? '').replace(/[  ]/g, ' ').replace(/\s+/g, ' ').trim();

export async function abrirNavegador(srv) {
  const browser = await chromium.launch();
  const cache = new Map();
  const prohibidas = [];
  const contextos = new Set();

  async function nuevaPagina(opciones = ESCRITORIO) {
    const context = await browser.newContext({
      ...opciones, locale: 'es-PE', timezoneId: 'America/Lima', acceptDownloads: true,
    });
    contextos.add(context);
    await context.route(PROHIBIDO, (route) => {
      prohibidas.push(route.request().url());
      return route.abort('blockedbyclient');
    });
    // js/config.js apuntando al servidor local, con una anon key firmada por él.
    await context.route('**/js/config.js', (route) => route.fulfill({
      status: 200, body: srv.configJS(),
      headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' },
    }));
    await context.route(CDN, (route) => {
      const guardado = route.request().method() === 'GET' ? cache.get(route.request().url()) : null;
      return guardado ? route.fulfill(guardado) : route.continue();
    });
    context.on('response', async (resp) => {
      const url = resp.url();
      if (!CDN.test(url) || resp.status() !== 200 || cache.has(url) || resp.request().method() !== 'GET') return;
      try {
        const body = await resp.body();
        const headers = { ...(await resp.allHeaders()) };
        delete headers['content-encoding'];
        delete headers['content-length'];
        cache.set(url, { status: 200, headers, body });
      } catch { /* la respuesta ya no está disponible: se volverá a pedir */ }
    });
    const page = await context.newPage();
    vigilar(page);
    context.on('page', vigilar);
    return { context, page };
  }

  return {
    browser,
    prohibidas,
    nuevaPagina,
    async cerrarContexto(context) {
      contextos.delete(context);
      await context.close();
    },
    async cerrar() {
      for (const c of contextos) await c.close().catch(() => {});
      await browser.close();
    },
  };
}

/* ---------- Errores de la página ---------- */
function vigilar(page) {
  if (page._errores) return;
  page._errores = [];
  page._permitidos = [];
  page.on('pageerror', (e) => page._errores.push(`pageerror: ${e.message}`));
  // «¿Salir de la página?» (beforeunload con una venta a medias): se acepta para poder navegar.
  page.on('dialog', (d) => d.accept().catch(() => {}));
  page.on('console', (m) => {
    if (m.type() === 'error') page._errores.push(`console.error: ${m.text()} (${m.location()?.url ?? ''})`);
  });
}

/** Marca como esperado un error de consola (por ejemplo, el 400 de un login fallido). */
export function permitirError(page, patron) {
  page._permitidos.push(patron);
}

/** Falla si hubo pageerror o console.error no esperados; luego limpia la lista. */
export function sinErrores(...paginas) {
  const errores = paginas.flatMap((p) => p._errores.filter((e) => !p._permitidos.some((r) => r.test(e))));
  for (const p of paginas) { p._errores.length = 0; p._permitidos.length = 0; }
  assert.deepEqual(errores, [], `Errores en la consola del navegador:\n${errores.join('\n')}`);
}

/* ---------- Esperas ---------- */
export async function esperar(fn, { timeout = 8000, mensaje = 'Tiempo agotado' } = {}) {
  const fin = Date.now() + timeout;
  let ultimo;
  for (;;) {
    try {
      const r = await fn();
      if (r !== false && r !== undefined && r !== null) return r;
    } catch (e) {
      ultimo = e;
    }
    if (Date.now() > fin) throw new Error(`${mensaje}${ultimo ? ` (${ultimo.message})` : ''}`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

/** Espera a que el texto visible del localizador contenga (o cumpla) lo esperado. Devuelve el texto. */
export async function esperarTexto(localizador, esperado, { timeout = 8000 } = {}) {
  let actual = '(sin elemento)';
  const cumple = (t) => (esperado instanceof RegExp ? esperado.test(t) : t.includes(esperado));
  try {
    return await esperar(async () => {
      actual = limpio(await localizador.first().innerText({ timeout: 500 }));
      return cumple(actual) ? actual : false;
    }, { timeout });
  } catch {
    throw new assert.AssertionError({
      message: `Se esperaba ${esperado instanceof RegExp ? esperado : `«${esperado}»`} en ${localizador}\nTexto actual: «${actual}»`,
      actual, expected: String(esperado), operator: 'esperarTexto',
    });
  }
}

/** Espera un toast con ese texto. */
export const esperarAviso = (page, texto) => esperarTexto(page.locator('.toast', { hasText: texto }), texto);

/** Espera a que desaparezcan los "Cargando…" del contenido principal. */
export async function esperarCarga(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await esperar(async () => (await page.locator('main .cargando:visible, main[aria-busy="true"]').count()) === 0,
    { mensaje: `La página ${page.url()} sigue cargando` });
}

/** Ingresa con correo y contraseña desde index.html y espera llegar a pages/laser.html. */
export async function entrar(nav, srv, usuario, opciones = ESCRITORIO) {
  const { context, page } = await nav.nuevaPagina(opciones);
  await page.goto(`${srv.url}/index.html`);
  await page.getByLabel('Correo').fill(usuario.email);
  await page.getByLabel('Contraseña').fill(usuario.clave);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.waitForURL('**/pages/laser.html**');
  await page.locator('header.barra').waitFor();
  return { context, page };
}

export async function ir(page, srv, archivo) {
  await page.goto(`${srv.url}/pages/${archivo}`);
  await page.locator('header.barra').waitFor();
  await esperarCarga(page);
}

/** Textos de las celdas de cada fila de un tbody. */
export async function filas(localizador) {
  return (await localizador.locator('tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].map((td) => td.innerText))))
    .map((f) => f.map(limpio));
}
