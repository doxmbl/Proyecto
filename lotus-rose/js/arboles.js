/*
  Los árboles. Tocar uno lo sacude mata a mata, desde donde se tocó hacia fuera, suelta su lluvia y,
  la primera vez en cada lugar, entrega un pétalo de luz (loto.js). Mientras no lo ha dado, se
  delata: una luz suave en la copa y una hoja que cae de vez en cuando.
*/
import { quieto } from './estado.js';
import { enCadaPulso, pulso } from './bucle.js';
import { lugares } from './lugares.js';
import { lluvia, estallido, chispa, destello } from './aire.js';

const dentro = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
/* Cuánto gira cada clase de pieza al sacudirla, en grados. */
const FUERZA = { mata: 15, racimo: 15, cortina: 15, grupo: 3.4 };

export function iniciarArboles(entregar) {
  const botones = Array.from(document.querySelectorAll('.arbol'));
  const arboles = botones.map((boton) => {
    const seccion = boton.closest('.lugar');
    return {
      boton,
      lugar: lugares.find((l) => l.seccion === seccion),
      tipo: boton.dataset.tipo,
      petalo: Number(boton.dataset.petalo),
      piezas: Array.from(seccion.querySelectorAll(`[data-de="${boton.dataset.arbol}"]`)),
    };
  });

  /* El más pequeño de los que caen bajo el dedo: el flamboyán asoma por delante de los jacarandás. */
  function arbolEn(x, y) {
    let mejor = null;
    arboles.forEach((a) => {
      if (!a.lugar.vivo) return;
      const r = a.boton.getBoundingClientRect();
      if (dentro(r, x, y) && (!mejor || r.width * r.height < mejor.r.width * mejor.r.height)) mejor = { a, r };
    });
    return mejor;
  }

  /* La luz corre por la copa de la noche: prende cada mata según lo lejos que está del toque. */
  function recorrer(matas) {
    matas.filter(({ nodo }) => nodo.classList.contains('mata')).forEach(({ cx, cy, ancho, lejos }) => {
      const espera = lejos / 420;
      chispa('oleada', cx, cy, { espera, tam: Math.min(190, ancho * 0.95) / 100 });
      for (let i = 0; i < 2; i += 1) chispa('luz', cx + (Math.random() - 0.5) * ancho * 0.6, cy, { espera: espera + 0.1, vy: -40, tam: 1.1 });
    });
  }

  function sacudir(arbol, r, x, y) {
    if (quieto()) {
      destello(x, y);
      entregar(arbol.petalo, x, y);
      return;
    }
    const matas = arbol.piezas.map((nodo) => {
      const c = nodo.getBoundingClientRect();
      const [cx, cy] = [c.left + c.width / 2, c.top + c.height / 2];
      return { nodo, cx, cy, ancho: c.width, lejos: Math.hypot(cx - x, cy - y), lado: cx < x ? -1 : 1 };
    });
    const movil = pulso.ancho < 768;
    /* En pantallas pequeñas se sacuden las matas de alrededor del dedo; las de lejos ya se mecen solas. */
    const cerca = matas.filter(({ nodo, ancho }) => !movil || ancho < pulso.ancho * 0.9 || nodo.classList.contains('grupo')).sort((a, b) => (a.nodo.classList.contains('grupo') ? -1 : a.lejos) - (b.nodo.classList.contains('grupo') ? -1 : b.lejos)).slice(0, movil ? 5 : 40);
    cerca.forEach(({ nodo, lejos, lado }) => {
      if (!nodo.animate) return;
      const clase = Object.keys(FUERZA).find((k) => nodo.classList.contains(k)) || 'mata';
      const f = FUERZA[clase] * lado * Math.max(0.35, 1 - lejos / (r.width * 1.1));
      const golpe = clase === 'mata' ? 1.08 : 1;
      const [cede, x0] = clase === 'mata' ? [10, lado * 9] : [0, 0]; // la mata baja con el tirón y vuelve
      if (nodo.sacudida) nodo.sacudida.cancel();
      nodo.sacudida = nodo.animate([
        { transform: 'rotate(0deg) scale(1)' }, { transform: `translate(${x0}px, ${cede}px) rotate(${f}deg) scale(${golpe})`, offset: 0.14 },
        { transform: `translate(${-x0 * 0.7}px, ${-cede * 0.6}px) rotate(${-f * 0.75}deg) scale(1)`, offset: 0.34 }, { transform: `translate(${x0 * 0.4}px, ${cede * 0.3}px) rotate(${f * 0.5}deg)`, offset: 0.55 },
        { transform: `rotate(${-f * 0.25}deg)`, offset: 0.76 }, { transform: 'rotate(0deg) scale(1)' },
      ], { duration: 1450, delay: Math.min(260, lejos * 0.6), easing: 'ease-out' });
    });
    const ancho = Math.min(r.width, movil ? 260 : 460);
    const izquierda = Math.min(Math.max(x - ancho / 2, r.left), r.right - ancho);
    lluvia(arbol.tipo, { x: izquierda, y: Math.max(0, y - 90), w: ancho, h: 130 }, movil ? 16 : 44);
    estallido([arbol.tipo], x, y, 7, 0.8);
    if (arbol.tipo === 'noche') recorrer(matas);
    entregar(arbol.petalo, x, y);
  }

  /* Se delatan: una hoja se suelta de la luz del árbol que aún guarda su pétalo. */
  let proxima = 1.4;
  let oleada = 2.5;
  const noche = arboles.find((a) => a.tipo === 'noche');
  enCadaPulso(({ dt }) => {
    /* Sin que nadie la toque, la copa de la noche también se enciende de lado a lado. */
    if (noche.lugar.vivo) oleada -= dt;
    if (oleada < 0) {
      oleada = 6 + Math.random() * 3;
      const cajas = noche.piezas.map((nodo) => ({ nodo, c: nodo.getBoundingClientRect() }));
      const orilla = Math.min(...cajas.map(({ c }) => c.left));
      recorrer(cajas.map(({ nodo, c }) => ({ nodo, cx: c.left + c.width / 2, cy: c.top + c.height / 2, ancho: c.width, lejos: (c.left - orilla) * 1.6 })));
    }
    proxima -= dt;
    if (proxima > 0) return;
    proxima = 1.8 + Math.random() * 1.6;
    const a = arboles.find((b) => b.lugar.vivo && !b.boton.classList.contains('arbol--dado'));
    if (!a) return;
    const s = a.boton.querySelector('.senal').getBoundingClientRect();
    if (s.top < 0 || s.top > pulso.alto) return;
    chispa(a.tipo, s.left, s.top, { vx: (Math.random() - 0.5) * 30, vy: -26, tam: 1.15 });
    chispa('luz', s.left, s.top, { vx: (Math.random() - 0.5) * 40, vy: -30, tam: 0.7 });
  });

  return {
    hay: (x, y) => Boolean(arbolEn(x, y)),
    tocar(x, y) {
      const hallado = arbolEn(x, y);
      if (!hallado) return false;
      sacudir(hallado.a, hallado.r, x, y);
      return true;
    },
    sacudir(boton) {
      const a = arboles.find((b) => b.boton === boton);
      const s = boton.querySelector('.senal').getBoundingClientRect();
      const r = boton.getBoundingClientRect();
      const [x, y] = s.top ? [s.left, s.top] : [r.left + r.width / 2, r.top + r.height / 2];
      sacudir(a, r, x, y);
    },
    marcar(dados) {
      const sabido = dados.some(Boolean); // quien ya tocó uno no necesita que se lo digan en los demás
      arboles.forEach((a) => {
        a.boton.classList.toggle('arbol--dado', dados[a.petalo]);
        a.boton.firstElementChild.classList.toggle('senal--sabida', sabido);
      });
    },
  };
}
