/* Ayudas compartidas: vigilar la consola, recorrer la página y medir contraste sobre la captura. */
import { expect } from '/opt/node-tools/node_modules/playwright/test.mjs';

export function vigilar(page) {
  const problemas = [];
  page.on('console', (m) => {
    /* Aviso del controlador gráfico por software cuando Playwright lee el lienzo para capturarlo. */
    if (/GL Driver Message .*GPU stall due to ReadPixels/.test(m.text())) return;
    if (m.type() === 'error' || m.type() === 'warning') problemas.push(m.text());
  });
  page.on('pageerror', (e) => problemas.push(String(e)));
  page.on('requestfailed', (r) => problemas.push(`falló ${r.url()}`));
  page.on('response', (r) => { if (r.status() >= 400) problemas.push(`${r.status()} ${r.url()}`); });
  return problemas;
}

/* La capa base se prueba sin 3D; el 3D tiene sus propias pruebas (tresd*.spec.mjs). */
export async function abrir(page, ruta = '/') {
  await page.goto(`${ruta}${ruta.includes('?') ? '&' : '?'}calidad=base`);
  await page.evaluate(async () => {
    document.documentElement.style.scrollBehavior = 'auto';
    await document.fonts.ready;
  });
}

export async function recorrer(page, pasos, enCadaPaso) {
  const total = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  for (let i = 0; i <= pasos; i += 1) {
    await page.evaluate((y) => new Promise((listo) => {
      window.scrollTo(0, y);
      requestAnimationFrame(() => requestAnimationFrame(listo));
    }), Math.round((total * i) / pasos));
    if (enCadaPaso) await enCadaPaso(i);
  }
}

/*
  Desplaza de forma continua a `velocidad` pantallas por segundo, hasta llamar a parar().
  Con `vaiven` (parte de la pantalla) va y viene, para que el lago siga a la vista.
*/
export const correr = (page, velocidad, { vaiven = 0 } = {}) => page.evaluate(([v, limite]) => {
  window.cancelAnimationFrame(window.__correr);
  let y = window.pageYOffset;
  let sentido = 1;
  let antes = null;
  const paso = (ahora) => {
    if (antes !== null) {
      y += sentido * v * window.innerHeight * Math.min(0.05, (ahora - antes) / 1000);
      if (limite && y >= limite * window.innerHeight) sentido = -1;
      if (limite && y <= 0) sentido = 1;
      window.scrollTo(0, y);
    }
    antes = ahora;
    window.__correr = window.requestAnimationFrame(paso);
  };
  window.__correr = window.requestAnimationFrame(paso);
}, [velocidad, vaiven]);
export const parar = (page) => page.evaluate(() => window.cancelAnimationFrame(window.__correr));

export const anchoSobrante = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/*
  Contraste de un color de texto con los píxeles de una captura (PNG en base64), usando `lienzo`
  (una página en blanco) para leerlos. Vale el percentil 2: los píxeles sueltos no cuentan.
*/
export function contrasteCon(lienzo, imagen, color) {
  return lienzo.evaluate(async ([b64, textoColor]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const datos = g.getImageData(0, 0, c.width, c.height).data;
    const lum = (r, gg, b) => [r, gg, b].map((v) => v / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      .reduce((s, v, k) => s + v * [0.2126, 0.7152, 0.0722][k], 0);
    const texto = lum(...textoColor.match(/[\d.]+/g).slice(0, 3).map(Number));
    const ratios = [];
    for (let p = 0; p < datos.length; p += 4) {
      const fondo = lum(datos[p], datos[p + 1], datos[p + 2]);
      ratios.push((Math.max(texto, fondo) + 0.05) / (Math.min(texto, fondo) + 0.05));
    }
    ratios.sort((a, b) => a - b);
    return ratios[Math.floor(ratios.length * 0.02)];
  }, [imagen, color]);
}

/*
  Contraste real: se esconde cada texto, se captura lo que hay detrás y se compara con su color.
  Se mide con el texto en tres alturas de la pantalla, es decir, en tres horas distintas del cielo.
  Vale el percentil 2 (los píxeles sueltos de un borde no cuentan).
*/
export async function medirContraste(page, context, alturas = [0.3, 0.55, 0.8], raiz = 'body') {
  const lienzo = await context.newPage();
  const total = await page.evaluate((dentro) => {
    document.documentElement.classList.add('oculta'); // animaciones en pausa
    const lista = [];
    document.querySelectorAll(`${dentro} *`).forEach((nodo) => {
      const propio = Array.from(nodo.childNodes).some((h) => h.nodeType === 3 && h.textContent.trim());
      if (!propio || nodo.closest('[aria-hidden="true"], script, noscript, .saltar, .barra, [hidden]')) return;
      if (getComputedStyle(nodo).visibility === 'hidden' || !nodo.getClientRects().length) return;
      lista.push(nodo);
    });
    window.__textos = lista;
    return lista.length;
  }, raiz);
  const fallos = [];
  let minimo = 99;
  let medidos = 0;
  for (let i = 0; i < total; i += 1) {
    for (const altura of alturas) {
      const caja = await page.evaluate(([k, a]) => new Promise((listo) => {
        const nodo = window.__textos[k];
        nodo.scrollIntoView({ block: 'center', inline: 'center' });
        const r = nodo.getBoundingClientRect();
        window.scrollBy(0, r.top + r.height / 2 - window.innerHeight * a);
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const rango = document.createRange();
          const rects = [];
          nodo.childNodes.forEach((h) => {
            if (h.nodeType !== 3 || !h.textContent.trim()) return;
            rango.selectNodeContents(h);
            rects.push(...Array.from(rango.getClientRects()));
          });
          const barra = Array.from(document.querySelectorAll('.barra > a, .barra > button')).map((b) => b.getBoundingClientRect());
          const utiles = rects.map((x) => ({
            x: Math.max(0, x.left), y: Math.max(0, x.top),
            width: Math.min(window.innerWidth, x.right) - Math.max(0, x.left),
            height: Math.min(window.innerHeight, x.bottom) - Math.max(0, x.top),
          })).filter((x) => x.width > 4 && x.height > 8 &&
            !barra.some((b) => b.width && x.x < b.right && x.x + x.width > b.left && x.y < b.bottom && x.y + x.height > b.top));
          const color = getComputedStyle(nodo).color;
          nodo.dataset.colorPrevio = nodo.style.color;
          nodo.style.setProperty('color', 'transparent', 'important');
          nodo.style.setProperty('text-shadow', 'none', 'important');
          nodo.style.setProperty('transition', 'none', 'important');
          listo({ rects: utiles, color, texto: nodo.textContent.trim().slice(0, 40) });
        }));
      }), [i, altura]);
      for (const rect of caja.rects) {
        const imagen = (await page.screenshot({ clip: rect })).toString('base64');
        const ratio = await contrasteCon(lienzo, imagen, caja.color);
        medidos += 1;
        minimo = Math.min(minimo, ratio);
        if (ratio < 4.5) fallos.push(`${ratio.toFixed(2)} · "${caja.texto}" (altura ${altura})`);
      }
      await page.evaluate((k) => {
        const nodo = window.__textos[k];
        nodo.style.color = nodo.dataset.colorPrevio;
        nodo.style.textShadow = '';
        nodo.style.transition = '';
      }, i);
    }
  }
  await lienzo.close();
  expect(medidos).toBeGreaterThan(0);
  return { fallos, minimo, medidos };
}
