/*
  Lo que corre dentro de la página del estudio: montar una escena, pintar unas mallas sueltas,
  partir una copa en matas y dibujar la vereda. Lo usa hornear-viva.mjs.
*/
export async function prepararPagina() {
  document.documentElement.style.scrollBehavior = 'auto';
  await document.fonts.ready;
  const { THREE } = await import('/js/3d/comun.js');
  const { NIVELES } = await import('/js/3d/calidad.js');

  window.montarEscena = async ({ modulo, fabrica, t, escala, sinTexto }) => {
    const mod = await import(`/js/3d/${modulo}.js`);
    const seccion = document.querySelector(mod.MONTAJE.seccion);
    const ancla = seccion.querySelector(mod.MONTAJE.ancla);
    const imagenes = {};
    for (const [nombre, selector] of Object.entries(mod.MONTAJE.imagenes)) {
      imagenes[nombre] = seccion.querySelector(selector);
      await imagenes[nombre].decode();
    }
    window.scrollTo(0, seccion.offsetTop);
    const lienzo = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas: lienzo, alpha: true, antialias: true, preserveDrawingBuffer: true });
    const escena = new THREE.Scene();
    const camara = new THREE.PerspectiveCamera();
    const escribir = CanvasRenderingContext2D.prototype.fillText;
    if (sinTexto) CanvasRenderingContext2D.prototype.fillText = () => {}; // el nombre lo pone la página
    const clima = mod[fabrica]({ escena, camara, seccion, ancla, imagenes, movil: window.innerWidth < 600 });
    renderer.setPixelRatio(escala);
    renderer.setSize(ancla.clientWidth, ancla.clientHeight, false);
    clima.medir();
    clima.calidad(NIVELES[0], escala);
    clima.quieto(t);
    CanvasRenderingContext2D.prototype.fillText = escribir;
    window.escena = { escena, seccion, renderer, camara, lienzo, escala };
  };

  /* Pinta solo unos planos y devuelve el recorte pedido (en píxeles CSS) como WebP. */
  window.hornear = ({ planos, recorte, reducir = 1 }) => {
    const { escena, renderer, camara, lienzo, escala } = window.escena;
    escena.traverse((o) => { if (o.isMesh || o.isPoints) o.visible = planos.includes(o.renderOrder); });
    renderer.render(escena, camara);
    const gl = renderer.getContext();
    const { width: W, height: H } = lienzo;
    const px = new Uint8Array(W * H * 4);
    gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const r = recorte || { x: 0, y: 0, w: W / escala, h: H / escala };
    const [x0, y0, w, h] = [r.x, r.y, r.w, r.h].map((v) => Math.round(v * escala));
    const imagen = new ImageData(w, h);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const [ox, oy] = [x + x0, y + y0];
        if (ox < 0 || oy < 0 || ox >= W || oy >= H) continue;
        const o = ((H - 1 - oy) * W + ox) * 4;
        const d = (y * w + x) * 4;
        /* Lo que suma luz trae más color que opacidad: se le da la opacidad que le falta. */
        const a = Math.max(px[o], px[o + 1], px[o + 2], px[o + 3]);
        if (!a) continue;
        for (let k = 0; k < 3; k += 1) imagen.data[d + k] = Math.round((px[o + k] * 255) / a);
        imagen.data[d + 3] = a;
      }
    }
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').putImageData(imagen, 0, 0);
    if (reducir === 1) return c.toDataURL('image/png');
    const chico = document.createElement('canvas');
    chico.width = Math.round(w * reducir);
    chico.height = Math.round(h * reducir);
    const g = chico.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, 0, 0, chico.width, chico.height);
    return chico.toDataURL('image/png');
  };

  /* Caja de una pieza de la base respecto al paisaje, con margen (en partes de su tamaño). */
  window.cajaDe = (selector, margen = 0) => {
    const n = window.escena.seccion.querySelector(selector);
    let x = 0;
    let y = 0;
    for (let p = n; p && p !== window.escena.seccion; p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; }
    const [w, h] = [n.offsetWidth, n.offsetHeight];
    return { x: x - w * margen, y: y - h * margen, w: w * (1 + margen * 2), h: h * (1 + margen * 2) };
  };
}

/*
  Parte una pintura en `k` matas. Cada píxel es de la mata cuyo centro tiene más cerca y pasa a las
  vecinas con un borde que se deshace: quietas se ven igual que la pintura entera y, al moverse unos
  píxeles, ninguna deja un corte. Devuelve cada una recortada, con su caja en partes del cuadro.
*/
export async function partir({ dato, k = 1, cuelga = false, borde = 24, reducir = 1 }) {
  const img = new Image();
  img.src = dato;
  await img.decode();
  const [W, H] = [img.width, img.height];
  const lienzo = document.createElement('canvas');
  lienzo.width = W;
  lienzo.height = H;
  const g = lienzo.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const todo = g.getImageData(0, 0, W, H);
  const px = todo.data;
  /* A lo que cuelga solo le importa el sitio a lo ancho. */
  const py = cuelga ? 0.12 : 1;
  const puntos = [];
  for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) if (px[(y * W + x) * 4 + 3] > 40) puntos.push([x, y]);
  if (!puntos.length) return [];
  puntos.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let centros = Array.from({ length: k }, (_, i) => puntos[Math.floor(((i + 0.5) / k) * puntos.length)].slice());
  const lejos = ([x, y], [cx, cy]) => Math.hypot(x - cx, (y - cy) * py);
  for (let vuelta = 0; vuelta < 24 && k > 1; vuelta += 1) {
    const suma = centros.map(() => [0, 0, 0]);
    puntos.forEach((p) => {
      let m = 0;
      centros.forEach((c, i) => { if (lejos(p, c) < lejos(p, centros[m])) m = i; });
      suma[m][0] += p[0]; suma[m][1] += p[1]; suma[m][2] += 1;
    });
    centros = suma.map(([x, y, n], i) => (n ? [x / n, y / n] : centros[i]));
  }
  centros.sort((a, b) => a[0] - b[0]);
  return centros.map((_, i) => {
    const salida = g.createImageData(W, H);
    let [x0, y0, x1, y1] = [W, H, -1, -1];
    for (let y = 0; y < H; y += 1) {
      for (let x = 0; x < W; x += 1) {
        const o = (y * W + x) * 4;
        if (!px[o + 3]) continue;
        let peso = 1;
        if (k > 1) {
          const propia = lejos([x, y], centros[i]);
          let minima = propia;
          for (let j = 0; j < k; j += 1) { const d = lejos([x, y], centros[j]); if (d < minima) minima = d; }
          peso = 1 - (propia - minima) / borde;
          if (peso <= 0) continue;
        }
        const a = Math.round(px[o + 3] * peso);
        if (a < 3) continue;
        salida.data[o] = px[o]; salida.data[o + 1] = px[o + 1]; salida.data[o + 2] = px[o + 2]; salida.data[o + 3] = a;
        if (x < x0) x0 = x;
        if (y < y0) y0 = y;
        if (x > x1) x1 = x;
        if (y > y1) y1 = y;
      }
    }
    if (x1 < x0) return null;
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const entero = document.createElement('canvas');
    entero.width = w;
    entero.height = h;
    entero.getContext('2d').putImageData(salida, -x0, -y0);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * reducir));
    c.height = Math.max(1, Math.round(h * reducir));
    const gc = c.getContext('2d');
    gc.imageSmoothingQuality = 'high';
    gc.drawImage(entero, 0, 0, c.width, c.height);
    return { dato: c.toDataURL('image/png'), caja: { x: x0 / W, y: y0 / H, w: w / W, h: h / H, px: c.width, py: c.height } };
  }).filter(Boolean);
}

/* Cada animal, por piezas, desde los dibujos con los que la escena hace sus texturas. */
export function sacarAnimales(modulo) {
  const mapas = [];
  window.escena.escena.traverse((o) => {
    const mapa = o.material && o.material.uniforms && o.material.uniforms.uMapa;
    if (mapa && !mapas.includes(mapa.value.image)) mapas.push(mapa.value.image);
  });
  const de = (w, h) => mapas.filter((m) => m.width === w && m.height === h);
  const cortar = (m, x = 0, y = 0, w = m.width, h = m.height) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d').drawImage(m, x, y, w, h, 0, 0, w, h);
    return c.toDataURL('image/png');
  };
  if (modulo === 'clima-b') {
    const [pajaros] = de(256, 256);
    const [ardilla] = de(400, 200);
    return {
      conejo: cortar(de(160, 232)[0]),
      'pajaro-lila': cortar(pajaros, 0, 0, 128, 256), 'pajaro-verde': cortar(pajaros, 128, 0, 128, 256),
      'ardilla-cuerpo': cortar(ardilla, 0, 0, 200, 200), 'ardilla-cola': cortar(ardilla, 200, 0, 200, 200),
      bellota: cortar(de(48, 56)[0]), nota: cortar(de(64, 64)[0]),
      'ramo-cerezo': cortar(de(512, 512)[0]),
    };
  }
  if (modulo === 'clima-c') {
    return {
      abeja: cortar(de(192, 80)[0]), zorro: cortar(de(320, 220)[0]), 'zorro-ojo': cortar(de(64, 48)[0]), 'zorro-oreja': cortar(de(96, 112)[0]),
      'ramo-glicina': cortar(de(512, 384)[0]),
    };
  }
  const [jacaranda, flamboyan] = de(512, 512);
  return {
    'ciervo-cuerpo': cortar(de(240, 200)[0]), 'ciervo-cabeza': cortar(de(180, 180)[0]),
    'ramo-jacaranda': cortar(jacaranda), 'ramo-flamboyan': cortar(flamboyan),
  };
}

/*
  La vereda: la franja de suelo por la que corre el caballo. Una losa de 768 x 150 por lugar, que
  casa consigo misma a los lados: lo que se sale por un borde vuelve a entrar por el otro.
*/
export async function pintarVereda() {
  const { azarCon } = await import('/js/3d/comun.js');
  const { degradado, hoja, ovalo } = await import('/js/3d/clima-comun.js');
  const [W, H] = [768, 150];
  const LUGARES = {
    a: { suelo: ['#7E9C86', '#577568', '#4A5570'], hierba: ['#5C8073', '#7FA38C', '#A9C6A2', '#466661', '#CFE0B8'], flor: [['#B0628F', '#E08FB2', '#FBD3E0'], ['#C2739B', '#F4A6C0', '#FFE6EC']], motas: ['#F4A6C0', '#FBE3BE'] },
    b: { suelo: ['#CDE6BF', '#A3CF9E', '#86B894'], hierba: ['#6FA985', '#93C79A', '#C4E2B4', '#5A9478'], flor: [['#C2739B', '#F4A6C0', '#FFE6EC'], ['#D98BA8', '#FBD0DE', '#FFFFFF']], motas: ['#FBD0DE', '#E88FB0', '#FFFFFF'] },
    c: { suelo: ['#BFD8B4', '#8DB592', '#7A9C8E'], hierba: ['#6E9A88', '#8FAE93', '#C2D8B0', '#577F74'], flor: [['#6B4FA6', '#9A7FD0', '#D8CDF2'], ['#7657BC', '#B9A2DB', '#EDE2F8']], motas: ['#B9A2DB', '#D8CDF2', '#9A7FD0'] },
    d: { suelo: ['#8E5470', '#5E3556', '#3E2446'], hierba: ['#6A3C5C', '#8E5470', '#C47E7E', '#4C2B4C', '#E3A488'], flor: [['#7657BC', '#9A7FD0', '#D8CDF2'], ['#8E1E2A', '#C8323C', '#F08A6A']], motas: ['#B9A2DB', '#F0987F'] },
    e: { suelo: ['#3F2F70', '#241A4C', '#191235'], hierba: ['#3A2D6B', '#54408C', '#7A5CB0', '#2A2054'], flor: [['#8A5590', '#E9A3C6', '#FFE6F2'], ['#A87A24', '#E8C77E', '#FFF6DC']], motas: ['#FFE9B0', '#E9A3C6'] },
  };
  const salida = {};
  Object.entries(LUGARES).forEach(([letra, tono], n) => {
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    const azar = azarCon(41 + n * 7);
    const vuelta = Math.PI * 2 / W;
    const lomo = (x) => 74 + Math.sin(x * vuelta * 2 + n) * 5 + Math.sin(x * vuelta * 5 + n * 2) * 2.5;
    /* Tres veces, corrida una losa: así lo que cruza el borde se completa. */
    const repetir = (dibujar) => [-W, 0, W].forEach((dx) => { g.save(); g.translate(dx, 0); dibujar(); g.restore(); });
    const brizna = (x, y, alto, inclina, ancho, color) => repetir(() => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x - ancho / 2, y);
      g.quadraticCurveTo(x - ancho * 0.3 + inclina * 0.2, y - alto * 0.55, x + inclina, y - alto);
      g.quadraticCurveTo(x + ancho * 0.4 + inclina * 0.3, y - alto * 0.5, x + ancho / 2, y);
      g.fill();
    });
    for (let i = 0; i < 150; i += 1) brizna(azar() * W, lomo(0) + 12 + azar() * 8, azar.entre(16, 34), azar.entre(-9, 13), azar.entre(2.4, 4.4), tono.hierba[Math.floor(azar() * tono.hierba.length)]);
    g.beginPath();
    g.moveTo(0, H);
    for (let x = 0; x <= W; x += 6) g.lineTo(x, lomo(x) + 8);
    g.lineTo(W, H);
    g.fillStyle = degradado(g, 0, 70, 0, H, [[0, tono.suelo[0]], [0.4, tono.suelo[1]], [1, tono.suelo[2]]]);
    g.fill();
    for (let i = 0; i < 70; i += 1) {
      const [x, y, rx, ry, claro, giro] = [azar() * W, azar.entre(92, 146), azar.entre(14, 46), azar.entre(2, 5), i % 2, azar.entre(-0.12, 0.12)];
      g.globalAlpha = claro ? 0.26 : 0.22;
      repetir(() => ovalo(g, x, y, rx, ry, claro ? tono.suelo[0] : tono.suelo[2], giro));
    }
    g.globalAlpha = 1;
    const plantas = [];
    for (let i = 0; i < 170; i += 1) {
      const x = azar() * W;
      const y = lomo(x) + 8 + azar() ** 1.5 * 34;
      plantas.push([y, () => brizna(x, y + 4, azar.entre(9, 22), azar.entre(-7, 9), azar.entre(2, 3.8), tono.hierba[Math.floor(azar() * tono.hierba.length)])]);
    }
    [60, 206, 330, 470, 590, 700].forEach((cx, corro) => {
      for (let i = 0; i < 2 + (corro % 3); i += 1) {
        const x = cx + azar.entre(-26, 26);
        const y = lomo(x) + azar.entre(2, 22);
        const [r, giro, colores] = [azar.entre(6.5, 10), azar.entre(-0.5, 0.5), tono.flor[(corro + i) % tono.flor.length]];
        plantas.push([y + 6, () => repetir(() => {
          g.strokeStyle = tono.hierba[0];
          g.lineWidth = 1.8;
          g.beginPath();
          g.moveTo(x + 2, y + 14);
          g.quadraticCurveTo(x + 3, y + 3, x, y - 5);
          g.stroke();
          hoja(g, x + 2, y + 10, giro + 2.2, 10, tono.hierba[1]);
          g.save();
          g.translate(x, y - 6);
          g.rotate(giro);
          g.scale(1, 0.76);
          [[-1.25, 0], [1.25, 0], [-0.62, 1], [0.62, 1], [0, 2]].forEach(([a, cual]) => {
            g.save();
            g.rotate(a);
            g.fillStyle = degradado(g, 0, 0, 0, -r, [[0, colores[0]], [0.4, colores[cual]], [1, colores[2]]]);
            g.beginPath();
            g.moveTo(0, r * 0.12);
            g.bezierCurveTo(-r * 0.62, -r * 0.18, -r * 0.5, -r * 1.02, 0, -r);
            g.bezierCurveTo(r * 0.5, -r * 1.02, r * 0.62, -r * 0.18, 0, r * 0.12);
            g.fill();
            g.restore();
          });
          ovalo(g, 0, -r * 0.1, r * 0.2, r * 0.17, '#F6DB9B');
          g.restore();
        })]);
      }
    });
    plantas.sort((a, b) => a[0] - b[0]).forEach(([, pintar]) => pintar());
    for (let i = 0; i < 40; i += 1) {
      const [x, y, rx, giro, color] = [azar() * W, azar.entre(88, 140), azar.entre(2.4, 4.6), azar.entre(-0.9, 0.9), tono.motas[i % tono.motas.length]];
      repetir(() => ovalo(g, x, y, rx, rx * 0.55, color, giro));
    }
    salida[letra] = c.toDataURL('image/png');
  });
  return salida;
}
