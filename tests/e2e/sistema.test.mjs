// Pruebas de punta a punta del Taller Láser: navegador real (Chromium) contra un Supabase emulado
// (tests/e2e/servidor.mjs) sobre Postgres local con las migraciones, RLS, triggers y funciones reales.
//   npm run test:e2e
// Variables opcionales: E2E_CAPTURAS (carpeta de capturas), E2E_DB (nombre de la base, por defecto e2e),
// E2E_LOG=1 (registra cada petición al servidor), PGHOST / PGPORT / PGUSER.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { recrearBase, prepararAuthFalso, crearUsuarios, consultar, RAIZ } from './base-datos.mjs';
import { iniciarServidor } from './servidor.mjs';
import {
  abrirNavegador, entrar, ir, esperar, esperarTexto, esperarAviso, esperarCarga, filas, limpio,
  permitirError, sinErrores, ESCRITORIO, MOVIL,
} from './navegador.mjs';
import { DUENO, ANA, BETO, USUARIOS } from './usuarios.mjs';

const BASE = process.env.E2E_DB ?? 'e2e';
const CAPTURAS = path.resolve(process.env.E2E_CAPTURAS ?? path.join(RAIZ, 'tests', 'e2e', 'capturas'));
const prueba = (nombre, fn) => test(nombre, { timeout: 120_000 }, fn);

let srv;
let nav;
const sesion = {}; // dueno / ana / beto → { context, page }

before(async () => {
  recrearBase(BASE);
  prepararAuthFalso(BASE);
  await crearUsuarios(BASE, USUARIOS);
  srv = await iniciarServidor({ baseDatos: BASE });
  nav = await abrirNavegador(srv);
  mkdirSync(CAPTURAS, { recursive: true });
});

after(async () => {
  await nav?.cerrar();
  await srv?.cerrar();
});

// textContent (no innerText): algunos rótulos se muestran en MAYÚSCULAS solo por CSS.
const texto = async (page, selector) => limpio(await page.locator(selector).first().textContent());
const textos = async (localizador) => (await localizador.allTextContents()).map(limpio);
const valor = (page, selector) => page.locator(selector).inputValue();
const filaCon = (page, contenedor, contenido) => page.locator(`${contenedor} > *`, { hasText: contenido });

/* =====================================================================================
 * Base de datos de partida
 * ===================================================================================== */
prueba('Preparación: el primer usuario es admin y los otros dos vendedores', async () => {
  const perfiles = await consultar(BASE, 'select nombre, rol::text, activo from public.perfiles order by creado_en');
  assert.deepEqual(perfiles, [
    { nombre: 'Dueño', rol: 'admin', activo: true },
    { nombre: 'Ana', rol: 'vendedor', activo: true },
    { nombre: 'Beto', rol: 'vendedor', activo: true },
  ]);
  const [{ n }] = await consultar(BASE, 'select count(*)::int as n from public.productos');
  assert.equal(n, 55, 'la semilla carga los 55 productos de la lista');
});

/* =====================================================================================
 * Login
 * ===================================================================================== */
prueba('Login: sin datos pide correo y contraseña; con contraseña incorrecta muestra «Correo o contraseña incorrectos.»', async () => {
  const { context, page } = await nav.nuevaPagina();
  await page.goto(`${srv.url}/`);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await esperarTexto(page.locator('#error-acceso'), 'Escribe tu correo y tu contraseña.');

  permitirError(page, /status of 400/);
  await page.getByLabel('Correo').fill(DUENO.email);
  await page.getByLabel('Contraseña').fill('clave-equivocada');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await esperarTexto(page.locator('#error-acceso'), 'Correo o contraseña incorrectos.');
  assert.match(page.url(), /\/(index\.html)?$/);
  assert.equal(await page.getByRole('button', { name: 'Ingresar' }).isEnabled(), true, 'el botón vuelve a estar activo');
  sinErrores(page);
  await nav.cerrarContexto(context);
});

prueba('Login: el dueño entra, llega a pages/laser.html y ve «Ajustes» en la navegación', async () => {
  sesion.dueno = await entrar(nav, srv, DUENO);
  const { page } = sesion.dueno;
  assert.match(page.url(), /\/pages\/laser\.html/);
  assert.deepEqual(await textos(page.locator('nav.nav a')), ['Láser', 'Ventas', 'Stock', 'Caja', 'Ajustes']);
  assert.equal(await texto(page, '.usuario__nombre'), 'Dueño');
  assert.equal(await texto(page, '.usuario__rol'), 'Admin');
  sinErrores(page);
});

prueba('Login: una vendedora ve «Cuenta» en lugar de «Ajustes»', async () => {
  sesion.ana = await entrar(nav, srv, ANA);
  const { page } = sesion.ana;
  assert.deepEqual(await textos(page.locator('nav.nav a')), ['Láser', 'Ventas', 'Stock', 'Caja', 'Cuenta']);
  assert.equal(await texto(page, '.usuario__rol'), 'Vendedor');
  sinErrores(page);
});

prueba('Login: «Salir» cierra la sesión y las páginas internas vuelven al login', async () => {
  const { context, page } = await entrar(nav, srv, BETO);
  await page.getByRole('button', { name: 'Salir' }).click();
  await esperar(() => !page.url().includes('/pages/'), { mensaje: 'Salir no volvió al login' });
  await page.getByRole('button', { name: 'Ingresar' }).waitFor();
  const guardada = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('auth-token')));
  assert.deepEqual(guardada, [], 'no queda la sesión guardada');
  await page.goto(`${srv.url}/pages/laser.html`);
  await esperar(() => !page.url().includes('/pages/'), { mensaje: 'sin sesión, laser.html no volvió al login' });
  await page.getByRole('button', { name: 'Ingresar' }).waitFor();
  sinErrores(page);
  await nav.cerrarContexto(context);
});

/* =====================================================================================
 * Láser
 * ===================================================================================== */
prueba('Láser: el admin sin máquinas ve el estado vacío y agrega «Láser 1» (tarifa 1.00, meta 20)', async () => {
  const { page } = sesion.dueno;
  await esperarTexto(page.locator('#sin-maquinas'), 'Todavía no hay máquinas');
  assert.equal(await page.locator('#zona-sesion').isHidden(), true);

  // «+ Máquina» abre el diálogo y «Cancelar» lo cierra.
  await page.locator('#pestanas').getByRole('button', { name: '+ Máquina' }).click();
  const dialogo = page.locator('#dlg-maquina');
  await dialogo.waitFor();
  await dialogo.getByRole('button', { name: 'Cancelar' }).click();
  await esperar(() => dialogo.isHidden(), { mensaje: 'el diálogo no se cerró' });

  await page.locator('#sin-maquinas').getByRole('button', { name: 'Agregar máquina' }).click();
  await dialogo.waitFor();
  assert.equal(await valor(page, '#maq-tarifa'), '1.00');
  assert.equal(await valor(page, '#maq-meta'), '20');
  await page.getByLabel('Nombre').fill('Láser 1');
  await page.getByLabel('Tarifa por minuto (S/)').fill('1.00');
  await page.getByLabel('Meta de tiempo perdido (min/día)').fill('20');
  await dialogo.getByRole('button', { name: 'Agregar máquina' }).click();

  await esperarAviso(page, 'Máquina «Láser 1» agregada.');
  await esperarTexto(page.locator('#pestanas a[aria-current="page"]'), 'Láser 1');
  await esperarTexto(page.locator('#pestanas a[aria-current="page"]'), 'S/ 1.00/min');
  assert.equal(await texto(page, '#titulo-maquina'), 'Nueva sesión · Láser 1');
  assert.equal(await page.locator('#sin-maquinas').isHidden(), true);
  await esperarTexto(page.locator('#ayuda-inicial'), 'Primera sesión de esta máquina');
  const maquinas = await consultar(BASE, 'select nombre, tarifa_minuto::text, meta_perdida_min, ultima_lectura_min from public.maquinas');
  assert.deepEqual(maquinas, [{ nombre: 'Láser 1', tarifa_minuto: '1.00', meta_perdida_min: 20, ultima_lectura_min: null }]);
  sinErrores(page);
});

prueba('Láser: Ana registra 3234:07 → 3236:43, la resta a mano da 2:36 y S/ 156.00; la siguiente lectura inicial se completa sola', async () => {
  const { page } = sesion.ana;
  await ir(page, srv, 'laser.html');
  await esperarTexto(page.locator('#titulo-maquina'), 'Nueva sesión · Láser 1');
  assert.equal(await page.locator('#pestanas').getByRole('button', { name: '+ Máquina' }).count(), 0, 'una vendedora no agrega máquinas');
  assert.equal(await valor(page, '#ih'), '');

  await page.fill('#ih', '3234');
  await page.fill('#im', '07');
  await page.fill('#fh', '3236');
  await page.fill('#fm', '43');
  await esperarTexto(page.locator('#resta .resta__res'), '2:36');
  assert.equal(await texto(page, '#resta .resta__monto'), 'S/ 156.00');
  assert.match(await texto(page, '#resta .resta__min'), /2 h 36 min = 156 minutos/);
  assert.equal(await page.locator('#resta .resta__presta').count(), 0, '43 ≥ 07: no hay préstamo');

  await page.getByRole('button', { name: 'Guardar sesión' }).click();
  await esperarAviso(page, 'Sesión guardada: 156 min · S/ 156.00');
  await esperar(async () => (await valor(page, '#ih')) === '3236' && (await valor(page, '#im')) === '43',
    { mensaje: 'la lectura inicial no se completó con 3236:43' });
  assert.equal(await valor(page, '#fh'), '');
  await esperarTexto(page.locator('#ayuda-inicial'), '3236:43');
  await esperarTexto(page.locator('#lista-sesiones'), '3234:07 → 3236:43 · 2 h 36 min');
  await esperarTexto(page.locator('#lista-sesiones'), 'S/ 156.00');

  const [s] = await consultar(BASE, `select p.nombre, s.minutos, s.monto::text, s.monto_pagado::text, s.metodo_pago::text, s.fecha = public.hoy_lima() as hoy
    from public.sesiones_laser s join public.perfiles p on p.id = s.vendedor_id`);
  assert.deepEqual(s, { nombre: 'Ana', minutos: 156, monto: '156.00', monto_pagado: '156.00', metodo_pago: 'efectivo', hoy: true });
  sinErrores(page);
});

prueba('Láser: Beto registra 3236:53 → 3237:30 por Yape pagando 30; aparece «Hueco de 10 min» y el tiempo perdido es 10 min', async () => {
  sesion.beto = await entrar(nav, srv, BETO);
  const { page } = sesion.beto;
  await esperarCarga(page);
  await esperarTexto(page.locator('#titulo-maquina'), 'Láser 1');
  assert.equal(await valor(page, '#ih'), '3236', 'la lectura inicial viene de la última lectura de la máquina');
  assert.equal(await valor(page, '#im'), '43');

  await page.fill('#im', '53');
  await page.fill('#fh', '3237');
  await page.fill('#fm', '30');
  await esperarTexto(page.locator('#resta .resta__res'), '0:37');
  await esperarTexto(page.locator('#resta .resta__presta'), 'presta 1 h → 3236:90');
  assert.equal(await texto(page, '#resta .resta__monto'), 'S/ 37.00');
  await page.locator('#metodos label', { hasText: 'Yape' }).click();
  await page.getByLabel('Monto pagado (S/)').fill('40');
  await page.getByRole('button', { name: 'Guardar sesión' }).click();
  await esperarTexto(page.locator('#error-sesion'), 'no puede ser mayor que el total');
  await page.getByLabel('Monto pagado (S/)').fill('30');
  await page.getByRole('button', { name: 'Guardar sesión' }).click();
  await esperarAviso(page, 'Sesión guardada: 37 min · S/ 37.00');

  await esperarTexto(page.locator('#lista-sesiones .hueco'), 'Hueco de 10 min');
  const perdido = page.locator('#kpis .kpi', { hasText: 'Tiempo perdido' });
  await esperarTexto(perdido.locator('.kpi__valor'), '10 min');
  await esperarTexto(page.locator('#kpis .kpi', { hasText: 'Tus cobros' }).locator('.kpi__valor'), 'S/ 37.00');
  // Su propia sesión muestra monto, método y deuda; la de Ana solo el tiempo.
  const suya = filaCon(page, '#lista-sesiones', '3236:53 → 3237:30');
  await esperarTexto(suya, '37 min');
  assert.match(limpio(await suya.innerText()), /Yape/);
  assert.match(limpio(await suya.innerText()), /Debe S\/ 7\.00/);
  const deAna = filaCon(page, '#lista-sesiones', '3234:07 → 3236:43');
  assert.equal(limpio(await deAna.locator('.lista__monto').innerText()), '', 'Beto no ve el monto de Ana');
  assert.doesNotMatch(limpio(await deAna.innerText()), /S\/|Efectivo/);

  const [s] = await consultar(BASE, `select minutos, monto::text, monto_pagado::text, metodo_pago::text from public.sesiones_laser
    where vendedor_id = (select id from public.perfiles where nombre = 'Beto')`);
  assert.deepEqual(s, { minutos: 37, monto: '37.00', monto_pagado: '30.00', metodo_pago: 'yape' });
  sinErrores(page);
});

prueba('Láser: Ana ve el tiempo de la sesión de Beto pero no su monto', async () => {
  const { page } = sesion.ana;
  await ir(page, srv, 'laser.html');
  const deBeto = filaCon(page, '#lista-sesiones', '3236:53 → 3237:30');
  await esperarTexto(deBeto, '37 min');
  assert.equal(limpio(await deBeto.locator('.lista__monto').innerText()), '');
  assert.doesNotMatch(limpio(await deBeto.innerText()), /S\/|Yape|Debe/);
  await esperarTexto(page.locator('#lista-sesiones .hueco'), 'Hueco de 10 min');
  await esperarTexto(page.locator('#kpis .kpi', { hasText: 'Tus cobros' }).locator('.kpi__valor'), 'S/ 156.00');
  await esperarTexto(page.locator('#kpis .kpi', { hasText: 'Tiempo perdido' }).locator('.kpi__valor'), '10 min');
  sinErrores(page);
});

prueba('Láser: préstamo de una hora (10:50 → 12:10 muestra «presta 1 h») y lectura final menor da error', async () => {
  const { page } = sesion.ana;
  await page.fill('#ih', '10');
  await page.fill('#im', '50');
  await page.fill('#fh', '12');
  await page.fill('#fm', '10');
  await esperarTexto(page.locator('#resta .resta__presta'), 'presta 1 h → 11:70');
  assert.equal(await texto(page, '#resta .resta__res'), '1:20');
  assert.equal(await texto(page, '#resta .resta__monto'), 'S/ 80.00');

  await page.fill('#fh', '9');
  await page.fill('#fm', '00');
  await page.getByRole('button', { name: 'Guardar sesión' }).click();
  await esperarTexto(page.locator('#error-sesion'), 'La lectura final debe ser mayor que la inicial.');
  assert.equal(await page.locator('#fh').getAttribute('aria-invalid'), 'true');
  const [{ n }] = await consultar(BASE, 'select count(*)::int as n from public.sesiones_laser');
  assert.equal(n, 2, 'no se guardó nada');
  await page.reload();
  sinErrores(page);
});

/* =====================================================================================
 * Ventas
 * ===================================================================================== */
async function agregarDesdeBuscador(page, consulta, esperado) {
  const buscar = page.getByLabel('Buscar material');
  await buscar.fill(consulta);
  await esperarTexto(page.locator('#resultados button').first(), esperado);
  await buscar.press('Enter');
}

prueba('Ventas: Ana escribe «2 panka 1.5» y «1/2 liner 1» con Enter, agrega «Corte» 20 y guarda S/ 52.00', async () => {
  const { page } = sesion.ana;
  await ir(page, srv, 'ventas.html');
  await esperarTexto(page.locator('#titulo-hoy'), 'Tus ventas de hoy');

  await agregarDesdeBuscador(page, '2 panka 1.5', 'Panka 1.5 · 100x70');
  const lineas = page.locator('#lineas li.linea');
  await esperar(async () => (await lineas.count()) === 1, { mensaje: 'no se agregó la línea de Panka' });
  const panka = lineas.nth(0);
  assert.equal(limpio(await panka.locator('.linea__nombre').innerText()), 'Panka 1.5 · 100x70');
  assert.equal(await panka.locator('.linea__cant').inputValue(), '2');
  assert.equal(await panka.locator('.linea__precio').inputValue(), '14.00');
  assert.equal(await panka.locator('input[value="entera"]').isChecked(), true);
  assert.equal(await page.getByLabel('Buscar material').inputValue(), '', 'el buscador se limpia');

  await agregarDesdeBuscador(page, '1/2 liner 1', 'Liner 1 · 100x70');
  await esperar(async () => (await lineas.count()) === 2, { mensaje: 'no se agregó la línea de Liner' });
  const liner = lineas.nth(1);
  assert.equal(limpio(await liner.locator('.linea__nombre').innerText()), 'Liner 1 · 100x70');
  assert.equal(await liner.locator('input[value="media"]').isChecked(), true);
  assert.equal(await liner.locator('.linea__precio').inputValue(), '4.00');
  await esperarTexto(page.locator('#total'), 'S/ 32.00');

  await page.getByRole('button', { name: '+ Otro concepto' }).click();
  await esperar(async () => (await lineas.count()) === 3, { mensaje: 'no se agregó la línea de otro concepto' });
  const otro = lineas.nth(2);
  await otro.getByLabel('Descripción del concepto').fill('Corte');
  await otro.locator('.linea__precio').fill('20');
  await esperarTexto(page.locator('#total'), 'S/ 52.00');

  await page.getByRole('button', { name: 'Guardar venta' }).click();
  await esperarAviso(page, 'Venta guardada · S/ 52.00');
  await esperarTexto(page.locator('#ventas-hoy'), '2 Panka 1.5 · 100x70, ½ Liner 1 · 100x70, Corte');
  await esperarTexto(page.locator('#ventas-hoy'), 'S/ 52.00');
  await esperarTexto(page.locator('#total-hoy'), 'S/ 52.00');
  await esperar(async () => (await lineas.count()) === 0, { mensaje: 'el formulario no se limpió' });
  await esperarTexto(page.locator('#total'), 'S/ 0.00');

  const items = await consultar(BASE, `select i.concepto, i.presentacion::text, i.cantidad::text, i.subtotal::text, v.total::text as total
    from public.venta_items i join public.ventas v on v.id = i.venta_id order by i.id`);
  assert.deepEqual(items, [
    { concepto: 'Panka 1.5 · 100x70', presentacion: 'entera', cantidad: '2.0', subtotal: '28.00', total: '52.00' },
    { concepto: 'Liner 1 · 100x70', presentacion: 'media', cantidad: '1.0', subtotal: '4.00', total: '52.00' },
    { concepto: 'Corte', presentacion: 'unidad', cantidad: '1.0', subtotal: '20.00', total: '52.00' },
  ]);
  sinErrores(page);
});

prueba('Ventas: Beto no ve la venta de Ana; el admin sí, con el nombre de Ana', async () => {
  const { page } = sesion.beto;
  await ir(page, srv, 'ventas.html');
  await esperarTexto(page.locator('#ventas-hoy'), 'Aún no hay ventas hoy');
  assert.equal(await texto(page, '#total-hoy'), 'S/ 0.00');
  sinErrores(page);

  const adm = sesion.dueno.page;
  await ir(adm, srv, 'ventas.html');
  await esperarTexto(adm.locator('#titulo-hoy'), 'Ventas de hoy');
  await esperarTexto(adm.locator('#ventas-hoy'), 'Ana');
  await esperarTexto(adm.locator('#ventas-hoy'), 'S/ 52.00');
  sinErrores(adm);
});

/* =====================================================================================
 * Stock
 * ===================================================================================== */
const filaProducto = (page, nombre) => page.locator('#filas tr').filter({ has: page.locator('td.principal', { hasText: new RegExp(`^${nombre.replace('.', '\\.')}$`) }) });

prueba('Stock (vendedora): «acrilico 92x60» filtra las 4 filas de acrílico; Panka 1.5 muestra −2 «faltan compras»; sin costos ni botones de admin', async () => {
  const { page } = sesion.ana;
  await ir(page, srv, 'stock.html');
  await esperar(async () => (await page.locator('#filas tr').count()) === 55, { mensaje: 'no cargaron los 55 productos' });
  assert.deepEqual(await textos(page.locator('#cabecera th')), ['Producto', 'Medida', 'Entera', 'Media', 'Stock']);
  assert.equal(await page.locator('#acciones-admin').isHidden(), true);
  assert.equal(await page.locator('#zona-compras').isHidden(), true);

  await page.getByLabel('Buscar').fill('acrilico 92x60');
  await esperar(async () => (await page.locator('#filas tr').count()) === 4, { mensaje: 'el buscador no dejó 4 filas' });
  const nombres = (await page.locator('#filas td.principal').allInnerTexts()).map(limpio).sort();
  assert.deepEqual(nombres, ['Acrílico 1.5', 'Acrílico 2', 'Acrílico 3', 'Acrílico blanco 1.5']);
  await esperarTexto(page.locator('#conteo'), 'Mostrando 4 de 55');

  await page.getByLabel('Buscar').fill('panka 1.5');
  const panka = filaProducto(page, 'Panka 1.5');
  await esperarTexto(panka, 'faltan compras');
  assert.match(limpio(await panka.locator('td').nth(4).innerText()), /^[-−]2 · faltan compras$/);
  sinErrores(page);
});

prueba('Stock (admin): registra la compra de 10 Panka 1.5 a S/ 9.00 → stock 8, costo S/ 9.00 y margen', async () => {
  const { page } = sesion.dueno;
  await ir(page, srv, 'stock.html');
  const cabecera = await textos(page.locator('#cabecera th'));
  assert.deepEqual(cabecera.slice(0, 7), ['Producto', 'Medida', 'Entera', 'Media', 'Stock', 'Costo prom.', 'Margen']);

  await page.getByRole('button', { name: '+ Registrar compra' }).click();
  const dlg = page.locator('#dlg-compra');
  await dlg.waitFor();
  await dlg.getByLabel('Producto').selectOption({ label: 'Panka 1.5 · 100x70' });
  assert.equal(await dlg.getByLabel('Fecha de compra').inputValue(), await page.evaluate(() => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())));
  await dlg.getByLabel('Cantidad (planchas)').fill('10');
  await dlg.getByLabel('Precio de compra c/u (S/)').fill('9.00');
  await esperarTexto(page.locator('#compra-total'), 'Total de la compra: S/ 90.00');
  await dlg.getByRole('button', { name: 'Guardar compra' }).click();
  await esperarAviso(page, 'Compra registrada: 10 planchas · S/ 90.00');

  await page.getByLabel('Buscar').fill('panka 1.5');
  const panka = filaProducto(page, 'Panka 1.5');
  await esperarTexto(panka.locator('td').nth(4), /^8$/);
  assert.equal(limpio(await panka.locator('td').nth(5).innerText()), 'S/ 9.00');
  assert.equal(limpio(await panka.locator('td').nth(6).innerText()), 'S/ 5.00 (36%)');
  await esperarTexto(page.locator('#compras'), 'Panka 1.5 · 100x70');
  const compra = (await filas(page.locator('#compras')))[0];
  assert.deepEqual(compra.slice(1, 5), ['Panka 1.5 · 100x70', '10', 'S/ 9.00', 'S/ 90.00']);
  sinErrores(page);
});

prueba('Stock (admin): «Ajuste de stock» por conteo físico deja el stock en lo contado', async () => {
  const { page } = sesion.dueno;
  await page.getByRole('button', { name: 'Ajuste de stock' }).click();
  const dlg = page.locator('#dlg-ajuste');
  await dlg.waitFor();
  await dlg.getByLabel('Producto').selectOption({ label: 'Panka 1.5 · 100x70' });
  await esperarTexto(page.locator('#ajuste-ayuda'), 'Stock en el sistema: 8. Se ajusta a lo que contaste.');
  await dlg.getByLabel('Planchas que contaste').fill('7');
  await dlg.getByRole('button', { name: 'Guardar ajuste' }).click();
  await esperarAviso(page, 'Stock de Panka 1.5 · 100x70 ajustado (-1).');
  await page.getByLabel('Buscar').fill('panka 1.5');
  await esperarTexto(filaProducto(page, 'Panka 1.5').locator('td').nth(4), /^7$/);
  const ajustes = await consultar(BASE, 'select cantidad::text, motivo::text from public.ajustes_stock');
  assert.deepEqual(ajustes, [{ cantidad: '-1.0', motivo: 'conteo' }]);
  sinErrores(page);
});

/* =====================================================================================
 * Caja
 * ===================================================================================== */
const filasCuaderno = async (page) => (await page.locator('#cuaderno .cuaderno__fila').evaluateAll(
  (fs) => fs.map((f) => [...f.children].map((c) => c.innerText).join(' | ')))).map(limpio);

prueba('Caja (admin): cierre como el cuaderno con láser + materiales, Yape restado y el gasto «Bolsa rosa» 3.00 restado del efectivo', async () => {
  const { page } = sesion.dueno;
  await ir(page, srv, 'caja.html');
  await esperarTexto(page.locator('#cuaderno'), 'Efectivo en caja');
  assert.equal(await texto(page, '#alcance-cierre'), 'Todo el taller');
  assert.deepEqual(await filasCuaderno(page), [
    'Láser | 193.00', 'Materiales | 52.00', 'Total | 245.00', '− Yape | 30.00', '− Por cobrar | 7.00', 'Efectivo en caja | S/ 208.00',
  ]);

  await page.getByLabel('Concepto').fill('Bolsa rosa');
  await page.getByLabel('Monto (S/)').fill('3.00');
  await page.getByRole('button', { name: 'Agregar gasto' }).click();
  await esperarAviso(page, 'Gasto agregado: Bolsa rosa · S/ 3.00');
  await esperarTexto(page.locator('#cuaderno'), 'S/ 205.00');
  assert.deepEqual(await filasCuaderno(page), [
    'Láser | 193.00', 'Materiales | 52.00', 'Total | 245.00', '− Yape | 30.00', '− Por cobrar | 7.00',
    '− Gastos en efectivo | 3.00', 'Efectivo en caja | S/ 205.00',
  ]);
  const gasto = filaCon(page, '#lista-gastos', 'Bolsa rosa');
  await esperarTexto(gasto, 'S/ 3.00');
  assert.match(limpio(await gasto.innerText()), /Dueño · Efectivo/);
  sinErrores(page);
});

prueba('Caja (admin): tabla por persona, materiales vendidos por persona y láser por máquina', async () => {
  const { page } = sesion.dueno;
  assert.equal(await texto(page, '#titulo-personas'), 'Por persona');
  const personas = await filas(page.locator('#personas'));
  assert.deepEqual(personas, [
    ['Ana', 'S/ 156.00 · 156 min', 'S/ 52.00', 'S/ 208.00', 'S/ 208.00', 'S/ 0.00', 'S/ 0.00', 'S/ 0.00'],
    ['Beto', 'S/ 37.00 · 37 min', 'S/ 0.00', 'S/ 37.00', 'S/ 0.00', 'S/ 30.00', 'S/ 7.00', 'S/ 0.00'],
    ['Dueño', 'S/ 0.00', 'S/ 0.00', 'S/ 0.00', 'S/ 0.00', 'S/ 0.00', 'S/ 0.00', 'S/ 3.00'],
  ]);
  assert.deepEqual((await filas(page.locator('#personas-total')))[0],
    ['Total', 'S/ 193.00', 'S/ 52.00', 'S/ 245.00', 'S/ 208.00', 'S/ 30.00', 'S/ 7.00', 'S/ 3.00']);

  assert.deepEqual(await filas(page.locator('#materiales')), [
    ['Ana', 'S/ 52.00'],
    ['Panka 1.5 · 100x70', '2', '—', '—', 'S/ 28.00'],
    ['Corte', '—', '—', '1', 'S/ 20.00'],
    ['Liner 1 · 100x70', '—', '1', '—', 'S/ 4.00'],
  ]);

  const maquinas = await filas(page.locator('#maquinas'));
  assert.deepEqual(maquinas, [['Láser 1', '2', '3234:07 → 3237:30', '3 h 13 min', '10 min / meta 20', 'S/ 193.00']]);
  sinErrores(page);
});

prueba('Caja (admin): filtro por persona, exportar CSV (ventas y láser) y borrar un gasto', async () => {
  const { page } = sesion.dueno;
  await page.locator('#persona').selectOption({ label: 'Beto' });
  await esperarTexto(page.locator('#alcance-cierre'), 'Solo Beto');
  assert.deepEqual(await filasCuaderno(page), [
    'Láser | 37.00', 'Materiales | 0.00', 'Total | 37.00', '− Yape | 30.00', '− Por cobrar | 7.00', 'Efectivo en caja | S/ 0.00',
  ]);
  await page.locator('#persona').selectOption({ label: 'Todas' });
  await esperarTexto(page.locator('#alcance-cierre'), 'Todo el taller');

  const descargar = async (boton) => {
    const [descarga] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: boton }).click()]);
    return { nombre: descarga.suggestedFilename(), contenido: readFileSync(await descarga.path(), 'utf8') };
  };
  const ventas = await descargar('Exportar ventas (CSV)');
  assert.match(ventas.nombre, /^ventas_\d{4}-\d{2}-\d{2}_\d{4}-\d{2}-\d{2}\.csv$/);
  const lineasVentas = ventas.contenido.replace(/^﻿/, '').split('\r\n');
  assert.equal(lineasVentas.length, 4, 'cabecera + 3 líneas de la venta de Ana');
  assert.match(lineasVentas[1], /;Ana;;Panka 1\.5 · 100x70;entera;2;14;28;Efectivo;52;52$/);
  const laser = await descargar('Exportar láser (CSV)');
  const lineasLaser = laser.contenido.replace(/^﻿/, '').split('\r\n');
  assert.equal(lineasLaser.length, 3, 'cabecera + 2 sesiones');
  assert.match(lineasLaser[1], /;Láser 1;Ana;3234:07;3236:43;156;1;156;156;Efectivo;$/);
  assert.match(lineasLaser[2], /;Láser 1;Beto;3236:53;3237:30;37;1;37;30;Yape;$/);

  await page.getByLabel('Concepto').fill('Prueba para borrar');
  await page.getByLabel('Monto (S/)').fill('1');
  await page.getByRole('button', { name: 'Agregar gasto' }).click();
  await esperarAviso(page, 'Gasto agregado: Prueba para borrar · S/ 1.00');
  await esperarTexto(page.locator('#cuaderno'), 'S/ 204.00');
  await page.getByRole('button', { name: 'Borrar gasto Prueba para borrar' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Sí, borrar' }).click();
  await esperarAviso(page, 'Gasto borrado.');
  await esperarTexto(page.locator('#cuaderno'), 'S/ 205.00');
  assert.equal(await filaCon(page, '#lista-gastos', 'Prueba para borrar').count(), 0);
  const gastos = await consultar(BASE, 'select concepto from public.gastos order by id');
  assert.deepEqual(gastos, [{ concepto: 'Bolsa rosa' }]);
  sinErrores(page);
});

/** Texto de un PDF hecho por js/pdf.js (contenido sin comprimir): junta las cadenas de cada «Tj». */
function textoPDF(bytes) {
  const crudo = Buffer.from(bytes).toString('latin1');
  assert.ok(crudo.startsWith('%PDF-1.4') && crudo.trimEnd().endsWith('%%EOF'), 'es un PDF completo');
  const WIN = { 0x85: '…', 0x96: '–', 0x97: '—', 0x95: '•' };
  return [...crudo.matchAll(/\(((?:\\.|[^\\)])*)\) Tj/g)].map(([, s]) =>
    s.replace(/\\([0-7]{3}|.)/g, (_, e) => (e.length === 3 ? String.fromCharCode(parseInt(e, 8)) : e))
      .replace(/[\x80-\x9f]/g, (c) => WIN[c.charCodeAt(0)] ?? c).replace(/\xa0/g, ' ')).join('\n');
}

/** Descarga lo que dispara `accion` y espera `cuantos` archivos. */
async function descargas(page, accion, cuantos = 1) {
  const lista = [];
  const listo = new Promise((resolver) => {
    const alBajar = (d) => { lista.push(d); if (lista.length === cuantos) { page.off('download', alBajar); resolver(); } };
    page.on('download', alBajar);
  });
  await accion();
  await listo;
  return Promise.all(lista.map(async (d) => ({ nombre: d.suggestedFilename(), texto: textoPDF(readFileSync(await d.path())) })));
}

prueba('Caja (admin): «Descargar PDF» todo junto y por separado (cierre, láser por máquina, ventas y gastos)', async () => {
  const { page } = sesion.dueno;
  await page.getByRole('button', { name: 'Descargar PDF' }).first().click();
  const dlg = page.locator('#dlg-pdf');
  await dlg.waitFor();
  await esperarTexto(dlg.locator('#pdf-alcance'), 'Todo el taller');
  await esperar(async () => (await dlg.locator('#pdf-maquina option').count()) === 2, { mensaje: 'no cargaron las máquinas' });

  // Sin secciones marcadas no descarga.
  for (const s of ['Cierre de caja', 'Láser por máquina', 'Ventas de materiales', 'Gastos']) await dlg.getByLabel(s).uncheck();
  await dlg.getByRole('button', { name: 'Descargar PDF' }).click();
  await esperarTexto(dlg.locator('#error-pdf'), 'Marca al menos una sección');
  for (const s of ['Cierre de caja', 'Láser por máquina', 'Ventas de materiales', 'Gastos']) await dlg.getByLabel(s).check();

  const [junto] = await descargas(page, () => dlg.getByRole('button', { name: 'Descargar PDF' }).click());
  assert.match(junto.nombre, /^reporte_\d{4}-\d{2}-\d{2}\.pdf$/);
  for (const t of ['Reporte del taller', 'Todo el taller', 'Cierre de caja', 'Efectivo en caja', 'S/ 205.00', 'Por persona',
    'Láser por máquina', 'Láser 1', '3234:07 a 3236:43', '3236:53 a 3237:30', 'Yape · debe 7.00', 'S/ 193.00',
    'Ventas de materiales', 'Panka 1.5 · 100x70', '2 enteras', 'Resumen por producto', 'Gastos', 'Bolsa rosa', 'Página 1 de']) {
    assert.ok(junto.texto.includes(t), `el PDF junto incluye «${t}»`);
  }
  await esperarAviso(page, `PDF listo: ${junto.nombre}`);
  await esperar(() => dlg.isHidden(), { mensaje: 'el diálogo no se cerró' });

  // Por separado: un archivo por sección y uno por máquina.
  await page.getByRole('button', { name: 'Descargar PDF' }).first().click();
  await dlg.waitFor();
  await dlg.getByText('Por separado').click();
  const separados = await descargas(page, () => dlg.getByRole('button', { name: 'Descargar PDF' }).click(), 4);
  const nombres = separados.map((d) => d.nombre.replace(/_\d{4}-\d{2}-\d{2}\.pdf$/, ''));
  assert.deepEqual(nombres, ['cierre', 'laser_laser-1', 'ventas', 'gastos']);
  const [cierre, laser, ventas, gastos] = separados.map((d) => d.texto);
  assert.match(cierre, /Efectivo en caja/);
  assert.doesNotMatch(cierre, /Bolsa rosa|3234:07 a/, 'el cierre no trae el detalle de otras secciones');
  assert.match(laser, /Láser · Láser 1/);
  assert.match(laser, /Tarifa S\/ 1\.00\/min · meta de tiempo perdido: 20 min\/día/);
  assert.doesNotMatch(laser, /Panka/);
  assert.match(ventas, /Liner 1 · 100x70/);
  assert.match(gastos, /Bolsa rosa/);
  sinErrores(page);
});

prueba('Caja (vendedora): Ana solo ve sus propios números', async () => {
  const { page } = sesion.ana;
  await ir(page, srv, 'caja.html');
  await esperarTexto(page.locator('#cuaderno'), 'Efectivo en caja');
  assert.equal(await texto(page, '#alcance-cierre'), 'Solo tus registros, Ana');
  assert.deepEqual(await filasCuaderno(page), [
    'Láser | 156.00', 'Materiales | 52.00', 'Total | 208.00', 'Efectivo en caja | S/ 208.00',
  ]);
  assert.equal(await page.locator('#campo-persona').isHidden(), true);
  assert.equal(await texto(page, '#titulo-personas'), 'Tu resumen');
  assert.deepEqual(await filas(page.locator('#personas')),
    [['Ana', 'S/ 156.00 · 156 min', 'S/ 52.00', 'S/ 208.00', 'S/ 208.00', 'S/ 0.00', 'S/ 0.00', 'S/ 0.00']]);
  await esperarTexto(page.locator('#lista-gastos'), 'Sin gastos en este rango');
  const todo = limpio(await page.locator('main').innerText());
  assert.doesNotMatch(todo, /Beto|Bolsa rosa|Dueño/, 'no aparecen datos de otras personas');
  const cabecera = await textos(page.locator('#cabecera-maquinas th'));
  assert.equal(cabecera.includes('Monto'), false, 'la vendedora no ve el monto por máquina');
  sinErrores(page);
});

prueba('Caja (vendedora): el PDF de Ana solo trae sus registros; desde Láser «PDF del día» baja solo esa máquina', async () => {
  const { page } = sesion.ana;
  await page.getByRole('button', { name: 'Descargar PDF' }).first().click();
  const dlg = page.locator('#dlg-pdf');
  await dlg.waitFor();
  await esperarTexto(dlg.locator('#pdf-alcance'), 'Solo tus registros, Ana');
  await esperar(async () => (await dlg.locator('#pdf-maquina option').count()) === 2, { mensaje: 'no cargaron las máquinas' });
  const [pdf] = await descargas(page, () => dlg.getByRole('button', { name: 'Descargar PDF' }).click());
  assert.match(pdf.texto, /Solo Ana/);
  assert.match(pdf.texto, /3234:07 a 3236:43/);
  assert.doesNotMatch(pdf.texto, /Beto|Bolsa rosa|3236:53 a 3237:30/, 'no aparecen datos de otras personas');
  assert.equal(pdf.texto.includes('Por persona'), false);

  await ir(page, srv, 'laser.html');
  await page.getByRole('link', { name: 'Descargar el PDF de hoy de Láser 1' }).click();
  await page.waitForURL(/caja\.html/);
  await dlg.waitFor();
  assert.equal(await dlg.getByLabel('Cierre de caja').isChecked(), false);
  assert.equal(await dlg.getByLabel('Láser por máquina').isChecked(), true);
  await esperar(async () => (await dlg.locator('#pdf-maquina').inputValue()) !== '', { mensaje: 'no se eligió la máquina' });
  const [delDia] = await descargas(page, () => dlg.getByRole('button', { name: 'Descargar PDF' }).click());
  assert.match(delDia.nombre, /^laser_laser-1_\d{4}-\d{2}-\d{2}\.pdf$/);
  assert.match(delDia.texto, /Láser 1/);
  assert.doesNotMatch(delDia.texto, /Cierre de caja|Ventas de materiales/);
  assert.doesNotMatch(page.url(), /pdf=/, 'el parámetro se quita de la dirección');
  sinErrores(page);
});

/* =====================================================================================
 * Ajustes
 * ===================================================================================== */
prueba('Ajustes (admin): edita la tarifa de «Láser 1» y la vendedora ve la nueva tarifa en Láser', async () => {
  const { page } = sesion.dueno;
  await ir(page, srv, 'ajustes.html');
  assert.equal(await texto(page, '#titulo-pagina'), 'Ajustes');
  const fila = filaCon(page, '#maquinas', 'Láser 1');
  await esperarTexto(fila, 'S/ 1.00/min');
  assert.match(limpio(await fila.innerText()), /3237:30/);
  await page.getByRole('button', { name: 'Editar Láser 1' }).click();
  const dlg = page.locator('#dlg-maquina');
  await dlg.waitFor();
  assert.equal(await dlg.getByLabel('Tarifa por minuto (S/)').inputValue(), '1.00');
  await dlg.getByLabel('Tarifa por minuto (S/)').fill('1.20');
  await dlg.getByRole('button', { name: 'Guardar máquina' }).click();
  await esperarAviso(page, 'Máquina «Láser 1» actualizada.');
  await esperarTexto(filaCon(page, '#maquinas', 'Láser 1'), 'S/ 1.20/min');
  const [m] = await consultar(BASE, 'select tarifa_minuto::text, ultima_lectura_min from public.maquinas');
  assert.deepEqual(m, { tarifa_minuto: '1.20', ultima_lectura_min: 3237 * 60 + 30 });
  sinErrores(page);

  const ana = sesion.ana.page;
  await ir(ana, srv, 'laser.html');
  await esperarTexto(ana.locator('#tarifa'), 'S/ 1.20 por minuto');
  sinErrores(ana);
});

prueba('Ajustes (admin): máquina sin medir tiempo perdido («No se mide») y borrar máquinas (con sesiones solo se puede desactivar)', async () => {
  const { page } = sesion.dueno;
  await page.getByRole('button', { name: '+ Máquina' }).click();
  const dlg = page.locator('#dlg-maquina');
  await dlg.waitFor();
  assert.equal(await dlg.getByRole('button', { name: 'Borrar máquina' }).isHidden(), true, 'una máquina nueva no se puede borrar');
  await dlg.getByLabel('Nombre').fill('Láser 2');
  await dlg.getByLabel('Medir tiempo perdido').uncheck();
  assert.equal(await dlg.getByLabel('Meta de tiempo perdido (min/día)').isDisabled(), true);
  await dlg.getByRole('button', { name: 'Guardar máquina' }).click();
  await esperarAviso(page, 'Máquina «Láser 2» agregada.');
  await esperarTexto(filaCon(page, '#maquinas', 'Láser 2'), 'No se mide');
  const [l2] = await consultar(BASE, "select meta_perdida_min from public.maquinas where nombre = 'Láser 2'");
  assert.equal(l2.meta_perdida_min, null);

  // En Láser no aparece el tiempo perdido de esa máquina.
  await ir(page, srv, 'laser.html');
  await page.locator('#pestanas').getByRole('link', { name: /Láser 2/ }).click();
  await esperarTexto(page.locator('#titulo-dia'), 'Hoy en Láser 2');
  await esperar(async () => (await page.locator('#kpis .kpi').count()) > 0, { mensaje: 'no aparecieron los indicadores' });
  const etiquetas = await textos(page.locator('#kpis .kpi__etiqueta'));
  assert.equal(etiquetas.some((t) => /perdido/i.test(t)), false, `sin «Tiempo perdido»: ${etiquetas.join(', ')}`);
  sinErrores(page);

  // Volver a medirlo y después borrarla (no tiene sesiones).
  await ir(page, srv, 'ajustes.html');
  await page.getByRole('button', { name: 'Editar Láser 2' }).click();
  await dlg.waitFor();
  assert.equal(await dlg.getByLabel('Medir tiempo perdido').isChecked(), false);
  await dlg.getByLabel('Medir tiempo perdido').check();
  await dlg.getByLabel('Meta de tiempo perdido (min/día)').fill('15');
  await dlg.getByRole('button', { name: 'Guardar máquina' }).click();
  await esperarAviso(page, 'Máquina «Láser 2» actualizada.');
  await esperarTexto(filaCon(page, '#maquinas', 'Láser 2'), '15 min');

  await page.getByRole('button', { name: 'Editar Láser 2' }).click();
  await dlg.waitFor();
  await dlg.getByRole('button', { name: 'Borrar máquina' }).click();
  const confirmar = page.locator('dialog[open]', { hasText: '¿Borrar Láser 2?' });
  await confirmar.waitFor();
  await confirmar.getByRole('button', { name: 'Sí, borrar' }).click();
  await esperarAviso(page, 'Máquina «Láser 2» borrada.');
  await esperar(async () => (await filaCon(page, '#maquinas', 'Láser 2').count()) === 0, { mensaje: 'la fila no se fue' });

  // Láser 1 tiene sesiones: se ofrece desactivarla en lugar de borrarla.
  await page.getByRole('button', { name: 'Editar Láser 1' }).click();
  await dlg.waitFor();
  await dlg.getByRole('button', { name: 'Borrar máquina' }).click();
  const aviso = page.locator('dialog[open]', { hasText: '«Láser 1» no se puede borrar' });
  await aviso.waitFor();
  assert.match(limpio(await aviso.innerText()), /Tiene 2 sesiones registradas/);
  await aviso.getByRole('button', { name: 'Cancelar' }).click();
  const maquinas = await consultar(BASE, 'select nombre, activa from public.maquinas order by id');
  assert.deepEqual(maquinas, [{ nombre: 'Láser 1', activa: true }]);
  sinErrores(page);
});

prueba('Ajustes (admin): cambia nombre y rol de un usuario; quitarse el último rol de admin muestra «Debe quedar al menos un administrador activo.»', async () => {
  const { page } = sesion.dueno;
  await page.getByRole('button', { name: 'Editar Beto' }).click();
  const dlg = page.locator('#dlg-usuario');
  await dlg.waitFor();
  await dlg.getByLabel('Nombre').fill('Beto Ríos');
  await dlg.locator('label', { hasText: 'Admin' }).click();
  await dlg.getByRole('button', { name: 'Guardar usuario' }).click();
  await esperarAviso(page, 'Usuario «Beto Ríos» actualizado.');
  const beto = filaCon(page, '#usuarios', 'Beto Ríos');
  await esperarTexto(beto, 'Admin');
  assert.deepEqual(await consultar(BASE, "select nombre, rol::text from public.perfiles where email = 'beto@taller.pe'"), [{ nombre: 'Beto Ríos', rol: 'admin' }]);

  // Se deja a Beto como estaba (vendedor) para el resto de las pruebas.
  await page.getByRole('button', { name: 'Editar Beto Ríos' }).click();
  await dlg.waitFor();
  await dlg.getByLabel('Nombre').fill('Beto');
  await dlg.locator('label', { hasText: 'Vendedor' }).click();
  await dlg.getByRole('button', { name: 'Guardar usuario' }).click();
  await esperarAviso(page, 'Usuario «Beto» actualizado.');
  await esperarTexto(filaCon(page, '#usuarios', /^Beto/), 'Vendedor');

  // El dueño es el único admin: no puede quitarse el rol.
  permitirError(page, /status of 400/);
  await page.getByRole('button', { name: 'Editar Dueño' }).click();
  await dlg.waitFor();
  await dlg.locator('label', { hasText: 'Vendedor' }).click();
  await dlg.getByRole('button', { name: 'Guardar usuario' }).click();
  await esperarTexto(page.locator('#error-usuario'), 'Debe quedar al menos un administrador activo.');
  assert.equal(await dlg.isVisible(), true, 'el diálogo sigue abierto');
  await dlg.getByRole('button', { name: 'Cancelar' }).click();
  assert.deepEqual(await consultar(BASE, "select rol::text from public.perfiles where nombre = 'Dueño'"), [{ rol: 'admin' }]);
  sinErrores(page);
});

prueba('Ajustes (vendedora): «Mi cuenta» solo con la contraseña; el cambio de contraseña funciona al volver a entrar', async () => {
  const { page } = sesion.ana;
  await ir(page, srv, 'ajustes.html');
  assert.equal(await texto(page, '#titulo-pagina'), 'Mi cuenta');
  await esperarTexto(page.locator('#solo-admin'), 'Las máquinas y los usuarios solo los gestiona el administrador.');
  assert.equal(await page.locator('#zona-maquinas').isHidden(), true);
  assert.equal(await page.locator('#zona-usuarios').isHidden(), true);
  assert.equal(await texto(page, 'nav.nav a[aria-current="page"]'), 'Cuenta');

  const nueva = page.getByLabel('Nueva contraseña');
  const repetir = page.getByLabel('Repite la contraseña');
  await nueva.fill('corta');
  await repetir.fill('corta');
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await esperarTexto(page.locator('#error-clave'), 'al menos 6 caracteres');
  await nueva.fill('ana-clave-nueva-2');
  await repetir.fill('ana-clave-nueva-X');
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await esperarTexto(page.locator('#error-clave'), 'Las dos contraseñas no coinciden.');
  await repetir.fill('ana-clave-nueva-2');
  await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
  await esperarAviso(page, 'Contraseña cambiada.');
  sinErrores(page);

  await page.getByRole('button', { name: 'Salir' }).click();
  await esperar(() => !page.url().includes('/pages/'), { mensaje: 'Salir no volvió al login' });
  permitirError(page, /status of 400/);
  await page.getByLabel('Correo').fill(ANA.email);
  await page.getByLabel('Contraseña').fill(ANA.clave);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await esperarTexto(page.locator('#error-acceso'), 'Correo o contraseña incorrectos.');
  await page.getByLabel('Contraseña').fill('ana-clave-nueva-2');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await page.waitForURL('**/pages/laser.html**');
  ANA.clave = 'ana-clave-nueva-2';
  sinErrores(page);
});

prueba('Ajustes (admin): quitar el acceso a Beto lo saca con «Tu usuario está desactivado»; al devolvérselo vuelve a entrar', async () => {
  const { page } = sesion.dueno;
  await ir(page, srv, 'ajustes.html');
  const dlg = page.locator('#dlg-usuario');
  await page.getByRole('button', { name: 'Editar Beto' }).click();
  await dlg.waitFor();
  await dlg.getByLabel('Puede ingresar al sistema').uncheck();
  await dlg.getByRole('button', { name: 'Guardar usuario' }).click();
  await page.locator('dialog[open]', { hasText: 'Quitar el acceso' }).getByRole('button', { name: /Sí, quitar acceso/ }).click();
  await esperarAviso(page, 'Usuario «Beto» actualizado.');
  await esperarTexto(filaCon(page, '#usuarios', /^Beto/), 'Sin acceso');

  // La sesión abierta de Beto deja de servir en la siguiente página que abre.
  const beto = sesion.beto.page;
  await beto.goto(`${srv.url}/pages/ventas.html`);
  await esperar(() => beto.url().includes('inactivo=1'), { mensaje: 'Beto inactivo no volvió al login con ?inactivo=1' });
  await esperarTexto(beto.locator('#aviso-estado'), 'Tu usuario está desactivado. Habla con el administrador.');
  sinErrores(beto);

  await page.getByRole('button', { name: 'Editar Beto' }).click();
  await dlg.waitFor();
  await dlg.getByLabel('Puede ingresar al sistema').check();
  await dlg.getByRole('button', { name: 'Guardar usuario' }).click();
  await esperarAviso(page, 'Usuario «Beto» actualizado.');
  await esperarTexto(filaCon(page, '#usuarios', /^Beto/), 'Activo');
  await nav.cerrarContexto(sesion.beto.context);
  sesion.beto = await entrar(nav, srv, BETO);
  sinErrores(page, sesion.beto.page);
});

prueba('Sesión: el token se renueva con refresh_token y la página sigue funcionando', async () => {
  const { page } = sesion.beto;
  const r = await page.evaluate(async () => {
    const { supabase } = await import('/js/supabase.js');
    const antes = (await supabase.auth.getSession()).data.session;
    const { data, error } = await supabase.auth.refreshSession();
    const consulta = await supabase.from('maquinas').select('nombre');
    return { error: error?.message ?? null, rotado: data.session?.refresh_token !== antes.refresh_token, maquinas: consulta.data, errConsulta: consulta.error };
  });
  assert.deepEqual(r, { error: null, rotado: true, maquinas: [{ nombre: 'Láser 1' }], errConsulta: null });
  assert.ok(srv.registro.some((x) => x.ruta.includes('grant_type=refresh_token') && x.estado === 200), 'se pidió /auth/v1/token?grant_type=refresh_token');
  sinErrores(page);
});

prueba('Anular (admin): una sesión láser anulada deja de contar y una venta anulada devuelve el stock', async () => {
  const { page } = sesion.dueno;
  await ir(page, srv, 'laser.html');
  await page.getByRole('button', { name: 'Anular sesión 3236:53 → 3237:30' }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Sí, anular' }).click();
  await esperarAviso(page, 'Sesión anulada.');
  const anulada = filaCon(page, '#lista-sesiones', '3236:53 → 3237:30');
  await esperarTexto(anulada, 'Anulada');
  await esperarTexto(page.locator('#kpis .kpi', { hasText: 'Sesiones' }).locator('.kpi__valor'), /^1$/);
  assert.equal(await page.locator('#lista-sesiones .hueco').count(), 0, 'sin la sesión anulada ya no hay hueco');
  assert.equal(await page.getByRole('button', { name: 'Anular sesión 3236:53 → 3237:30' }).count(), 0);
  sinErrores(page);

  // La vendedora no tiene botones para anular.
  const ana = sesion.ana.page;
  await ir(ana, srv, 'laser.html');
  await esperarTexto(ana.locator('#lista-sesiones'), '3234:07 → 3236:43');
  assert.equal(await ana.locator('#lista-sesiones button').count(), 0);
  await ir(ana, srv, 'ventas.html');
  await esperarTexto(ana.locator('#ventas-hoy'), 'S/ 52.00');
  assert.equal(await ana.locator('#ventas-hoy button').count(), 0);
  sinErrores(ana);

  await ir(page, srv, 'ventas.html');
  await page.getByRole('button', { name: /^Anular venta de S\/\s52\.00/ }).click();
  await page.locator('dialog[open]').getByRole('button', { name: 'Sí, anular' }).click();
  await esperarAviso(page, 'Venta anulada.');
  await esperarTexto(page.locator('#ventas-hoy'), 'Anulada');
  await esperarTexto(page.locator('#total-hoy'), 'S/ 0.00');

  await ir(page, srv, 'stock.html');
  await page.getByLabel('Buscar').fill('panka 1.5');
  await esperarTexto(filaProducto(page, 'Panka 1.5').locator('td').nth(4), /^9$/);

  await ir(page, srv, 'caja.html');
  await esperarTexto(page.locator('#cuaderno'), 'Efectivo en caja');
  assert.deepEqual(await filasCuaderno(page), [
    'Láser | 156.00', 'Materiales | 0.00', 'Total | 156.00', '− Gastos en efectivo | 3.00', 'Efectivo en caja | S/ 153.00',
  ]);
  sinErrores(page);
});

/* =====================================================================================
 * Crear usuarios desde Ajustes (Edge Function crear-usuario)
 * ===================================================================================== */
prueba('Usuarios: la validación es la misma en la página y en la Edge Function (archivos idénticos)', async () => {
  const pagina = readFileSync(path.join(RAIZ, 'js', 'validar-usuario.js'), 'utf8');
  const funcion = readFileSync(path.join(RAIZ, 'supabase', 'functions', 'crear-usuario', 'validar.js'), 'utf8');
  assert.equal(pagina, funcion, 'js/validar-usuario.js y supabase/functions/crear-usuario/validar.js deben ser iguales');
});

prueba('Usuarios (admin): «+ Usuario» crea a Carla como vendedora, avisa si el correo ya existe, y Carla entra con su clave', async () => {
  const { page } = sesion.dueno;
  await ir(page, srv, 'ajustes.html');
  await esperarTexto(filaCon(page, '#usuarios', /^Beto/), 'Activo');
  const dlg = page.locator('#dlg-nuevo-usuario');
  await page.getByRole('button', { name: '+ Usuario' }).click();
  await dlg.waitFor();
  assert.equal(await dlg.locator('input[name="rol"][value="vendedor"]').isChecked(), true, 'vendedor viene marcado');

  await dlg.getByRole('button', { name: 'Crear usuario' }).click();
  await esperarTexto(page.locator('#error-nuevo-usuario'), 'Escribe el nombre de la persona.');
  await dlg.getByLabel('Nombre').fill('Carla');
  await dlg.getByLabel('Correo').fill('carla@');
  await dlg.getByRole('button', { name: 'Crear usuario' }).click();
  await esperarTexto(page.locator('#error-nuevo-usuario'), 'Escribe un correo válido');
  await dlg.getByLabel('Correo').fill(' Carla@Taller.pe ');
  await dlg.getByLabel('Contraseña', { exact: true }).fill('corta');
  await dlg.getByRole('button', { name: 'Crear usuario' }).click();
  await esperarTexto(page.locator('#error-nuevo-usuario'), 'al menos 6 caracteres');
  await dlg.getByLabel('Contraseña', { exact: true }).fill('carla1');
  await dlg.getByLabel('Mostrar contraseña').check();
  assert.equal(await dlg.getByLabel('Contraseña', { exact: true }).getAttribute('type'), 'text');
  await dlg.getByRole('button', { name: 'Crear usuario' }).click();
  await esperarAviso(page, 'Usuario «Carla» creado. Ya puede ingresar con carla@taller.pe.');
  const carla = filaCon(page, '#usuarios', 'Carla');
  await esperarTexto(carla, 'Vendedor');
  await esperarTexto(carla, 'carla@taller.pe');
  assert.deepEqual(await consultar(BASE, "select nombre, rol::text, activo from public.perfiles where email = 'carla@taller.pe'"),
    [{ nombre: 'Carla', rol: 'vendedor', activo: true }]);

  // El mismo correo otra vez: mensaje claro y el diálogo sigue abierto.
  permitirError(page, /status of 409/);
  await page.getByRole('button', { name: '+ Usuario' }).click();
  await dlg.waitFor();
  assert.equal(await dlg.getByLabel('Nombre').inputValue(), '', 'el formulario se limpia al abrir');
  await dlg.getByLabel('Nombre').fill('Otra Carla');
  await dlg.getByLabel('Correo').fill('carla@taller.pe');
  await dlg.getByLabel('Contraseña', { exact: true }).fill('otra-clave-123');
  await dlg.locator('label', { hasText: 'Admin' }).click();
  await dlg.getByRole('button', { name: 'Crear usuario' }).click();
  await esperarTexto(page.locator('#error-nuevo-usuario'), 'Ya existe un usuario con ese correo.');
  assert.equal(await dlg.isVisible(), true);
  await dlg.getByRole('button', { name: 'Cancelar' }).click();
  const [{ n }] = await consultar(BASE, "select count(*)::int as n from public.perfiles where email = 'carla@taller.pe'");
  assert.equal(n, 1);
  sinErrores(page);

  // Carla entra con la clave que le pusieron y es vendedora.
  const c = await entrar(nav, srv, { email: 'carla@taller.pe', clave: 'carla1' }, MOVIL);
  assert.deepEqual(await textos(c.page.locator('nav.nav a')), ['Láser', 'Ventas', 'Stock', 'Caja', 'Cuenta']);
  sinErrores(c.page);
  await nav.cerrarContexto(c.context);
});

prueba('Usuarios: una vendedora que llama directo a la función recibe 403 y no se crea nada', async () => {
  const { page } = sesion.ana;
  permitirError(page, /status of 403/);
  const r = await page.evaluate(async () => {
    const { supabase } = await import('/js/supabase.js');
    const { error } = await supabase.functions.invoke('crear-usuario', {
      body: { nombre: 'Intruso', email: 'intruso@taller.pe', password: 'intruso-123', rol: 'admin' },
    });
    return { estado: error?.context?.status ?? null, cuerpo: error?.context ? await error.context.json() : null };
  });
  assert.deepEqual(r, { estado: 403, cuerpo: { error: 'Solo un administrador activo puede crear usuarios.' } });
  assert.deepEqual(await consultar(BASE, "select id from auth.users where email = 'intruso@taller.pe'"), []);
  sinErrores(page);
});

/* =====================================================================================
 * Responsive y capturas
 * ===================================================================================== */
const PAGINAS = ['laser', 'ventas', 'stock', 'caja', 'ajustes'];

/**
 * Problemas de maquetación visibles. Siempre: contenido que no cabe en su celda/botón, montos «S/ 0.00» partidos
 * en dos líneas y campos de dos columnas desalineados. Con `viewport`: además, elementos que se salen de la pantalla.
 */
async function problemasDeDiseno(page, { viewport = false } = {}) {
  return page.evaluate((conViewport) => {
    const ancho = window.innerWidth;
    const problemas = [];
    const nombre = (el) => el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (el.classList.length ? `.${[...el.classList].join('.')}` : '');
    const corto = (el) => (el.innerText ?? el.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 40);
    const oculto = (el) => !el.getClientRects().length || el.closest('.sr-only, .skip, dialog:not([open]), [hidden]');

    if (conViewport) {
      const doc = document.documentElement;
      if (doc.scrollWidth > ancho + 1) problemas.push(`documentElement.scrollWidth=${doc.scrollWidth} > ${ancho}`);
      if (document.body.scrollWidth > ancho + 1) problemas.push(`body.scrollWidth=${document.body.scrollWidth} > ${ancho}`);
      const conScrollPropio = (el) => {
        for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
          if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(p).overflowX)) return true;
        }
        return false;
      };
      for (const el of document.body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || oculto(el) || el.closest('.avisos')) continue;
        if ((r.right > ancho + 1 || r.left < -1) && !conScrollPropio(el)) {
          problemas.push(`se sale de la pantalla: ${nombre(el)} (${Math.round(r.left)}→${Math.round(r.right)}) «${corto(el)}»`);
        }
      }
    }

    // Texto que no cabe en su caja (se monta sobre lo de al lado o se corta).
    for (const el of document.querySelectorAll('td, th, .kpi__valor, .lista__monto, .lista__titulo, .insignia, .btn, button, label, .linea__subtotal, .resta__monto')) {
      if (oculto(el)) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'inline' || cs.overflowX !== 'visible') continue;
      if (el.scrollWidth > el.clientWidth + 1) problemas.push(`no cabe: ${nombre(el)} (${el.scrollWidth} > ${el.clientWidth} px) «${corto(el)}»`);
    }

    // Montos partidos en dos líneas («S/ 193.0» y «0» debajo).
    const recorrido = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (recorrido.nextNode()) {
      const nodo = recorrido.currentNode;
      if (!nodo.parentElement || oculto(nodo.parentElement)) continue;
      for (const m of nodo.textContent.matchAll(/S\/\s?-?[\d,]+\.\d{2}/g)) {
        const rango = document.createRange();
        rango.setStart(nodo, m.index);
        rango.setEnd(nodo, m.index + m[0].length);
        const lineas = new Set([...rango.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)));
        if (lineas.size > 1) problemas.push(`monto partido en ${lineas.size} líneas: «${m[0]}» en ${nombre(nodo.parentElement)}`);
      }
    }

    // Campos en dos columnas: las cajas de texto de una misma fila deben tener la misma altura y quedar alineadas.
    for (const grupo of document.querySelectorAll('.campos--2')) {
      if (oculto(grupo)) continue;
      const filas = new Map();
      for (const campo of grupo.querySelectorAll(':scope > .campo')) {
        const entrada = campo.querySelector(':scope > input:not([type="hidden"]):not([hidden]), :scope > select, :scope > textarea');
        const etiqueta = campo.querySelector(':scope > label');
        if (!entrada || oculto(entrada)) continue;
        const top = Math.round(campo.getBoundingClientRect().top);
        if (!filas.has(top)) filas.set(top, []);
        filas.get(top).push({ e: entrada.getBoundingClientRect(), l: etiqueta?.getBoundingClientRect().height ?? 0, id: entrada.id });
      }
      for (const fila of filas.values()) {
        for (const otro of fila.slice(1)) {
          const a = fila[0];
          if (Math.abs(a.e.height - otro.e.height) > 1 || (Math.abs(a.l - otro.l) <= 1 && Math.abs(a.e.top - otro.e.top) > 1)) {
            problemas.push(`campos desalineados: #${a.id} (top ${Math.round(a.e.top)}, alto ${Math.round(a.e.height)}) y #${otro.id} (top ${Math.round(otro.e.top)}, alto ${Math.round(otro.e.height)})`);
          }
        }
      }
    }
    return [...new Set(problemas)].slice(0, 10);
  }, viewport);
}

/** Al bajar hasta el final, la altura de la página no debe cambiar (filas que «crecen» al aparecer). */
async function alturaInestable(page) {
  const antes = await page.evaluate(() => document.documentElement.scrollHeight);
  const despues = await page.evaluate(async () => {
    const cuadro = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let y = 0; y <= document.documentElement.scrollHeight; y += 300) { window.scrollTo(0, y); await cuadro(); }
    await cuadro();
    const alto = document.documentElement.scrollHeight;
    window.scrollTo(0, 0);
    return alto;
  });
  return Math.abs(despues - antes) > 2 ? `la altura de la página cambia al hacer scroll (${antes} → ${despues} px)` : null;
}

/** Captura de página completa. `content-visibility: auto` deja en blanco lo que está fuera de pantalla: se desactiva solo para la foto. */
async function capturar(page, nombre) {
  await page.addStyleTag({ content: '* { content-visibility: visible !important; }' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(CAPTURAS, `${nombre}.png`), fullPage: true });
}

for (const [quien, usuario] of [['admin', DUENO], ['vendedora', ANA]]) {
  prueba(`Responsive (${quien}): a 390×844 nada se desborda ni se monta y la barra inferior se ve; a 1280×800 tampoco hay textos montados; capturas`, async () => {
    const movil = await entrar(nav, srv, usuario, MOVIL);
    const escritorio = await entrar(nav, srv, usuario, ESCRITORIO);
    const fallos = [];
    for (const p of PAGINAS) {
      for (const [tipo, { page }] of [['movil', movil], ['escritorio', escritorio]]) {
        await ir(page, srv, `${p}.html`);
        const inestable = await alturaInestable(page);
        if (inestable) fallos.push(`${tipo} ${p}.html: ${inestable}`);
        await page.addStyleTag({ content: '* { content-visibility: visible !important; }' });
        for (const problema of await problemasDeDiseno(page, { viewport: tipo === 'movil' })) fallos.push(`${tipo} ${p}.html: ${problema}`);
        if (tipo === 'movil') {
          const barra = await page.locator('nav.nav').boundingBox();
          const visible = barra && barra.y >= 0 && Math.abs(barra.y + barra.height - 844) <= 2 && barra.x >= -1 && barra.x + barra.width <= 391;
          if (!visible) fallos.push(`movil ${p}.html: la barra de navegación inferior no está pegada abajo y visible (${JSON.stringify(barra)})`);
          for (const enlace of await page.locator('nav.nav a').all()) {
            const caja = await enlace.boundingBox();
            if (!caja || caja.x < -1 || caja.x + caja.width > 391 || caja.height < 44) fallos.push(`movil ${p}.html: enlace «${limpio(await enlace.textContent())}» fuera de la barra o menor a 44 px (${JSON.stringify(caja)})`);
          }
        }
        await capturar(page, `${tipo}-${quien}-${p}`);
      }
    }
    sinErrores(movil.page, escritorio.page);
    await nav.cerrarContexto(movil.context);
    await nav.cerrarContexto(escritorio.context);
    assert.deepEqual(fallos, []);
  });
}

prueba('Responsive: la página de ingreso no se desborda a 390×844; capturas en móvil y escritorio', async () => {
  const fallos = [];
  for (const [tipo, opciones] of [['movil', MOVIL], ['escritorio', ESCRITORIO]]) {
    const { context, page } = await nav.nuevaPagina(opciones);
    await page.goto(`${srv.url}/index.html`);
    await page.getByRole('button', { name: 'Ingresar' }).waitFor();
    fallos.push(...(await problemasDeDiseno(page, { viewport: tipo === 'movil' })).map((x) => `${tipo}: ${x}`));
    await capturar(page, `${tipo}-ingreso`);
    sinErrores(page);
    await nav.cerrarContexto(context);
  }
  assert.deepEqual(fallos, []);
});

/* =====================================================================================
 * Carga rápida: precargas y versión publicada (dist/)
 * ===================================================================================== */
prueba('Precargas: cada página precarga exactamente los módulos que usa (si falla: npm run precargas)', async () => {
  const { actualizar, PAGINAS: HTMLS } = await import('../../scripts/precargas.mjs');
  for (const p of HTMLS) assert.ok(actualizar(path.join(RAIZ, p), { escribir: false }), `${p} tiene las precargas desactualizadas`);
});

prueba('Publicación: dist/ con archivos versionados (?v=) y caché de un año funciona en todas las páginas', async () => {
  execFileSync(process.execPath, ['scripts/armar-dist.mjs'], { cwd: RAIZ, stdio: 'pipe' });
  const dist = path.join(RAIZ, 'dist');
  const srvDist = await iniciarServidor({ baseDatos: BASE, raiz: dist, cacheEstatico: 'cloudflare' });
  try {
    // Cada referencia con ?v= del HTML apunta a un archivo que existe.
    for (const html of ['index.html', ...PAGINAS.map((p) => `pages/${p}.html`)]) {
      const texto = readFileSync(path.join(dist, html), 'utf8');
      const refs = [...texto.matchAll(/(?:src|href)="([^"]+)\?v=[0-9a-f]{10}"/g)].map((m) => m[1]);
      assert.ok(refs.length >= 5, `${html}: pocas referencias versionadas`);
      for (const r of refs) assert.ok(existsSync(path.resolve(path.dirname(path.join(dist, html)), r)), `${html}: ${r} no existe`);
      assert.doesNotMatch(texto, /(?:src|href)="[^"]*(?:js|css|fuentes)\/[^"?]+"/, `${html}: hay archivos sin versión`);
    }
    const { context, page } = await entrar(nav, srvDist, DUENO, MOVIL);
    for (const destino of ['Ventas', 'Stock', 'Caja', 'Ajustes', 'Láser']) {
      await page.locator('nav.nav a', { hasText: destino }).click();
      await page.waitForURL(`**/pages/${destino === 'Láser' ? 'laser' : destino.toLowerCase()}.html**`);
      await esperarCarga(page);
      assert.equal(await texto(page, 'nav.nav a[aria-current="page"]'), destino);
      assert.equal(await texto(page, '#usuario-rol'), 'Admin');
    }
    sinErrores(page);
    await nav.cerrarContexto(context);
    const sinVersion = srvDist.registro.filter((r) => /^\/(js|css|fuentes)\//.test(r.ruta) && !/\?v=[0-9a-f]{10}$/.test(r.ruta));
    assert.deepEqual(sinVersion, [], 'todo JS, CSS y fuente se pide con ?v=');
  } finally {
    await srvDist.cerrar();
    rmSync(dist, { recursive: true, force: true });
  }
});

/* =====================================================================================
 * Seguridad de las pruebas
 * ===================================================================================== */
prueba('Ninguna petición intentó salir hacia el Supabase real', () => {
  assert.deepEqual(nav.prohibidas, []);
  const errores5xx = srv.registro.filter((r) => r.estado >= 500);
  assert.deepEqual(errores5xx, [], 'el servidor de pruebas no respondió con errores 5xx');
});
