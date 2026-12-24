/*
  Efecto de "habilidad" al tocar un botón principal: un círculo de pétalos y luz que se abre y se
  va en 700 ms. Es solo un adorno encima de la página: no frena la acción ni el enlace, no recoge
  toques y no dibuja ningún contador. Sin movimiento, se queda en un cambio de brillo.
*/
import { el } from './dom.js';
import { quieto } from './estado.js';

const DURA = 700; // ms, la misma que las animaciones de movimiento.css
const BOTONES = '.petalo, a.luciernaga';

export function iniciarHabilidad() {
  const efecto = (boton) => {
    if (quieto()) {
      boton.classList.add('brillo');
      window.setTimeout(() => boton.classList.remove('brillo'), DURA / 2);
      return;
    }
    const caja = boton.getBoundingClientRect();
    const nodo = el('div', { clase: 'habilidad', 'aria-hidden': 'true' }, [
      el('span', { clase: 'habilidad__luz' }), el('span', { clase: 'habilidad__aro' }),
      el('i'), el('i'), el('i'), el('i'), el('i'),
    ]);
    nodo.style.left = `${caja.left + caja.width / 2}px`;
    nodo.style.top = `${caja.top + caja.height / 2}px`;
    document.body.appendChild(nodo);
    window.setTimeout(() => nodo.remove(), DURA + 50);
  };

  /* En captura: se mide antes de que el propio botón cambie la página (abrir el reproductor). */
  document.addEventListener('click', (evento) => {
    const boton = evento.target.closest && evento.target.closest(BOTONES);
    if (!boton || boton.matches('.sin-enlace, [aria-disabled="true"]') || boton.closest('.carrusel__mandos')) return;
    efecto(boton);
  }, true);
}
