/*
  Árboles que responden, versión ligera para cuando se ve la base (sin 3D, o mientras carga): el
  toque suelta unas hojas animadas con CSS. Con la escena 3D puesta no hace nada: responde ella.
  Las zonas son partes de cada escena (x0, y0, x1, y1), aproximadas a sus dibujos.
*/
import { el } from './dom.js';
import { alCambiarMovimiento } from './estado.js';
import { escucharToques } from './toques.js';

const ancha = [
  ['#inicio', '.lago__sauce', [['sauce', 0, 0, 0.65, 0.65]]],
  ['#donadores', '.escena', [['cerezo', 0.07, 0, 0.42, 0.3], ['roble', 0, 0, 0.09, 0.85], ['cerezo', 0.83, 0.34, 1, 0.82], ['cerezo', 0.07, 0.5, 0.18, 0.82]]],
  ['#videos', '.escena', [['glicina', 0, 0, 1, 0.42], ['glicina', 0, 0.42, 0.15, 0.75], ['glicina', 0.85, 0.42, 1, 0.75]]],
  ['#directo', '.escena', [['jacaranda', 0, 0.4, 0.22, 0.66], ['flamboyan', 0.73, 0.43, 1, 0.68]]],
  ['#redes', '.escena', [['luz', 0.26, 0.1, 0.74, 0.62]]],
];
/* En vertical las colinas suben (el reproductor ocupa todo el ancho) y la copa llena el ancho. */
const vertical = {
  '#directo': [['jacaranda', 0, 0.3, 0.24, 0.5], ['flamboyan', 0.62, 0.33, 1, 0.5]],
  '#redes': [['luz', 0.08, 0.14, 0.92, 0.62]],
};

export function iniciarArboles() {
  const tope = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768 ? 10 : 30;
  const capa = el('div', { clase: 'hojas-base', 'aria-hidden': 'true' });
  document.body.appendChild(capa);
  alCambiarMovimiento((parado) => { if (parado) capa.textContent = ''; });
  let pasada = 0;

  function soltar(tipo, x, y, cuantas) {
    for (let i = 0; i < cuantas; i += 1) {
      const nodo = el('i', { clase: `hojita hojita--${tipo}` });
      nodo.style.left = `${x + (Math.random() - 0.5) * 36}px`;
      nodo.style.top = `${y + (Math.random() - 0.5) * 20}px`;
      nodo.style.setProperty('--deriva', `${Math.round(Math.random() * 110 - 30)}px`);
      nodo.style.setProperty('--vuelta', `${Math.round(Math.random() * 500 - 250)}deg`);
      nodo.style.animationDelay = `${(Math.random() * 0.15).toFixed(2)}s`;
      nodo.addEventListener('animationend', () => nodo.remove());
      capa.appendChild(nodo);
    }
    while (capa.childNodes.length > tope) capa.firstChild.remove();
  }

  ancha.forEach(([selector, caja, zonasAnchas]) => {
    const seccion = document.querySelector(selector);
    const ancla = seccion && seccion.querySelector(caja);
    if (!ancla) return;
    const arbolEn = (x, y) => {
      if (seccion.classList.contains('con-clima')) return null;
      const w = ancla.clientWidth || 1;
      const h = ancla.clientHeight || 1;
      const zonas = (window.innerWidth < window.innerHeight * 0.9 && vertical[selector]) || zonasAnchas;
      return zonas.find(([, x0, y0, x1, y1]) => x >= x0 * w && x <= x1 * w && y >= y0 * h && y <= y1 * h) || null;
    };
    const tocar = (x, y, cuantas) => {
      const arbol = arbolEn(x, y);
      if (!arbol) return false;
      if (!cuantas) return true;
      const r = ancla.getBoundingClientRect();
      soltar(arbol[0], r.left + x, r.top + y, cuantas);
      if (arbol[0] === 'sauce') {
        ancla.classList.remove('sacudida');
        void ancla.offsetWidth; // reinicia la sacudida en toques seguidos
        ancla.classList.add('sacudida');
      }
      return true;
    };
    ancla.addEventListener('animationend', (e) => { if (e.animationName === 'sacudida') ancla.classList.remove('sacudida'); });
    escucharToques(seccion, ancla, {
      toque: (x, y) => tocar(x, y, tope === 10 ? 4 : 8),
      pasar: (x, y) => {
        const toca = Date.now() - pasada > 2000;
        const hay = tocar(x, y, toca ? 2 : 0);
        if (hay && toca) pasada = Date.now();
        return hay;
      },
    });
  });
}
