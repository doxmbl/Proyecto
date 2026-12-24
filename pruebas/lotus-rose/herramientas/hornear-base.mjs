/*
  Hornea las pinturas de la versión sin 3D (WebP con transparencia) a partir de las propias escenas:
  quien no tiene WebGL o pide menos movimiento ve el mismo cuadro, quieto. No se publica.

  Con el servidor encendido, desde la raíz del repositorio:
    node pruebas/lotus-rose/herramientas/hornear-base.mjs [piezas a b c d e]
  Las pinturas a pantalla completa salen además en AVIF, la mitad de pesadas (python3 con Pillow).
  Hay que repetirlo si cambia una escena de js/3d/. Primero `piezas`, que otras escenas usan.
*/
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { usar } from '../datos/variantes.mjs';

const ARTE = fileURLToPath(new URL('../../../lotus-rose/arte/', import.meta.url));
const tramo = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/* Tamaño de pantalla, densidad y calidad de cada versión. */
const VERSIONES = {
  movil: { ancho: 380, alto: 760, escala: 1.5, calidad: 0.9, avif: 46 },
  tableta: { ancho: 800, alto: 1040, escala: 1, calidad: 0.9, avif: 43 },
  ancha: { ancho: 1440, alto: 860, escala: 1, calidad: 0.9, avif: 44 },
};

/* Qué planos (renderOrder) lleva cada imagen, en el orden en que se apilan en la página. */
const CLIMAS = {
  b: { modulo: 'clima-b', fabrica: 'crearCerezos', t: 0.28, capas: { fondo: tramo(0, 8), suelo: [9, 10, 15, 16], rama: [11, 12, 13, 14] } },
  c: { modulo: 'clima-c', fabrica: 'crearGlicinas', t: 0.5, capas: { arcos: tramo(0, 20), sendero: [22, 23, 24] } },
  d: { modulo: 'clima-d', fabrica: 'crearColinas', t: 0.7, capas: { colinas: tramo(1, 21) } },
  e: { modulo: 'clima-e', fabrica: 'crearArbol', t: 1, capas: { orilla: [1, 3, 4, 6, 7, 21, 22], reflejo: [8, 9, 10, 11], arbol: [5, ...tramo(12, 20)] } },
};

/* ───── Dentro de la página ───── */
async function prepararPagina() {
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
  window.hornear = ({ planos, recorte, calidad, reducir = 1 }) => {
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
    if (reducir === 1) return c.toDataURL('image/webp', calidad);
    const chico = document.createElement('canvas');
    chico.width = Math.round(w * reducir);
    chico.height = Math.round(h * reducir);
    const g = chico.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(c, 0, 0, chico.width, chico.height);
    return chico.toDataURL('image/webp', calidad);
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

/* ───── Piezas pintadas a mano: orilla del lago, tocones y marco de los videos ───── */
async function pintarPiezas() {
  const { azarCon, cubica } = await import('/js/3d/comun.js');
  const { degradado, radial, hoja, ovalo } = await import('/js/3d/clima-comun.js');
  const lienzo = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  };
  const brizna = (g, x, y, alto, inclina, ancho, color) => {
    g.fillStyle = color;
    g.beginPath();
    g.moveTo(x - ancho / 2, y);
    g.quadraticCurveTo(x - ancho * 0.3 + inclina * 0.2, y - alto * 0.55, x + inclina, y - alto);
    g.quadraticCurveTo(x + ancho * 0.4 + inclina * 0.3, y - alto * 0.5, x + ancho / 2, y);
    g.fill();
  };
  /* Florecilla de cinco pétalos redondos, vista de lado: nunca un disco dentado. */
  const florecilla = (g, x, y, r, giro, [sombra, medio, luz]) => {
    g.save();
    g.translate(x, y);
    g.rotate(giro);
    g.scale(1, 0.72);
    [[-1.25, sombra], [1.25, sombra], [-0.62, medio], [0.62, medio], [0, luz]].forEach(([a, color]) => {
      g.save();
      g.rotate(a);
      g.fillStyle = degradado(g, 0, 0, 0, -r, [[0, sombra], [0.4, color], [1, luz]]);
      g.beginPath();
      g.moveTo(0, r * 0.12);
      g.bezierCurveTo(-r * 0.62, -r * 0.18, -r * 0.5, -r * 1.02, 0, -r);
      g.bezierCurveTo(r * 0.5, -r * 1.02, r * 0.62, -r * 0.18, 0, r * 0.12);
      g.fill();
      g.restore();
    });
    ovalo(g, 0, -r * 0.1, r * 0.2, r * 0.17, '#F6DB9B');
    g.restore();
  };
  const ROSAS = [['#B0628F', '#E08FB2', '#FBD3E0'], ['#C2739B', '#F4A6C0', '#FFE6EC'], ['#8F6FB4', '#B9A2DB', '#EDE2F8']];

  /* Orilla: 840 x 220 (se ve a 420 x 110). */
  const [orilla, o] = lienzo(840, 220);
  {
    const azar = azarCon(7);
    const lomo = (x) => 74 + Math.abs(x - 430) ** 2 / 4300 + Math.sin(x / 47) * 4;
    o.beginPath();
    o.moveTo(10, 200);
    for (let x = 10; x <= 830; x += 10) o.lineTo(x, lomo(x));
    o.lineTo(830, 200);
    o.closePath();
    o.fillStyle = degradado(o, 0, 60, 0, 190, [[0, '#7E9C86'], [0.35, '#577568'], [1, '#3F4560']]);
    o.fill();
    for (let i = 0; i < 260; i += 1) {
      const x = azar.entre(20, 820);
      const y = lomo(x) + azar.entre(6, 90);
      ovalo(o, x, y, azar.entre(8, 26), azar.entre(2, 5), ['rgba(150, 182, 150, 0.28)', 'rgba(58, 72, 92, 0.26)', 'rgba(196, 214, 176, 0.2)'][i % 3], azar.entre(-0.2, 0.2));
    }
    const plantas = [];
    for (let i = 0; i < 300; i += 1) {
      const x = azar.entre(22, 818);
      const hondo = azar() ** 1.4 * 62;
      plantas.push({ y: lomo(x) + hondo, pintar: () => brizna(o, x, lomo(x) + hondo + 4, azar.entre(14, 38), azar.entre(-12, 14), azar.entre(2.6, 4.8),
        ['#5C8073', '#7FA38C', '#A9C6A2', '#466661', '#CFE0B8'][Math.floor(azar() * 5)]) });
    }
    /* Las flores van en corros, unos más llenos que otros. */
    [[150, 7], [262, 4], [392, 8], [520, 3], [610, 7], [716, 5]].forEach(([cx, n]) => {
      for (let i = 0; i < n; i += 1) {
        const x = cx + azar.entre(-34, 34);
        const y = lomo(x) + azar.entre(2, 40);
        const r = azar.entre(8, 14);
        const tono = ROSAS[azar() < 0.24 ? 2 : Math.floor(azar() * 2)];
        const giro = azar.entre(-0.5, 0.5);
        plantas.push({ y: y + 6, pintar: () => {
          o.strokeStyle = '#4F7466';
          o.lineWidth = 2;
          o.beginPath();
          o.moveTo(x + 3, y + 16);
          o.quadraticCurveTo(x + 4, y + 4, x, y - 6);
          o.stroke();
          hoja(o, x + 3, y + 12, giro + 2.2, 13, '#7FA38C');
          florecilla(o, x, y - 8, r, giro, tono);
        } });
      }
    });
    plantas.sort((a, b) => a.y - b.y).forEach((p) => p.pintar());
    /* El borde de abajo y los extremos se deshacen en el agua. */
    o.globalCompositeOperation = 'destination-out';
    o.fillStyle = degradado(o, 0, 120, 0, 190, [[0, 'rgba(0,0,0,0)'], [1, '#000']]);
    o.fillRect(0, 0, 840, 220);
    [[0, 90], [840, 740]].forEach(([a, b]) => {
      o.fillStyle = degradado(o, a, 0, b, 0, [[0, '#000'], [0.2, 'rgba(0,0,0,0.8)'], [1, 'rgba(0,0,0,0)']]);
      o.fillRect(Math.min(a, b), 0, 100, 220);
    });
  }

  /* Tocón sobre su montículo de hierba y pétalos: 600 x 320 (se ve a unos 250 px de ancho). */
  const [tocon, k] = lienzo(600, 320);
  {
    const azar = azarCon(31);
    const lomo = (x) => 196 + ((x - 300) / 300) ** 2 * 62 + Math.sin(x / 31) * 3;
    k.beginPath();
    k.moveTo(0, 320);
    for (let x = 0; x <= 600; x += 10) k.lineTo(x, lomo(x));
    k.lineTo(600, 320);
    k.fillStyle = degradado(k, 0, 190, 0, 310, [[0, '#CDE6BF'], [0.4, '#A6CFA0'], [1, '#8FBF98']]);
    k.fill();
    for (let i = 0; i < 90; i += 1) {
      const x = azar.entre(20, 580);
      ovalo(k, x, lomo(x) + azar.entre(8, 90), azar.entre(12, 34), azar.entre(2.5, 6), i % 2 ? 'rgba(255, 246, 208, 0.4)' : 'rgba(104, 160, 128, 0.26)', azar.entre(-0.15, 0.15));
    }
    ovalo(k, 312, 218, 178, 20, 'rgba(58, 60, 84, 0.34)');
    const raices = () => {
      k.beginPath();
      k.moveTo(166, 62);
      k.bezierCurveTo(168, 130, 160, 170, 112, 214);
      k.quadraticCurveTo(150, 206, 176, 214);
      k.quadraticCurveTo(204, 234, 236, 212);
      k.quadraticCurveTo(288, 240, 330, 214);
      k.quadraticCurveTo(376, 236, 408, 212);
      k.quadraticCurveTo(446, 206, 494, 216);
      k.bezierCurveTo(442, 170, 432, 130, 434, 62);
      k.closePath();
    };
    raices();
    k.fillStyle = degradado(k, 150, 0, 450, 0, [[0, '#4A2F4C'], [0.38, '#7A5168'], [0.72, '#A67A80'], [1, '#6A4660']]);
    k.fill();
    k.save();
    raices();
    k.clip();
    for (let i = 0; i < 170; i += 1) {
      const u = azar();
      const x = 168 + u * 264;
      const abre = (u - 0.5) * 2;
      const y0 = azar.entre(60, 150);
      const largo = azar.entre(30, 90);
      k.strokeStyle = ['rgba(46, 26, 52, 0.42)', 'rgba(222, 172, 156, 0.32)', 'rgba(110, 72, 96, 0.45)'][i % 3];
      k.lineWidth = azar.entre(1.4, 4.6);
      k.lineCap = 'round';
      k.beginPath();
      k.moveTo(x, y0);
      k.quadraticCurveTo(x + azar.entre(-5, 5), y0 + largo * 0.5, x + abre * largo * 0.42, y0 + largo);
      k.stroke();
    }
    /* Musgo a toques, más tupido cuanto más abajo. */
    for (let i = 0; i < 150; i += 1) {
      const u = azar();
      ovalo(k, u < 0.55 ? azar.entre(120, 250) : azar.entre(370, 480), 214 - azar() ** 2 * 74, azar.entre(3, 9), azar.entre(2, 4.5),
        ['rgba(142, 176, 128, 0.5)', 'rgba(186, 208, 156, 0.42)', 'rgba(96, 134, 112, 0.5)'][i % 3], azar.entre(-0.5, 0.5));
    }
    k.restore();
    /* La tapa: anillos irregulares y el canto a la luz. */
    ovalo(k, 300, 66, 137, 45, '#7A5168');
    ovalo(k, 300, 60, 134, 43, radial(k, 330, 46, 10, 150, [[0, '#FBE6C8'], [0.6, '#E7C6A2'], [1, '#C99A80']]));
    for (let i = 1; i <= 7; i += 1) {
      k.strokeStyle = `rgba(150, 100, 88, ${0.5 - i * 0.035})`;
      k.lineWidth = i % 2 ? 2.4 : 1.4;
      k.beginPath();
      for (let a = 0; a <= 64; a += 1) {
        const w = (a / 64) * Math.PI * 2;
        const r = (i / 7.6) * (1 + Math.sin(w * 3 + i) * 0.03 + Math.sin(w * 7 + i * 2) * 0.012);
        const p = [300 - 8 * (1 - i / 7) + Math.cos(w) * 134 * r, 59 + Math.sin(w) * 43 * r];
        if (a) k.lineTo(...p);
        else k.moveTo(...p);
      }
      k.stroke();
    }
    [[212, 58, 0.3], [372, 72, -0.4], [322, 40, 1]].forEach(([x, y, giro]) => florecilla(k, x, y + 6, 12, giro, ROSAS[1]));
    for (let i = 0; i < 230; i += 1) {
      const x = azar.entre(8, 592);
      const cerca = x > 100 && x < 500;
      const y = (cerca ? 214 : lomo(x)) + azar.entre(2, 26);
      brizna(k, x, y + 6, azar.entre(12, cerca ? 34 : 26), azar.entre(-11, 11), azar.entre(2.6, 5), ['#6FA985', '#93C79A', '#C4E2B4', '#5A9478'][i % 4]);
    }
    for (let i = 0; i < 34; i += 1) {
      const x = azar.entre(30, 570);
      ovalo(k, x, lomo(x) + azar.entre(20, 66), azar.entre(4, 7), azar.entre(2.2, 3.6), i % 3 ? '#FBD0DE' : '#E88FB0', azar.entre(-0.8, 0.8));
    }
    [[70, 236], [98, 250], [520, 242], [486, 256]].forEach(([x, y], i) => florecilla(k, x, y, 12, (i % 2 ? 1 : -1) * 0.3, ROSAS[i % 2]));
    k.globalCompositeOperation = 'destination-out';
    k.fillStyle = degradado(k, 0, 234, 0, 312, [[0, 'rgba(0,0,0,0)'], [1, '#000']]);
    k.fillRect(0, 0, 600, 320);
    [[0, 150], [600, 450]].forEach(([a, b]) => {
      k.fillStyle = degradado(k, a, 0, b, 0, [[0, '#000'], [0.25, 'rgba(0,0,0,0.72)'], [1, 'rgba(0,0,0,0)']]);
      k.fillRect(Math.min(a, b), 180, 150, 140);
    });
  }

  /* Marco: dos sarmientos que se cruzan y los mismos racimos del túnel. 640 x 300. */
  const [marco, m] = lienzo(640, 300);
  {
    await window.montarEscena({ modulo: 'clima-c', fabrica: 'crearGlicinas', t: 0.5, escala: 1 });
    let atlas = null;
    window.escena.escena.traverse((n) => {
      const mapa = n.material && n.material.uniforms.uMapa;
      if (mapa && mapa.value.image.width === 512 && mapa.value.image.height === 384) atlas = mapa.value.image;
    });
    const azar = azarCon(13);
    const ramas = [
      cubica([[-6, 142], [130, 14], [330, 40], [540, 92]], 60), cubica([[646, 142], [510, 14], [310, 40], [100, 92]], 60),
    ];
    const racimo = (x, y, alto, celda, giro) => {
      m.save();
      m.translate(x, y);
      m.rotate(giro);
      m.drawImage(atlas, celda * 128, 0, 128, 384, -alto / 6, -alto * 0.05, alto / 3, alto);
      m.restore();
    };
    const pintarRama = (puntos, grueso) => {
      const cinta = (ancho, dx, color) => {
        m.strokeStyle = color;
        m.lineCap = 'round';
        puntos.forEach(([x, y], i) => {
          if (!i) return;
          m.lineWidth = Math.max(1, ancho * (1 - i / 74) * (1 + Math.sin(i * 0.9) * 0.1));
          m.beginPath();
          m.moveTo(puntos[i - 1][0], puntos[i - 1][1] + dx);
          m.lineTo(x, y + dx);
          m.stroke();
        });
      };
      cinta(grueso, 0, '#4C3050');
      cinta(grueso * 0.66, -grueso * 0.1, '#7A5576');
      cinta(grueso * 0.24, -grueso * 0.26, '#C09AAE');
    };
    /* Atrás los hondos; los lados cuelgan más y el centro queda despejado. */
    [[34, 92, 170, 0], [96, 62, 120, 0], [606, 92, 176, 0], [546, 62, 116, 0], [236, 42, 66, 0], [408, 42, 70, 0]].forEach(([x, y, h, c]) => racimo(x, y, h, c, azar.entre(-0.1, 0.1)));
    ramas.forEach((r) => pintarRama(r, 21));
    [[18, 112, 176, 1], [62, 80, 142, 2], [124, 56, 92, 1], [178, 46, 70, 3], [300, 44, 58, 1], [340, 44, 52, 2], [462, 46, 74, 1], [516, 56, 96, 3],
      [580, 80, 146, 1], [624, 112, 182, 2]].forEach(([x, y, h, c]) => racimo(x, y, h, c, azar.entre(-0.12, 0.12)));
    [[44, 86], [84, 62], [150, 46], [214, 40], [276, 40], [366, 40], [432, 42], [492, 50], [556, 62], [600, 88]].forEach(([x, y], i) => {
      hoja(m, x, y, azar.entre(-2.4, -0.7), azar.entre(17, 25), i % 2 ? '#8FAE93' : '#A9C9A0');
      hoja(m, x, y, azar.entre(0.7, 2.4), azar.entre(15, 22), i % 2 ? '#A9C9A0' : '#6E9A88');
    });
  }
  return { 'a/orilla.webp': orilla.toDataURL('image/webp', 0.82), 'b/tocon.webp': tocon.toDataURL('image/webp', 0.82), 'c/marco.webp': marco.toDataURL('image/webp', 0.8) };
}

/* ───── Fuera de la página ───── */
const pedidas = process.argv.slice(2);
const toca = (nombre) => !pedidas.length || pedidas.includes(nombre);
const guardar = (ruta, dato, avif = 0) => {
  const bytes = Buffer.from(dato.split(',')[1], 'base64');
  writeFileSync(ARTE + ruta, bytes);
  let peso = `${(bytes.length / 1024).toFixed(1)} KB`;
  if (avif) {
    peso += `, avif ${execFileSync('python3', ['-c', `
import sys, os
from PIL import Image
origen, calidad = sys.argv[1], int(sys.argv[2])
destino = origen[:-4] + 'avif'
imagen = Image.open(origen).convert('RGBA')
imagen.save(destino, 'AVIF', quality=calidad, speed=3)
imagen.save(origen, 'WEBP', quality=46, alpha_quality=70, method=6) # respaldo para quien no abre AVIF
print(round(os.path.getsize(destino) / 1024, 1), end='')`, ARTE + ruta, String(avif)])} KB`;
  }
  console.log(ruta, peso);
};

const navegador = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--no-sandbox'] });
async function abrir({ ancho, alto }, densidad = 1) {
  const pagina = await navegador.newPage({ viewport: { width: ancho, height: alto }, deviceScaleFactor: densidad });
  await usar(pagina, (d) => d);
  await pagina.goto('http://127.0.0.1:4173/?calidad=base', { waitUntil: 'load' });
  await pagina.evaluate(prepararPagina);
  return pagina;
}

if (toca('piezas')) {
  const pagina = await abrir(VERSIONES.ancha);
  Object.entries(await pagina.evaluate(pintarPiezas)).forEach(([ruta, dato]) => guardar(ruta, dato));
  await pagina.close();
}

if (toca('a')) {
  const LAGO = { modulo: 'lago', fabrica: 'crearLago', t: 0.055, sinTexto: true };
  for (const [nombre, version] of [['movil', VERSIONES.movil], ['ancha', VERSIONES.ancha]]) {
    const pagina = await abrir(version);
    await pagina.evaluate((o) => window.montarEscena(o), { ...LAGO, escala: version.escala });
    guardar(`a/agua-${nombre}.webp`, await pagina.evaluate((calidad) => window.hornear({ planos: [0], recorte: window.cajaDe('.lago__agua'), calidad }), 0.6));
    if (nombre === 'ancha') {
      guardar('a/luz.webp', await pagina.evaluate(() => {
        const { y } = window.cajaDe('.lago__agua');
        return window.hornear({ planos: [1, 2], recorte: { x: 0, y: y - 150, w: window.innerWidth, h: 330 }, calidad: 0.6, reducir: 0.5 });
      }));
    }
    await pagina.close();
  }
  const pagina = await abrir(VERSIONES.ancha, 2);
  /* El loto y los capullos se tapan entre sí: cada uno se hornea con el otro fuera de cuadro. */
  const solo = async (otro) => {
    await pagina.evaluate((s) => ['.lago__loto', '.lago__capullos'].forEach((n) => { document.querySelector(n).style.left = n === s ? '-4000px' : ''; }), otro);
    await pagina.evaluate((o) => window.montarEscena(o), { ...LAGO, escala: 2 });
  };
  await solo('.lago__capullos');
  /* El margen lo devuelve `scale` en secciones.css: lo pintado sobresale de la caja de la pieza. */
  guardar('a/loto.webp', await pagina.evaluate(() => window.hornear({ planos: [5, 6, 7], recorte: window.cajaDe('.lago__loto', 0.13), calidad: 0.74 })));
  await solo('.lago__loto');
  guardar('a/capullos.webp', await pagina.evaluate(() => window.hornear({ planos: [4, 5, 6, 7], recorte: window.cajaDe('.lago__capullos', 0.1), calidad: 0.74 })));
  await solo('');
  guardar('a/sauce.webp', await pagina.evaluate(() => window.hornear({ planos: [11, 12, 13], recorte: window.cajaDe('.lago__sauce'), calidad: 0.62, reducir: 0.75 })));
  await pagina.close();
}

for (const [letra, { modulo, fabrica, t, capas }] of Object.entries(CLIMAS)) {
  if (!toca(letra)) continue;
  for (const [nombre, version] of Object.entries(VERSIONES)) {
    const pagina = await abrir(version);
    await pagina.evaluate((o) => window.montarEscena(o), { modulo, fabrica, t, escala: version.escala });
    for (const [capa, planos] of Object.entries(capas)) {
      guardar(`${letra}/${capa}-${nombre}.webp`, await pagina.evaluate((o) => window.hornear(o), { planos, calidad: version.calidad }), version.avif);
    }
    await pagina.close();
  }
}
await navegador.close();
