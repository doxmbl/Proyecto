/*
  El caballo, uno solo, que acompaña a quien visita de la portada a la noche.

  En el lago está donde siempre; al bajar salta a la vereda y corre por ella, y en el árbol de la
  noche cruza bajo la aurora y se tumba. Parado, respira, mece la cola, parpadea, huele las flores y
  mira adonde se toca. Los fotogramas llegan ya pintados (obrero.js): aquí se decide cuál toca y
  dónde, y se copia uno por fotograma en un lienzo pequeño.
*/
import { MARCO } from './pintor.js';
import { CINTAS } from './cintas.js';
import { quieto, alCambiarMovimiento } from '../estado.js';
import { enCadaPulso, pulso } from '../bucle.js';
import { lugares, avance, alMedir } from '../lugares.js';
import { chispa, estallido, ondear, destello } from '../aire.js';

const ORDEN = ['reposo', 'salto', 'galope', 'trote', 'paso', 'oler', 'mirar', 'tumbarse', 'tumbado'];
const EJE = (235 - MARCO.x) / MARCO.ancho; // el centro del cuerpo dentro del fotograma
const PIE = (MARCO.suelo - MARCO.y) / MARCO.alto;
const RITMO = { paso: 0.95, trote: 1.75, galope: 2 }; // vueltas por segundo
const DURA = { salto: 1.3, mirar: 0.4, oler: 0.9, tumbarse: 0.8 };
const CRUCE = 0.1; // s: de una cinta a otra se funde
const suave = (u) => u * u * (3 - 2 * u);
const acotar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const entre = (a, b, u) => a + (b - a) * u;

export function crearCorcel() {
  const nodo = document.createElement('div');
  nodo.className = 'corcel corcel--escena';
  nodo.setAttribute('data-caballo', '');
  nodo.setAttribute('aria-hidden', 'true');
  const lienzo = document.createElement('canvas');
  lienzo.className = 'corcel__lienzo';
  nodo.appendChild(lienzo);
  document.body.appendChild(nodo);
  const g = lienzo.getContext('2d');

  const sitioLago = document.querySelector('[data-sitio="lago"]');
  const sitioNoche = document.querySelector('[data-sitio="noche"]');
  const noche = lugares[4];
  const cintas = {};
  let W = 1;
  let H = 1;
  let lago = { x: 0, y: 0 };
  let cama = { x: 0, y: 0, s: 1 };
  let escalaVereda = 0.5;
  let pisada = 22;

  /* Estado: `x` por el suelo (en la vereda), `peso` de cada escena, y lo que está haciendo. */
  const c = {
    x: 0, y: 0, s: 1, meta: null, mira: 1, lado: 1, aire: 'reposo', desde: 0, vuelta: 0, cinta: 'reposo', antes: null, cruce: 1,
    gesto: null, gestoU: 0, despuesDe: null, tumbado: false, alto: 0, ocio: 1.1, parpadeo: 2, puesto: false, saludado: false, hueco: 0,
  };
  let pintado = '';
  /* El caballo del HTML (el que se ve sin JavaScript) cede el sitio. */
  const relevar = () => document.querySelectorAll('.caballo-quieto').forEach((n) => n.classList.add('relevado'));

  /* El lienzo tiene los píxeles que se ven: grande en las escenas, pequeño en la vereda. */
  let altoGrande = 0;
  let altoVereda = 0;
  let altoCama = 0;
  function encuadrar() {
    const alto = c.enEscena === false ? altoVereda : pulso.y > noche.arriba - pulso.alto ? altoCama : altoGrande;
    if (lienzo.height === alto) return;
    lienzo.height = alto;
    lienzo.width = Math.round((alto * MARCO.ancho) / MARCO.alto);
    pintado = '';
  }

  function medir() {
    const r = sitioLago.getBoundingClientRect();
    const y = window.pageYOffset;
    const k = r.height / 380;
    H = Math.round(MARCO.alto * k);
    W = Math.round(MARCO.ancho * k);
    nodo.style.width = `${W}px`;
    nodo.style.height = `${H}px`;
    lago = { x: r.left + (235 / 420) * r.width, y: r.top + y + 362 * k };
    const movil = pulso.ancho < 900 || pulso.alto < 560;
    escalaVereda = (pulso.alto < 520 ? 84 : movil ? 118 : 146) / (380 * k);
    pisada = movil ? 18 : 24;
    /* El sitio de la noche, contado desde lo alto de su escena, que se queda fija en la pantalla. */
    const escena = sitioNoche.closest('.escena').getBoundingClientRect();
    const n = sitioNoche.getBoundingClientRect();
    cama = { x: n.left - escena.left + n.width * 0.56, y: n.top - escena.top + n.height * 0.95, s: n.height / (380 * k) };
    const px = Math.round(H * Math.min(window.devicePixelRatio || 1, 2));
    altoGrande = Math.min(430, px);
    altoVereda = Math.min(altoGrande, Math.round(px * escalaVereda));
    altoCama = Math.min(altoGrande, Math.round(px * cama.s));
    encuadrar();
    if (!c.meta) c.x = c.x || pulso.ancho * 0.34;
    if (quieto()) posarQuieto();
  }

  /* ───── Qué fotograma ───── */
  const hay = (nombre) => (cintas[nombre] ? nombre : 'reposo');
  function poner(nombre) {
    const real = hay(nombre);
    if (real === c.cinta) return;
    c.antes = { cinta: c.cinta, vuelta: c.vuelta };
    c.cinta = real;
    c.cruce = 0;
    if (!(RITMO[nombre] && RITMO[c.antes.cinta])) c.vuelta = 0;
  }
  const cuadroDe = (nombre, vuelta) => {
    const tira = cintas[nombre];
    if (!tira) return null;
    if (DURA[nombre]) return tira[Math.round(acotar(vuelta) * (tira.length - 1))];
    return tira[Math.floor((((vuelta % 1) + 1) % 1) * tira.length)];
  };

  function dibujar() {
    const imagen = cuadroDe(c.cinta, c.vuelta);
    if (!imagen) return;
    const { width: w, height: h } = lienzo;
    const ancho = (c.mira < 0 ? -1 : 1) * Math.max(0.24, Math.abs(c.mira));
    const ojo = c.parpadeo < 0.13 && (c.cinta === 'reposo' || c.cinta === 'tumbado');
    const tira = cintas[c.cinta];
    const lento = c.cinta === 'reposo' || c.cinta === 'tumbado';
    const fino = lento ? (((c.vuelta % 1) + 1) % 1) * tira.length : 0;
    const clave = `${c.cinta}${lento ? fino.toFixed(1) : tira.indexOf(imagen)}${ancho.toFixed(2)}${ojo}${c.cruce.toFixed(1)}`;
    if (clave === pintado) return;
    pintado = clave;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(ancho, 0, 0, 1, w * EJE * (1 - ancho), 0);
    if (c.cruce < 1 && c.antes) {
      const previa = cuadroDe(c.antes.cinta, c.antes.vuelta);
      if (previa) { g.globalAlpha = 1 - c.cruce * 0.8; g.drawImage(previa, 0, 0, w, h); }
      g.globalAlpha = 0.25 + c.cruce * 0.75;
    }
    g.drawImage(imagen, 0, 0, w, h);
    if (lento && c.cruce >= 1) {
      /* Entre un fotograma y el siguiente se funde: el aliento no va a saltos. */
      g.globalAlpha = fino - Math.floor(fino);
      g.drawImage(tira[(Math.floor(fino) + 1) % tira.length], 0, 0, w, h);
    }
    g.globalAlpha = 1;
    if (ojo) {
      const e = h / MARCO.alto;
      g.save();
      g.scale(e, e);
      g.translate(124 - MARCO.x, 107 - MARCO.y + (c.cinta === 'tumbado' ? 94 : 0));
      g.rotate(-0.38);
      g.fillStyle = '#FBF7F4';
      g.beginPath();
      g.ellipse(0, -1, 14, 11, 0, 0, 6.3);
      g.fill();
      g.strokeStyle = '#3A2147';
      g.lineWidth = 3.2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-11, 1);
      g.quadraticCurveTo(0, 9, 13, -1);
      g.stroke();
      g.restore();
    }
  }

  /* ───── Dónde ───── */
  function destino(y) {
    const bajada = suave(acotar(y / (pulso.alto * 0.34)));
    const vereda = { x: c.x, y: pulso.alto - pisada, s: escalaVereda };
    /* La noche: llega con la escena puesta y se retira cuando el texto sube a tapar las raíces. */
    const llega = acotar((y - (noche.arriba - pulso.alto * 0.12)) / (pulso.alto * 0.1));
    const u = avance(noche, y);
    const seVa = acotar((u - 0.34) / 0.22);
    const enCama = suave(acotar(llega) * (1 - seVa));
    return { bajada, enCama, final: y > noche.arriba - pulso.alto * 0.12, vereda };
  }

  function colocar() {
    nodo.style.transform = `translate3d(${(c.px - W * EJE).toFixed(1)}px, ${(c.py - H * PIE - c.alto).toFixed(1)}px, 0) scale(${c.s.toFixed(4)})`;
  }

  /* Sin movimiento: en su sitio, de pie; en la noche, tumbado. */
  function posarQuieto() {
    const y = window.pageYOffset;
    const { enCama, final, vereda } = destino(y);
    const enLago = y < pulso.alto * 0.28;
    c.x = pulso.ancho * 0.26;
    const p = enLago ? { x: lago.x, y: lago.y - y, s: 1 } : enCama > 0.5 ? cama : { ...vereda, x: c.x };
    Object.assign(c, { px: p.x, py: p.y, s: p.s, alto: 0, mira: 1, cinta: hay(final ? 'tumbado' : 'reposo'), vuelta: 0, cruce: 1, gesto: null, parpadeo: 3 });
    c.enEscena = enLago || enCama > 0.5;
    nodo.classList.toggle('corcel--escena', c.enEscena);
    encuadrar();
    nodo.setAttribute('data-aire', final ? 'tumbado' : 'reposo');
    nodo.setAttribute('data-mira', 'izquierda');
    colocar();
    dibujar();
  }

  function hacer(gesto, despues) {
    c.gesto = gesto;
    c.gestoU = 0;
    c.despuesDe = despues || null;
    c.vuelta = 0;
  }

  /* Lo que hace cuando nadie le pide nada. */
  function ociar(dt, enVereda) {
    c.ocio -= dt;
    if (c.ocio > 0 || c.gesto) return;
    if (!c.saludado) {
      /* Lo primero que se ve: saluda. */
      c.saludado = true;
      c.ocio = 1.6;
      relinchar();
      return;
    }
    c.ocio = 3.2 + Math.random() * 3.4;
    const suerte = Math.random();
    if (enVereda && suerte < 0.34) {
      c.meta = acotar(c.x + (Math.random() < 0.5 ? -1 : 1) * (60 + Math.random() * 90), 60, pulso.ancho - 60);
    } else if (suerte < 0.78) hacer('oler', 1.9);
    else hacer('mirar', 1.3);
  }

  function cuadro({ dt, y, velocidad, sentido, salto }) {
    if (!cintas.reposo) return;
    const { bajada, enCama, final, vereda } = destino(y);
    const enVereda = bajada > 0.98 && enCama < 0.02;
    const bajando = velocidad > 0.05;

    /* El sitio en la vereda: al correr se queda atrás de su propio paso, con el campo por delante. */
    if (bajando && Math.abs(salto) > 0.5) {
      c.meta = null;
      const sitio = pulso.ancho * (sentido > 0 ? 0.36 : 0.62);
      const paso = 150 * dt;
      c.x += acotar(sitio - c.x, -paso, paso);
      c.ocio = 1 + Math.random();
    }
    let propia = 0;
    if (c.meta !== null) {
      const falta = c.meta - c.x;
      const v = Math.abs(falta) > 190 ? 460 : Math.abs(falta) > 90 ? 250 : 120;
      const paso = Math.min(Math.abs(falta), v * dt);
      c.x += Math.sign(falta) * paso;
      propia = v * Math.sign(falta);
      if (Math.abs(falta) < 1.5) {
        c.meta = null;
        c.ocio = 0.8 + Math.random();
      }
    }

    /* Del lago a la vereda y de la vereda a la cama. */
    const deLago = { x: lago.x + (bajada > 0 ? 0 : c.hueco), y: lago.y - y * 0.35, s: 1 };
    let p = bajada >= 1 ? vereda : { x: entre(deLago.x, vereda.x, bajada), y: entre(deLago.y, vereda.y, bajada), s: entre(1, vereda.s, bajada) };
    if (enCama > 0) p = { x: entre(p.x, cama.x, enCama), y: entre(p.y, cama.y, enCama), s: entre(p.s, cama.s, enCama) };
    if (!c.puesto) {
      Object.assign(c, { px: p.x, py: p.y, s: p.s, puesto: true });
      relevar();
    }
    const k = 1 - Math.exp(-dt / 0.13);
    const [ax, ay] = [c.px, c.py];
    /* A la cama se va al galope, no de un tirón. */
    const tope = (enCama > 0 ? 620 : 2600) * dt;
    c.px += acotar((p.x - c.px) * k, -tope, tope);
    c.py += acotar((p.y - c.py) * k, -tope, tope);
    c.s += (p.s - c.s) * k;
    const real = Math.hypot(c.px - ax, c.py - ay) / dt;

    /* ───── Qué aire toca ───── */
    let aire = 'reposo';
    if (velocidad > 1.05) aire = 'galope';
    else if (velocidad > 0.32) aire = 'trote';
    else if (bajando) aire = 'paso';
    const suyo = Math.max(Math.abs(propia), enVereda ? 0 : real);
    if (suyo > 330) aire = 'galope';
    else if (suyo > 170 && aire !== 'galope') aire = 'trote';
    else if (suyo > 26 && aire === 'reposo') aire = 'paso';
    /* Al frenar pasa por el trote y el paso: cada aire dura un poco antes de bajar. */
    const RANGO = { reposo: 0, paso: 1, trote: 2, galope: 3 };
    c.desde += dt;
    if (RANGO[aire] > RANGO[c.aire] || (RANGO[aire] < RANGO[c.aire] && c.desde > 0.2)) {
      const nombres = ['reposo', 'paso', 'trote', 'galope'];
      c.aire = RANGO[aire] > RANGO[c.aire] ? aire : nombres[RANGO[c.aire] - 1];
      c.desde = 0;
    }
    const andando = c.aire !== 'reposo';

    /* Hacia dónde mira: adonde va. */
    if (propia) c.lado = propia > 0 ? -1 : 1;
    else if (bajando) c.lado = sentido > 0 ? -1 : 1;
    else if (final && enCama > 0.5 && real < 40) c.lado = 1;
    else if (bajada < 0.05 && !c.gesto && !c.hueco) c.lado = 1;
    const giro = dt / 0.12;
    c.mira += acotar(c.lado - c.mira, -giro, giro);

    /* ───── Qué cinta ───── */
    c.cruce = Math.min(1, c.cruce + dt / CRUCE);
    const saltando = c.gesto === 'salto';
    if (andando && c.gesto && !saltando) c.gesto = null;
    if (c.gesto) {
      poner(c.gesto);
      c.gestoU += dt;
      const dura = DURA[c.gesto];
      const espera = c.despuesDe || 0;
      if (c.gestoU < dura) c.vuelta = c.gestoU / dura;
      else if (c.gestoU < dura + espera) c.vuelta = 1 - Math.sin((c.gestoU - dura) * 4) * 0.06;
      else if (espera && c.gestoU < dura * 2 + espera) c.vuelta = 1 - (c.gestoU - dura - espera) / dura;
      else { c.gesto = null; c.tumbado = false; }
      const u = saltando ? c.gestoU / dura : 0;
      c.alto = u > 0.5 && u < 0.86 ? Math.sin(((u - 0.5) / 0.36) * Math.PI) * H * c.s * 0.13 : 0;
    } else if (andando) {
      c.alto = 0;
      c.tumbado = false;
      poner(c.aire);
      c.vuelta += dt * RITMO[c.aire] * (c.aire === 'galope' ? 1 + Math.min(0.35, velocidad * 0.08) : 1);
    } else if (final && (enCama > 0.9 || enCama < 0.05) && pulso.y > noche.arriba - 4) {
      /* La noche: se tumba bajo el árbol. */
      if (!c.tumbado) { c.tumbado = true; c.vuelta = 0; poner('tumbarse'); }
      if (c.cinta === 'tumbarse') {
        c.vuelta += dt / DURA.tumbarse;
        if (c.vuelta >= 1) poner('tumbado');
      } else { poner('tumbado'); c.vuelta += dt / 3.4; }
    } else {
      poner('reposo');
      c.vuelta += dt / 3;
      ociar(dt, enVereda);
    }
    c.parpadeo -= dt;
    if (c.parpadeo < 0) c.parpadeo = 1.8 + Math.random() * 2.8;

    /* Al galope deja luz y pétalos detrás; por el agua, ondas. */
    if (andando) {
      c.rastro = (c.rastro || 0) - dt;
      if (c.rastro <= 0) {
        c.rastro = c.aire === 'galope' ? 0.075 : 0.2;
        const atras = c.mira * W * c.s * 0.3;
        chispa(Math.random() < 0.6 ? 'luz' : 'cerezo', c.px + atras, c.py - H * c.s * (0.12 + Math.random() * 0.4), { vx: atras * 1.4, vy: -20, tam: 0.6 + Math.random() * 0.4 });
        if (bajada < 0.2) ondear(c.px, c.py, 46);
      }
    }

    /* Mientras baja a la vereda o vuelve de la cama sigue detrás de los textos y los botones. */
    const enEscena = bajada < 0.8 || enCama > 0.2 || c.py < vereda.y - 10;
    if (enEscena !== c.enEscena) {
      c.enEscena = enEscena;
      nodo.classList.toggle('corcel--escena', enEscena);
      encuadrar();
    }
    const visible = c.tumbado ? 'tumbado' : saltando ? 'galope' : c.aire === 'trote' ? 'paso' : c.aire;
    if (visible !== c.visible) { c.visible = visible; nodo.setAttribute('data-aire', visible); }
    const lado = c.lado < 0 ? 'derecha' : 'izquierda';
    if (lado !== c.ladoVisto) { c.ladoVisto = lado; nodo.setAttribute('data-mira', lado); }
    const haciendo = c.gesto || c.cinta;
    if (haciendo !== c.haciendo) { c.haciendo = haciendo; nodo.setAttribute('data-haciendo', haciendo); }
    colocar();
    if (!nodo.classList.contains('con-modelo')) dibujar();
  }

  /* ───── Lo que se le puede pedir ───── */
  function relinchar() {
    if (quieto()) { destello(c.px, c.py - H * c.s * 0.5); return; }
    c.meta = null;
    hacer('salto');
    const alto = H * c.s;
    window.setTimeout(() => {
      estallido(['luz', 'cerezo', 'luz', 'noche'], c.px, c.py - alto * 0.55, 22, 0.75 + c.s * 0.35);
      if (pulso.y < pulso.alto * 0.1) ondear(c.px, c.py, 90);
    }, 380);
  }
  const caja = () => ({ x: c.px - W * c.s * 0.36, y: c.py - H * c.s * 0.86, w: W * c.s * 0.72, h: H * c.s * 0.9 });

  ORDEN.forEach((nombre) => { cintas[nombre] = null; });
  function recibir(nombre, cuadros) {
    cintas[nombre] = cuadros;
    if (nombre !== 'reposo' && nombre !== 'tumbado') return;
    pintado = '';
    if (quieto()) {
      posarQuieto();
      relevar();
    }
  }
  function preparar() {
    const alto = Math.min(400, altoGrande);
    const aqui = () => {
      /* Sin obrero (navegador viejo): uno a uno, en ratos sueltos. */
      const crear = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
      import('./pintor.js').then(({ fotograma }) => {
        const cola = ORDEN.filter((n) => !cintas[n]);
        let poses = null;
        let hechos = [];
        const uno = () => {
          if (!cola.length) return;
          const { alto: parte, poses: hacerPoses } = CINTAS[cola[0]];
          poses = poses || hacerPoses();
          hechos.push(fotograma(crear, poses[hechos.length], Math.round(alto * parte)));
          if (hechos.length === poses.length) { recibir(cola.shift(), hechos); poses = null; hechos = []; }
          window.setTimeout(uno, 12);
        };
        uno();
      });
    };
    if (!window.Worker || !window.OffscreenCanvas) { aqui(); return; }
    try {
      const obrero = new window.Worker(new URL('./obrero.js', import.meta.url), { type: 'module' });
      obrero.onmessage = ({ data }) => {
        recibir(data.nombre, data.cuadros);
        if (data.nombre === ORDEN[ORDEN.length - 1]) obrero.terminate();
      };
      obrero.onerror = (evento) => { evento.preventDefault(); obrero.terminate(); aqui(); };
      obrero.postMessage({ alto, orden: ORDEN });
    } catch (error) {
      aqui();
    }
  }

  medir();
  alMedir(medir);
  preparar();
  enCadaPulso(cuadro);
  window.addEventListener('scroll', () => { if (quieto()) posarQuieto(); }, { passive: true });
  alCambiarMovimiento((parado) => {
    if (parado) posarQuieto();
    else Object.assign(c, { ocio: 0.3, saludado: false, tumbado: false });
  });

  return {
    relinchar,
    /* Galopa hasta donde se tocó. En el lago y en la noche se queda en su sitio y mira. */
    ir(x) {
      if (quieto()) return;
      const { bajada, enCama } = destino(pulso.y);
      if (bajada < 0.5 || enCama > 0.5) {
        c.lado = x > c.px ? -1 : 1;
        c.hueco = 0.01;
        window.setTimeout(() => { c.hueco = 0; }, 2600);
        if (!c.tumbado) hacer('mirar', 1.6);
        return;
      }
      c.gesto = null;
      c.meta = acotar(x, 56, pulso.ancho - 56);
      c.ocio = 2;
    },
    mirarA(x) {
      if (quieto() || c.aire !== 'reposo' || c.tumbado || c.gesto === 'salto') return;
      c.lado = x > c.px ? -1 : 1;
      c.hueco = 0.01;
      window.setTimeout(() => { c.hueco = 0; }, 2200);
      hacer('mirar', 1.3);
    },
    tocado(x, y) {
      const r = caja();
      return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
    },
    estado: () => ({ ...c, caja: caja(), listas: ORDEN.filter((n) => cintas[n]) }),
  };
}
