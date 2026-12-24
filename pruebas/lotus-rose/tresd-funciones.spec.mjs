/* Cuándo se carga el 3D, cuándo se queda la base y cómo se cuida el equipo (a 360 px). */
import { test, expect } from '/opt/node-tools/node_modules/playwright/test.mjs';
import { usar } from './datos/variantes.mjs';
import { vigilar } from './comun.mjs';

const lienzo = (page) => page.locator('canvas.lienzo3d');
const dato = async (page, nombre) => Number(await lienzo(page).getAttribute(`data-${nombre}`));

function peticiones3d(page) {
  const lista = [];
  page.on('request', (r) => { if (/\/vendor\/|\/js\/3d\/motor\.js/.test(r.url())) lista.push(r.url()); });
  return lista;
}

async function abrir(page, ruta = '/?calidad=alta') {
  await page.goto(ruta);
  await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
}

async function con3d(page, ruta) {
  await abrir(page, ruta);
  await expect(page.locator('html')).toHaveClass(/con-3d/, { timeout: 30000 });
}

/*
  Cuenta desde fuera, sin fiarse de los datos del motor: llamadas de dibujo, y fotogramas que acaban
  con el lienzo recién borrado (cambiar su ancho lo vacía) y la base ya escondida.
*/
const espiarDibujo = (page) => page.addInitScript(() => {
  window.__dibujos = 0;
  window.__cambios = 0;
  window.__vacios = 0;
  let borrado = false;
  const ancho = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width');
  Object.defineProperty(HTMLCanvasElement.prototype, 'width', {
    configurable: true,
    get: ancho.get,
    set(valor) {
      ancho.set.call(this, valor);
      if (!this.classList.contains('lienzo3d')) return;
      borrado = true;
      window.__cambios += 1;
    },
  });
  ['drawElements', 'drawElementsInstanced', 'drawArrays'].forEach((nombre) => {
    const original = WebGL2RenderingContext.prototype[nombre];
    WebGL2RenderingContext.prototype[nombre] = function (...datos) {
      borrado = false;
      window.__dibujos += 1;
      return original.apply(this, datos);
    };
  });
  const pedir = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => pedir((ahora) => {
    fn(ahora);
    setTimeout(() => {
      if (borrado && document.documentElement.classList.contains('con-3d')) window.__vacios += 1;
      borrado = false;
    }, 0);
  });
});

/* La base es la versión final: sin lienzo y con sus dibujos a la vista. */
async function soloBase(page) {
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/con-3d/);
  for (const pieza of ['.lago__loto', '.lago__sauce', '.lago__agua', '.lago__orilla']) {
    await expect(page.locator(pieza)).toHaveCSS('opacity', '1');
  }
  await expect(page.locator('h1')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await usar(page, (d) => d);
});

test('three se pide solo después de cargar la página y todo es del propio dominio', async ({ page }) => {
  const hosts = new Set();
  page.on('request', (r) => hosts.add(new URL(r.url()).host));
  await con3d(page, '/');
  const { carga, recursos } = await page.evaluate(() => ({
    carga: performance.getEntriesByType('navigation')[0].loadEventStart,
    recursos: performance.getEntriesByType('resource').filter((e) => e.name.includes('/vendor/')).map((e) => [e.name, e.startTime]),
  }));
  expect(recursos.length).toBe(2);
  recursos.forEach(([, inicio]) => expect(inicio).toBeGreaterThan(carga));
  expect(Array.from(hosts)).toEqual(['127.0.0.1:4173']);
});

test('con ?calidad=base no hay lienzo ni se descarga three', async ({ page }) => {
  const pedidas = peticiones3d(page);
  const problemas = vigilar(page);
  await page.goto('/?calidad=base', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await soloBase(page);
  expect(pedidas).toEqual([]);
  expect(problemas).toEqual([]);
});

test('sin WebGL2 queda la base y no se descarga three', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
      return /webgl/.test(tipo) ? null : original.call(this, tipo, ...resto);
    };
  });
  const pedidas = peticiones3d(page);
  const problemas = vigilar(page);
  await page.goto('/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await soloBase(page);
  expect(pedidas).toEqual([]);
  expect(problemas).toEqual([]);
});

test.describe('movimiento reducido', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('queda la base y no se descarga three', async ({ page }) => {
    const pedidas = peticiones3d(page);
    await page.goto('/?calidad=alta', { waitUntil: 'networkidle' });
    await page.waitForTimeout(2500);
    await soloBase(page);
    expect(pedidas).toEqual([]);
  });
});

test('si three no llega, la base queda sin errores de página', async ({ page }) => {
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.route('**/vendor/three/**', (r) => r.abort());
  await page.goto('/?calidad=alta', { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await soloBase(page);
  expect(errores).toEqual([]);
});

test('si se pierde el contexto gráfico, vuelve la base', async ({ page }) => {
  await con3d(page);
  await lienzo(page).evaluate((c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await soloBase(page);
});

test('si "movimiento reducido" llega mientras carga, el 3D vuelve al quitarlo', async ({ page }) => {
  let soltar;
  const espera = new Promise((listo) => { soltar = listo; });
  await page.route('**/vendor/three/0.188.0/three.mjs', async (r) => { await espera; await r.continue(); });
  await page.addInitScript(() => {
    window.__desmontados = 0;
    new MutationObserver((cambios) => cambios.forEach((c) => c.removedNodes.forEach((n) => {
      if (n.classList && n.classList.contains('lienzo3d')) window.__desmontados += 1;
    }))).observe(document, { subtree: true, childList: true });
  });
  const pedido = page.waitForRequest('**/vendor/three/0.188.0/three.mjs');
  await abrir(page);
  await pedido;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('html')).toHaveClass(/quieto/);
  soltar();
  await expect.poll(() => page.evaluate(() => window.__desmontados), { timeout: 30000 }).toBe(1);
  await soloBase(page);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(page.locator('html')).toHaveClass(/con-3d/, { timeout: 30000 });
  await expect(page.locator('canvas')).toHaveCount(1);
});

test('lo que se desmonta deja de escuchar los cambios de movimiento', async ({ page }) => {
  await abrir(page, '/?calidad=base');
  const avisos = await page.evaluate(async () => {
    const { alCambiarMovimiento, ponerPausa } = await import('/js/estado.js');
    let veces = 0;
    const dejar = alCambiarMovimiento(() => { veces += 1; });
    ponerPausa(true);
    dejar();
    ponerPausa(false);
    return veces;
  });
  expect(avisos).toBe(1);
});

test('el bucle se detiene sin escenas a la vista y con la pestaña oculta; 10 vueltas sin fugas', async ({ page }) => {
  test.setTimeout(180000);
  await con3d(page);
  await expect(lienzo(page)).toHaveAttribute('data-momento', 'fin', { timeout: 60000 });
  const mapas = () => page.evaluate(() => Array.from(document.querySelectorAll('.con-clima'), (n) => n.id).join());
  const recuento = async () => `${await dato(page, 'geometrias')}/${await dato(page, 'texturas')}`;
  /* Entre el directo y las redes hay un vado sin ningún paisaje en pantalla. */
  const alVado = () => page.evaluate(() => window.scrollTo(0, document.querySelector('#redes').offsetTop - window.innerHeight - 10));
  const arriba = () => page.evaluate(() => window.scrollTo(0, 0));
  const vuelta = async () => {
    await alVado();
    await expect.poll(mapas, { timeout: 30000 }).toBe('directo,redes');
    await expect(lienzo(page)).toHaveAttribute('data-bucle', 'no');
    await arriba();
    await expect.poll(mapas, { timeout: 30000 }).toBe('inicio');
    await expect(lienzo(page)).toHaveAttribute('data-bucle', 'si');
    await expect(lienzo(page)).toHaveAttribute('data-clima', 'lago');
    /* Los datos del lienzo se apuntan cada diez fotogramas. */
    const cuadros = await dato(page, 'cuadros');
    await expect.poll(() => dato(page, 'cuadros'), { timeout: 30000 }).toBeGreaterThan(cuadros + 10);
  };

  await vuelta();
  const antes = await recuento();
  for (let i = 1; i < 10; i += 1) await vuelta();
  expect(await recuento()).toBe(antes);
  await expect(page.locator('canvas.lienzo3d')).toHaveCount(1);
  expect(await page.locator('canvas.foto3d').count()).toBeLessThanOrEqual(1);

  const ocultar = (si) => page.evaluate((valor) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => valor });
    document.dispatchEvent(new Event('visibilitychange'));
  }, si);
  await ocultar(true);
  await expect(lienzo(page)).toHaveAttribute('data-bucle', 'no');
  await ocultar(false);
  await expect(lienzo(page)).toHaveAttribute('data-bucle', 'si');
});

test('cambiar el tamaño vuelve a encajar la escena sin acumular memoria', async ({ page }) => {
  const problemas = vigilar(page);
  await espiarDibujo(page);
  await con3d(page);
  await expect(lienzo(page)).toHaveAttribute('data-momento', 'fin', { timeout: 60000 });
  const antes = [await dato(page, 'geometrias'), await dato(page, 'texturas')];
  for (const [width, height] of [[740, 360], [412, 915], [360, 740]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => lienzo(page).evaluate((c) => [c.width, c.clientWidth === c.parentElement.clientWidth]))
      .toEqual([width, true]);
  }
  const cuadros = await dato(page, 'cuadros');
  await expect.poll(() => dato(page, 'cuadros'), { timeout: 30000 }).toBeGreaterThan(cuadros + 10);
  expect(await page.evaluate(() => window.__cambios)).toBeGreaterThanOrEqual(4);
  expect(await page.evaluate(() => window.__vacios), 'fotogramas en blanco al cambiar de tamaño').toBe(0);
  /* Puede haber menos: las piezas apagadas no vuelven a subirse a la tarjeta gráfica. */
  expect(await dato(page, 'geometrias')).toBeLessThanOrEqual(antes[0]);
  expect(await dato(page, 'texturas')).toBe(antes[1]);
  expect(problemas).toEqual([]);
});

test('tocar el agua hace una onda', async ({ page }) => {
  await con3d(page);
  await expect(lienzo(page)).toHaveAttribute('data-momento', 'fin', { timeout: 60000 });
  const antes = await dato(page, 'ondas');
  for (let i = 0; i < 6; i += 1) await page.mouse.click(300, 330 + i * 4);
  await expect.poll(() => dato(page, 'ondas')).toBeGreaterThanOrEqual(antes + 6);
});

test('"Pausar movimiento" deja la escena quieta y se puede reanudar', async ({ page }) => {
  await espiarDibujo(page);
  await con3d(page);
  const pausa = page.getByRole('button', { name: 'Pausar movimiento' });
  await page.getByRole('button', { name: 'Menú' }).click();
  await pausa.click();
  await expect(lienzo(page)).toHaveAttribute('data-bucle', 'no');
  await expect(lienzo(page)).toHaveAttribute('data-momento', 'fin');
  await page.waitForTimeout(300);
  const dibujos = await page.evaluate(() => window.__dibujos);
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => window.__dibujos)).toBe(dibujos);
  await pausa.click();
  await expect(lienzo(page)).toHaveAttribute('data-bucle', 'si');

  /* Si la visita empieza en pausa, ni se descarga; al reanudar, llega. */
  await pausa.click();
  const pedidas = peticiones3d(page);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  await soloBase(page);
  expect(pedidas).toEqual([]);
  await page.getByRole('button', { name: 'Menú' }).click();
  await pausa.click();
  await expect(page.locator('html')).toHaveClass(/con-3d/, { timeout: 30000 });
});

test('en pausa, volver al lago de un salto repinta la escena con su hora', async ({ page }) => {
  await con3d(page);
  await page.evaluate(async () => { (await import('/js/estado.js')).ponerPausa(true); });
  const irA = async (y, hora) => {
    await page.evaluate((destino) => window.scrollTo(0, destino), y);
    await expect(page.locator('.cielo')).toHaveAttribute('data-t', hora);
    await page.waitForTimeout(400);
  };
  /* Con B ya mandando en el color, el lago sigue asomando y se pinta con esa hora. */
  const deB = await page.evaluate(() => Math.round(document.querySelectorAll('.lugar')[1].getBoundingClientRect().top - window.innerHeight / 2 + 5));
  await irA(deB, '0.280');
  await irA(await page.evaluate(() => document.body.scrollHeight), '1.000');
  const cuadros = await dato(page, 'cuadros');
  await irA(0, '0.100');
  expect(await dato(page, 'cuadros')).toBeGreaterThan(cuadros);
});

test('montar y desmontar cinco veces no deja lienzos, observadores ni oyentes', async ({ page }) => {
  await page.addInitScript(() => {
    window.__vivos = {};
    const sumar = (clave, n) => { window.__vivos[clave] = (window.__vivos[clave] || 0) + n; };
    ['ResizeObserver', 'IntersectionObserver'].forEach((nombre) => {
      window[nombre] = class extends window[nombre] {
        constructor(...datos) { super(...datos); sumar(nombre, 1); }
        disconnect() { sumar(nombre, -1); super.disconnect(); }
      };
    });
    /* Solo los que duran: los de un único uso se quitan solos. */
    [['addEventListener', 1], ['removeEventListener', -1]].forEach(([metodo, n]) => {
      const original = EventTarget.prototype[metodo];
      EventTarget.prototype[metodo] = function (tipo, oyente, opciones) {
        const quien = this || window;
        if (!(opciones && opciones.once) && (quien === window || quien === document || quien.id === 'inicio')) sumar(`${quien.id || quien.constructor.name}:${tipo}`, n);
        return original.call(quien, tipo, oyente, opciones);
      };
    });
  });
  await con3d(page);
  const vivos = () => page.evaluate(() => ({ ...window.__vivos }));
  const montado = await vivos();
  expect(montado['inicio:pointerdown']).toBe(1);
  let desmontado = null;
  for (let i = 0; i < 5; i += 1) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await soloBase(page);
    const ahora = await vivos();
    expect(ahora['inicio:pointerdown']).toBe(0);
    expect(ahora.IntersectionObserver).toBe(montado.IntersectionObserver - 1);
    expect(ahora.ResizeObserver).toBe(montado.ResizeObserver - 1);
    if (desmontado) expect(ahora).toEqual(desmontado);
    desmontado = ahora;
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(page.locator('html')).toHaveClass(/con-3d/, { timeout: 30000 });
    await expect(page.locator('canvas')).toHaveCount(1);
    expect(await vivos()).toEqual(montado);
  }
});

test('si un shader falla cuando la escena ya está a la vista, vuelve la base', async ({ page }) => {
  await page.addInitScript(() => {
    const original = WebGL2RenderingContext.prototype.shaderSource;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, texto) {
      /* El destello de la hebra no sale en el primer fotograma. */
      return original.call(this, shader, /uniform vec3 uTono/.test(texto) ? `${texto}\nroto` : texto);
    };
  });
  await con3d(page);
  await expect(lienzo(page)).toHaveCount(0, { timeout: 30000 });
  await soloBase(page);
});

test('?calidad=baja fija el nivel bajo', async ({ page }) => {
  await con3d(page, '/?calidad=baja');
  await expect(lienzo(page)).toHaveAttribute('data-nivel', 'baja');
  expect(await lienzo(page).evaluate((c) => c.width)).toBe(Math.floor(360 * 0.8));
});

test('el vigilante baja un nivel por cada ventana lenta y nunca vuelve a subir', async ({ page }) => {
  await abrir(page, '/?calidad=base');
  const resultado = await page.evaluate(async () => {
    const { crearMonitor, NIVELES, calidadForzada } = await import('/js/3d/calidad.js');
    let bajadas = 0;
    const monitor = crearMonitor({ alBajar: () => { bajadas += 1; } });
    const correr = (ms, segundos) => { for (let t = 0; t < segundos * 1000; t += ms) monitor.cuadro(ms); return bajadas; };
    return {
      fluido: correr(16, 10),
      lento: correr(40, 3),
      muyLento: correr(40, 7),
      otraVezFluido: correr(16, 10),
      niveles: NIVELES.map((n) => [n.densidad, n.particulas, n.reflejo]),
      forzadas: ['?calidad=alta', '?x=1&calidad=base', '?calidad=otra', ''].map(calidadForzada),
    };
  });
  expect(resultado.fluido).toBe(0);
  expect(resultado.lento).toBe(1);
  expect(resultado.muyLento).toBeGreaterThanOrEqual(3);
  expect(resultado.otraVezFluido).toBe(resultado.muyLento);
  /* Primero la densidad, luego los pétalos y al final el reflejo. */
  expect(resultado.niveles).toEqual([[1.5, 1, true], [1, 1, true], [1, 0.5, true], [0.8, 0.35, false]]);
  expect(resultado.forzadas).toEqual(['alta', 'base', null, null]);
});

test('solo se vuelve a la base en calidad baja y por debajo de 24 fps', async ({ page }) => {
  await abrir(page, '/?calidad=base');
  const resultado = await page.evaluate(async () => {
    const { trasVentanaLenta, FPS_MINIMO_BASE, NIVELES } = await import('/js/3d/calidad.js');
    const baja = NIVELES.length - 1;
    return {
      minimo: FPS_MINIMO_BASE,
      escalones: [0, 1, 2].map((nivel) => trasVentanaLenta(nivel, 10)),
      enBaja: [39, 30, 24, 23.9, 10].map((fps) => trasVentanaLenta(baja, fps)),
    };
  });
  expect(resultado.minimo).toBe(24);
  /* Por lento que vaya, antes de rendirse pasa por todos los niveles, de uno en uno. */
  expect(resultado.escalones).toEqual([1, 2, 3]);
  expect(resultado.enBaja).toEqual([3, 3, 3, null, null]);
});

test('a 30 fps (ahorro de batería) baja la calidad pero conserva el 3D', async ({ page }) => {
  test.setTimeout(240000);
  /* Reloj fingido: cada bucle recibe marcas separadas 33 ms, tarde lo que tarde el dibujo real. */
  await page.addInitScript(() => {
    const real = window.requestAnimationFrame.bind(window);
    const relojes = new WeakMap();
    window.requestAnimationFrame = (fn) => real(() => {
      const marca = (relojes.get(fn) || 1000) + 33;
      relojes.set(fn, marca);
      fn(marca);
    });
  });
  await con3d(page, '/');
  await expect(lienzo(page)).toHaveAttribute('data-nivel', 'baja', { timeout: 120000 });
  /* Cuatro ventanas de dos segundos más a 30 fps: sigue ahí. */
  const cuadros = await dato(page, 'cuadros');
  await expect.poll(() => dato(page, 'cuadros'), { timeout: 120000 }).toBeGreaterThan(cuadros + 260);
  await expect(lienzo(page)).toHaveAttribute('data-nivel', 'baja');
  await expect(page.locator('html')).toHaveClass(/con-3d/);
});

test('con fotogramas lentos de verdad, baja en orden hasta quedarse en la base', async ({ page }) => {
  await page.addInitScript(() => {
    window.requestAnimationFrame = (fn) => window.setTimeout(() => fn(performance.now()), 90);
    window.__niveles = [];
    new MutationObserver(() => {
      const nivel = document.querySelector('canvas.lienzo3d')?.dataset.nivel;
      if (nivel && window.__niveles[window.__niveles.length - 1] !== nivel) window.__niveles.push(nivel);
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-nivel'] });
  });
  await con3d(page, '/');
  await expect(lienzo(page)).toHaveCount(0, { timeout: 60000 });
  await soloBase(page);
  expect(await page.evaluate(() => window.__niveles)).toEqual(['alta', 'sin-densidad', 'media', 'baja']);
});

/* ── Los cinco climas con un solo lienzo ── */

/* Baja y sube la página a pasos cortos; en cada uno, cada escena a la vista tiene algo que enseñar. */
const huecos = (page) => page.evaluate(() => Array.from(document.querySelectorAll('.lugar.con-clima'))
  .filter((s) => {
    const ancla = s.querySelector(s.id === 'inicio' ? '.lago' : '.escena');
    const r = ancla.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight && !ancla.querySelector('canvas.lienzo3d, canvas.foto3d');
  }).map((s) => s.id));

test('recorrer la página entera dos veces: un solo contexto, sin huecos y con 3D de principio a fin', async ({ page }) => {
  test.setTimeout(400000);
  await page.addInitScript(() => {
    const contextos = new Set();
    window.__contextos = () => contextos.size;
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (tipo, ...resto) {
      if (tipo === 'webgl2') contextos.add(this);
      return original.call(this, tipo, ...resto);
    };
  });
  const problemas = vigilar(page);
  await con3d(page);
  const paso = 370;
  const fin = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  const vistos = new Set();
  const recorrido = [];
  for (let y = 0; y < fin; y += paso) recorrido.push(y);
  recorrido.push(fin);

  for (const y of [...recorrido, ...recorrido.slice().reverse(), ...recorrido]) {
    await page.evaluate((destino) => new Promise((listo) => {
      window.scrollTo(0, destino);
      requestAnimationFrame(() => requestAnimationFrame(listo));
    }), y);
    await page.waitForTimeout(150);
    expect(await huecos(page), `huecos en ${y}`).toEqual([]);
    expect(await page.locator('canvas.lienzo3d').count()).toBeLessThanOrEqual(1);
    const clima = await page.evaluate(() => document.querySelector('canvas.lienzo3d')?.dataset.clima);
    if (clima) vistos.add(clima);
  }
  expect(Array.from(vistos).sort()).toEqual(['arbol', 'cerezos', 'colinas', 'glicinas', 'lago']);
  /* El de la sonda de WebGL2 y el del lienzo: ninguno más por muchas vueltas que se den. */
  expect(await page.evaluate(() => window.__contextos())).toBe(2);
  expect(problemas).toEqual([]);
});

test('el clima que queda lejos se desmonta y enseña su base; el 3D sigue en el que se ve', async ({ page }) => {
  await con3d(page);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(lienzo(page)).toHaveAttribute('data-clima', 'arbol', { timeout: 60000 });
  await expect(page.locator('#redes')).toHaveClass(/con-clima/, { timeout: 30000 });
  await expect(page.locator('#inicio')).not.toHaveClass(/con-clima/);
  await expect(page.locator('html')).toHaveClass(/con-3d/);
  await expect(page.locator('#inicio canvas')).toHaveCount(0);
  for (const pieza of ['.lago__loto', '.lago__sauce', '.lago__orilla']) await expect(page.locator(pieza)).toHaveCSS('opacity', '1');

  /* Con "movimiento reducido" a media página se desmonta todo. */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.locator('.con-clima')).toHaveCount(0);
  await expect(page.locator('html')).not.toHaveClass(/con-3d/);
  await expect(page.locator('.noche__arbol')).toHaveCSS('opacity', '1');
});

test('si el módulo de un clima no llega, ese enseña su base y los demás siguen', async ({ page }) => {
  const errores = [];
  page.on('pageerror', (e) => errores.push(String(e)));
  await page.route('**/js/3d/clima-b.js', (r) => r.abort());
  await con3d(page);
  await page.evaluate(() => window.scrollTo(0, document.querySelector('#donadores').offsetTop));
  await page.waitForTimeout(1500);
  await expect(page.locator('#donadores')).not.toHaveClass(/con-clima/);
  await expect(page.locator('.bosque__fondo')).toHaveCSS('opacity', '1');
  await page.evaluate(() => window.scrollTo(0, document.querySelector('#videos').offsetTop));
  await expect(lienzo(page)).toHaveAttribute('data-clima', 'glicinas', { timeout: 60000 });
  await expect(page.locator('#videos')).toHaveClass(/con-clima/, { timeout: 30000 });
  expect(errores).toEqual([]);
});

test('un salto por el menú no construye los climas por los que se pasa de largo', async ({ page }) => {
  let soltar;
  const espera = new Promise((listo) => { soltar = listo; });
  await page.route('**/js/3d/clima-b.js', async (r) => { await espera; await r.continue(); });
  await con3d(page);
  await page.evaluate(() => {
    window.__puestos = 0;
    new MutationObserver((cambios) => cambios.forEach((c) => { window.__puestos += Array.from(c.addedNodes).filter((n) => n.tagName === 'CANVAS').length; }))
      .observe(document.getElementById('donadores'), { subtree: true, childList: true });
  });
  const pedido = page.waitForRequest('**/js/3d/clima-b.js');
  await page.evaluate(() => window.scrollTo(0, document.querySelector('#donadores').offsetTop));
  await pedido;
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(lienzo(page)).toHaveAttribute('data-clima', 'arbol', { timeout: 60000 });
  soltar();
  await page.waitForTimeout(2000);
  expect(await page.evaluate(() => window.__puestos)).toBe(0);
  /* Al volver, sale como siempre. */
  await page.evaluate(() => window.scrollTo(0, document.querySelector('#donadores').offsetTop));
  await expect(lienzo(page)).toHaveAttribute('data-clima', 'cerezos', { timeout: 60000 });
});

test('si un clima falla con el lago aún a la vista, el lago se sigue moviendo', async ({ page }) => {
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  let soltar;
  const espera = new Promise((listo) => { soltar = listo; });
  await page.route('**/js/3d/clima-b.js', (r) => espera.then(() => r.fulfill({
    contentType: 'text/javascript; charset=utf-8',
    body: `export const MONTAJE = { seccion: '#donadores', ancla: '.escena', imagenes: {} };
      export const crearCerezos = () => {
        window.__intentos = (window.__intentos || 0) + 1;
        return { medir() { throw new Error('roto a propósito'); }, destruir() {} };
      };`,
  })));
  await con3d(page);
  /* Las dos escenas a la vista, y más la segunda: es la que se lleva el lienzo y falla. */
  await page.evaluate(() => {
    window.scrollBy(0, document.querySelector('#inicio .lago').getBoundingClientRect().bottom - 60);
  });
  await page.waitForTimeout(300);
  soltar(); // llega tarde, con su escena ya delante
  await expect.poll(() => page.evaluate(() => window.__intentos), { timeout: 30000 }).toBe(1);
  await expect(page.locator('#donadores')).not.toHaveClass(/con-clima/);
  await expect(lienzo(page)).toHaveAttribute('data-clima', 'lago', { timeout: 30000 });
  const cuadros = await dato(page, 'cuadros');
  await expect.poll(() => dato(page, 'cuadros'), { timeout: 15000 }).toBeGreaterThan(cuadros + 5);
  expect(errores).toEqual([]);
});
