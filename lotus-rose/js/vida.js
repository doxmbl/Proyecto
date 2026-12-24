/*
  Los animales del valle, por piezas: en reposo los mueve el CSS y al tocarlos hace cada uno lo suyo.
  Son adorno: no están en el tabulador ni cuentan nada que no se lea en otra parte.
*/
import { el } from './dom.js';
import { quieto } from './estado.js';
import { lugares } from './lugares.js';
import { trinar } from './sonido.js';
import { chispa, estallido, destello } from './aire.js';

const foto = (nombre, ancho, alto, clase) => el('img', { clase, src: `arte/vida/${nombre}.webp`, width: ancho, height: alto, alt: '', loading: 'lazy', decoding: 'async' });
const bicho = (clase, hijos) => el('div', { clase: `bicho ${clase}`, 'data-bicho': clase.split(' ')[0] }, [el('div', { clase: 'bicho__cuerpo' }, hijos)]);

const HACER = {
  conejo: () => [bicho('conejo conejo--1', [foto('conejo', 160, 232)]), bicho('conejo conejo--2', [foto('conejo', 160, 232)])],
  pajaros: () => ['lila', 'verde'].map((color) => bicho(`pajaro pajaro--${color} dos-tiempos`, [
    foto(`pajaro-${color}`, 128, 256, 't1'), foto(`pajaro-${color}`, 128, 256, 't2'),
  ])),
  ardilla: () => [bicho('ardilla', [el('div', { clase: 'ardilla__cola' }, [foto('ardilla-cola', 200, 200)]), foto('ardilla-cuerpo', 200, 200, 'ardilla__cuerpo')])],
  zorro: () => [bicho('zorro', [el('div', { clase: 'zorro__oreja' }, [foto('zorro-oreja', 96, 112)]), foto('zorro', 320, 220), foto('zorro-ojo', 64, 48, 'zorro__ojo')])],
  abejas: () => [1, 2].map((n) => bicho(`abeja abeja--${n} dos-tiempos dos-tiempos--lado`, [foto('abeja', 192, 80, 't1')])),
  ciervos: () => [1, 2, 3].map((n) => bicho(`ciervo ciervo--${n}`, [foto('ciervo-cuerpo', 240, 200), el('div', { clase: 'ciervo__cabeza' }, [foto('ciervo-cabeza', 180, 180)])])),
};

/* Una animación sobre el animal entero (el reposo va en su cuerpo). No se encima con la anterior. */
function mover(nodo, pasos, opciones) {
  if (!nodo.animate) return null;
  if (nodo.accion) nodo.accion.cancel();
  nodo.accion = nodo.animate(pasos, { easing: 'ease-in-out', ...opciones });
  return nodo.accion;
}
const brincos = (alto, ancho, cuantos) => {
  const pasos = [{ transform: 'none' }];
  for (let i = 0; i < cuantos; i += 1) {
    const x = (k) => ancho * ((i + k) / cuantos);
    pasos.push({ transform: `translate(${x(0.15)}px, 3px) scale(1.08, 0.9)` }, { transform: `translate(${x(0.55)}px, ${-alto}px) scale(0.95, 1.07)` }, { transform: `translate(${x(1)}px, 0) scale(1.06, 0.93)` });
  }
  return pasos;
};
const idaYVuelta = (pasos) => pasos.concat(pasos.slice(0, -1).reverse());

const AL_TOCAR = {
  conejo(nodo, r) {
    const lado = r.left < window.innerWidth / 2 ? 1 : -1;
    mover(nodo, idaYVuelta(brincos(r.height * 0.55, lado * r.width * 1.7, 2)), { duration: 2300, easing: 'linear' });
    estallido(['hierba', 'cerezo'], r.left + r.width / 2, r.bottom, 9, 0.6);
  },
  pajaro(nodo, r) {
    if (nodo.dataset.fuera) return;
    nodo.dataset.fuera = '1';
    trinar();
    const [quietoAla, vuelo] = nodo.querySelectorAll('img');
    vuelo.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 3000 });
    quietoAla.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 3000 });
    vuelo.parentNode.animate([{ transform: 'rotate(-14deg) scaleY(1)' }, { transform: 'rotate(-6deg) scaleY(0.8)' }], { duration: 110, iterations: 27, direction: 'alternate' });
    const lado = r.left < window.innerWidth / 2 ? 1 : -1;
    const w = Math.min(window.innerWidth * 0.55, 420) * lado;
    mover(nodo, [
      { transform: 'none' }, { transform: `translate(${w * 0.45}px, -46px) scaleX(${lado})`, offset: 0.25 }, { transform: `translate(${w}px, 40px) scaleX(${lado})`, offset: 0.5 },
      { transform: `translate(${w * 0.94}px, 26px) scaleX(${-lado})`, offset: 0.55 }, { transform: `translate(${w * 0.4}px, -34px) scaleX(${-lado})`, offset: 0.8 }, { transform: 'none' },
    ], { duration: 3000 });
    window.setTimeout(() => { delete nodo.dataset.fuera; }, 3000);
    const nota = el('img', { clase: 'nota-musical', src: 'arte/vida/nota.webp', width: '26', height: '26', alt: '', 'aria-hidden': 'true' });
    nota.style.left = `${r.left + r.width / 2}px`;
    nota.style.top = `${r.top - 20}px`;
    document.body.appendChild(nota);
    nota.animate([{ transform: 'translateY(10px) scale(0.4)', opacity: 0 }, { transform: 'translateY(-14px) rotate(10deg)', opacity: 1, offset: 0.3 }, { transform: 'translateY(-52px) rotate(-12deg)', opacity: 0 }], { duration: 1500 }).onfinish = () => nota.remove();
  },
  ardilla(nodo, r) {
    const h = r.height;
    mover(nodo, [{ transform: 'none' }, { transform: `translateY(${-h * 0.9}px) rotate(-5deg)`, offset: 0.2 }, { transform: `translateY(${-h * 1.8}px) rotate(4deg)`, offset: 0.38 }, { transform: `translateY(${-h * 1.8}px)`, offset: 0.62 }, { transform: 'none' }], { duration: 2400 });
    const bellota = el('img', { clase: 'nota-musical', src: 'arte/vida/bellota.webp', width: '18', height: '21', alt: '', 'aria-hidden': 'true' });
    bellota.style.left = `${r.left + r.width * 0.7}px`;
    bellota.style.top = `${r.top}px`;
    document.body.appendChild(bellota);
    bellota.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(26px, ${h * 2.6}px) rotate(260deg)`, opacity: 1, offset: 0.7, easing: 'ease-out' }, { transform: `translate(40px, ${h * 2.35}px) rotate(330deg)`, opacity: 1, offset: 0.82 }, { transform: `translate(52px, ${h * 2.6}px) rotate(420deg)`, opacity: 0 }], { duration: 1300, easing: 'ease-in' }).onfinish = () => bellota.remove();
  },
  zorro(nodo, r) {
    nodo.querySelector('.zorro__ojo').animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 2600 });
    mover(nodo, [{ transform: 'none' }, { transform: 'translateY(-7px) scale(1.03, 1.08) rotate(-2deg)', offset: 0.15 }, { transform: 'scale(1.02, 0.96)', offset: 0.35 }, { transform: 'none' }], { duration: 1500 });
    estallido(['glicina', 'polen'], r.left + r.width * 0.4, r.top + r.height * 0.5, 8, 0.55);
  },
  abeja(nodo, r) {
    mover(nodo.firstChild, [{ transform: 'none' }, { transform: 'translate(40px, -50px) rotate(-30deg)' }, { transform: 'translate(-10px, -90px) rotate(-160deg)' }, { transform: 'translate(-46px, -36px) rotate(-280deg)' }, { transform: 'rotate(-360deg)' }], { duration: 1100 });
    for (let i = 0; i < 9; i += 1) chispa('polen', r.left + r.width / 2, r.top + r.height / 2, { vx: (Math.random() - 0.5) * 120, vy: Math.random() * 90, tam: 1.3 });
  },
  ciervo(nodo, r) {
    const cabeza = nodo.querySelector('.ciervo__cabeza');
    if (cabeza.animate) cabeza.animate([{ transform: 'rotate(4deg)' }, { transform: 'rotate(-10deg)', offset: 0.2 }, { transform: 'rotate(4deg)', offset: 0.4 }, { transform: 'rotate(-4deg)', offset: 0.7 }, { transform: 'rotate(4deg)' }], { duration: 2200 });
    mover(nodo, brincos(r.height * 0.4, 0, 2), { duration: 1050, easing: 'ease-out' });
    estallido(['hierba'], r.left + r.width / 2, r.bottom, 6, 0.5);
  },
};

export function iniciarVida() {
  document.querySelectorAll('[data-vida]').forEach((hueco) => {
    const hacer = HACER[hueco.dataset.vida];
    if (hacer) hacer().forEach((nodo) => hueco.appendChild(nodo));
  });
  const todos = Array.from(document.querySelectorAll('[data-bicho]')).map((nodo) => {
    const seccion = nodo.closest('.lugar');
    return { nodo, lugar: lugares.find((l) => l.seccion === seccion) };
  });
  /* Con el dedo no se acierta en un pájaro de 24 px: la zona nunca baja de 48. */
  function en(x, y) {
    let mejor = null;
    todos.forEach(({ nodo, lugar }) => {
      if (!lugar.vivo) return;
      const r = nodo.getBoundingClientRect();
      if (!r.width) return;
      const mx = Math.max(6, (48 - r.width) / 2);
      const my = Math.max(6, (48 - r.height) / 2);
      if (x < r.left - mx || x > r.right + mx || y < r.top - my || y > r.bottom + my) return;
      const lejos = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
      if (!mejor || lejos < mejor.lejos) mejor = { nodo, r, lejos };
    });
    return mejor;
  }
  return {
    hay: (x, y) => Boolean(en(x, y)),
    tocar(x, y) {
      const hallado = en(x, y);
      if (!hallado) return false;
      if (quieto() || !hallado.nodo.animate) destello(x, y);
      else AL_TOCAR[hallado.nodo.dataset.bicho](hallado.nodo, hallado.r);
      return true;
    },
  };
}
