// Mide la carga del sitio publicado (dist/) como en un celular con datos móviles.
// Uso: npm run medir          (arma dist/ y mide; necesita el Postgres local de las pruebas)
//      E2E_VUELTAS=5 npm run medir
//
// Simula: red 4G (60 ms, 5 Mbps), CPU 4× más lenta y 150 ms extra en cada llamada a Supabase (Lima → EE. UU.).
// El servidor imita la caché de Cloudflare Pages (ETag + 304 y las reglas de _headers).
// «Listo» = barra dibujada y ningún «Cargando…» (ni aria-busy) visible en la página.
import { createRequire } from 'node:module';
import path from 'node:path';
import { recrearBase, prepararAuthFalso, crearUsuarios, CONEXION, RAIZ } from './base-datos.mjs';
import { iniciarServidor } from './servidor.mjs';
import { DUENO, USUARIOS } from './usuarios.mjs';
import pg from 'pg';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = 'medicion';
const VUELTAS = Number(process.env.E2E_VUELTAS ?? 3);
const RAIZ_SITIO = path.resolve(process.env.E2E_RAIZ ?? path.join(RAIZ, 'dist'));
const RED = { offline: false, latency: 60, downloadThroughput: 625_000, uploadThroughput: 187_500 };
const LATENCIA_API = 150;

async function sembrar() {
  recrearBase(BASE);
  prepararAuthFalso(BASE);
  const [dueno] = await crearUsuarios(BASE, USUARIOS);
  const c = new pg.Client({ ...CONEXION, database: BASE });
  await c.connect();
  try {
    await c.query('begin');
    await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: dueno.id, role: 'authenticated' })]);
    await c.query('set local role authenticated');
    await c.query(`insert into public.maquinas (nombre, tarifa_minuto, ultima_lectura_min, orden) values
      ('Láser 1', 1, 194000, 0), ('Láser 2', 1.2, 88000, 1)`);
    const { rows: maquinas } = await c.query('select id from public.maquinas order by orden');
    let lectura = 194000;
    for (let i = 0; i < 8; i++) {
      const fin = lectura + 25 + i * 3;
      await c.query(`insert into public.sesiones_laser (maquina_id, lectura_inicial_min, lectura_final_min, metodo_pago, cliente)
        values ($1, $2, $3, $4, $5)`, [maquinas[0].id, lectura, fin, i % 3 ? 'efectivo' : 'yape', i % 2 ? 'Cliente ' + i : null]);
      lectura = fin + 18;
    }
    const { rows: productos } = await c.query('select id from public.productos order by id limit 12');
    for (const [i, p] of productos.entries()) {
      await c.query(`insert into public.compras (producto_id, cantidad, costo_unitario, fecha) values ($1, $2, $3, current_date - $4::int)`,
        [p.id, 20 + i, 3 + i * 0.5, i]);
    }
    for (let i = 0; i < 10; i++) {
      const items = [
        { producto_id: productos[i % 12].id, presentacion: i % 2 ? 'media' : 'entera', cantidad: 1 + (i % 3) },
        { producto_id: productos[(i + 5) % 12].id, presentacion: 'entera', cantidad: 1 },
      ];
      await c.query('select public.registrar_venta($1::jsonb, $2::public.metodo_pago, null, null, null)',
        [JSON.stringify(items), i % 2 ? 'yape' : 'efectivo']);
    }
    await c.query(`insert into public.gastos (concepto, monto, metodo_pago) values ('Bolsa rosa', 3, 'efectivo'), ('Pasajes', 5, 'efectivo')`);
    await c.query('commit');
  } catch (e) {
    await c.query('rollback');
    throw e;
  } finally {
    await c.end();
  }
}

const MARCAS = () => {
  window.__marcas = {};
  window.__saltos = 0; // CLS: cuánto se mueve el contenido mientras carga (0 = nada)
  new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__saltos += e.value; })
    .observe({ type: 'layout-shift', buffered: true });
  const visible = (el) => el.getClientRects().length > 0;
  const revisar = () => {
    const m = window.__marcas;
    const barra = document.querySelector('header.barra');
    if (barra && m.barra === undefined) m.barra = performance.now();
    const main = document.getElementById('contenido');
    if (!main || m.listo !== undefined) return;
    const pendientes = [...main.querySelectorAll('.cargando, [aria-busy="true"]')].filter(visible);
    const esLogin = !!document.getElementById('form-acceso');
    if ((barra || esLogin) && !pendientes.length) m.listo = performance.now();
  };
  new MutationObserver(revisar).observe(document, { childList: true, subtree: true, attributes: true });
  document.addEventListener('DOMContentLoaded', revisar);
};

async function nuevaPestana(browser, srv, estado) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-PE', timezoneId: 'America/Lima',
    ...(estado ? { storageState: estado } : {}),
  });
  // Sin context.route: interceptar desactiva la caché HTTP del navegador y falsearía las visitas repetidas.
  // La latencia de Supabase la pone el servidor (latenciaApi) y config.js apunta al servidor local.
  await context.addInitScript(MARCAS);
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', RED);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const trafico = { solicitudes: 0, bytes: 0, de: new Set() };
  cdp.on('Network.requestWillBeSent', (e) => { trafico.solicitudes++; trafico.de.add(new URL(e.request.url).host); });
  cdp.on('Network.loadingFinished', (e) => { trafico.bytes += e.encodedDataLength; });
  page.on('pageerror', (e) => console.error('  error de página:', e.message));
  page.on('request', (req) => { if (/supabase\.(co|com|in|net)/.test(req.url())) throw new Error(`petición a Supabase real: ${req.url()}`); });
  return { context, page, trafico };
}

const esperarListo = (page) => page.waitForFunction(() => window.__marcas?.listo !== undefined, null, { timeout: 60_000 });

/** Ejecuta la acción, espera «listo» en la página nueva y devuelve tiempos + tráfico. */
async function medir(pestana, accion) {
  const { page, trafico } = pestana;
  trafico.solicitudes = 0; trafico.bytes = 0; trafico.de = new Set();
  const t0 = Date.now();
  await accion();
  await esperarListo(page);
  const pasado = Date.now() - t0;
  const r = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0];
    return { listo: window.__marcas.listo, barra: window.__marcas.barra, fcp: fcp?.startTime, inicio: nav?.startTime ?? 0 };
  });
  await page.waitForLoadState('networkidle').catch(() => {});
  const saltos = await page.evaluate(() => window.__saltos);
  return { total: pasado, listo: Math.round(r.listo), barra: r.barra && Math.round(r.barra), fcp: r.fcp && Math.round(r.fcp),
    solicitudes: trafico.solicitudes, kb: Math.round(trafico.bytes / 1024), hosts: [...trafico.de].length,
    saltos: Math.round(saltos * 1000) / 1000 };
}

const irPorMenu = (page, texto) => async () => {
  await page.locator('nav.nav a', { hasText: texto }).click();
};

async function vuelta(browser, srv) {
  const r = {};
  const a = await nuevaPestana(browser, srv);
  r['Login (primera visita)'] = await medir(a, () => a.page.goto(`${srv.url}/`));
  r['Ingresar → Láser'] = await medir(a, async () => {
    await a.page.getByLabel('Correo').fill(DUENO.email);
    await a.page.getByLabel('Contraseña').fill(DUENO.clave);
    await a.page.getByRole('button', { name: 'Ingresar' }).click();
    await a.page.waitForURL('**/pages/laser**');
  });
  r['Láser → Ventas'] = await medir(a, irPorMenu(a.page, 'Ventas'));
  r['Ventas → Caja'] = await medir(a, irPorMenu(a.page, 'Caja'));
  r['Caja → Stock'] = await medir(a, irPorMenu(a.page, 'Stock'));
  r['Stock → Láser'] = await medir(a, irPorMenu(a.page, 'Láser'));
  const estado = await a.context.storageState();
  await a.context.close();

  const b = await nuevaPestana(browser, srv, estado);
  r['Abrir Láser con sesión (sin caché)'] = await medir(b, () => b.page.goto(`${srv.url}/pages/laser.html`));
  r['Recargar Láser (con caché)'] = await medir(b, () => b.page.reload());
  await b.context.close();
  return r;
}

const mediana = (xs) => { const o = [...xs].filter((x) => x != null).sort((p, q) => p - q); return o.length ? o[Math.floor(o.length / 2)] : null; };

await sembrar();
const srv = await iniciarServidor({ baseDatos: BASE, raiz: RAIZ_SITIO, cacheEstatico: 'cloudflare', latenciaApi: LATENCIA_API });
const browser = await chromium.launch();
const vueltas = [];
try {
  for (let i = 0; i < VUELTAS; i++) {
    process.stderr.write(`vuelta ${i + 1}/${VUELTAS}…\n`);
    vueltas.push(await vuelta(browser, srv));
  }
} finally {
  await browser.close();
  await srv.cerrar();
}

const filas = Object.keys(vueltas[0]).map((paso) => {
  const de = (k) => mediana(vueltas.map((v) => v[paso][k]));
  return { paso, 'listo (ms)': de('total'), 'barra (ms)': de('barra'), 'FCP (ms)': de('fcp'), 'saltos (CLS)': de('saltos'), solicitudes: de('solicitudes'), KB: de('kb'), servidores: de('hosts') };
});
console.log(`\nMedianas de ${VUELTAS} vueltas · sitio: ${path.relative(RAIZ, RAIZ_SITIO) || '.'}`);
console.table(filas);
if (process.env.E2E_JSON) {
  const { writeFileSync } = await import('node:fs');
  writeFileSync(process.env.E2E_JSON, JSON.stringify(filas, null, 2));
}
