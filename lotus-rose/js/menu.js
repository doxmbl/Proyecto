/* Menú pequeño siempre a mano. Se cierra con Escape, al elegir o al tocar fuera. */
import { estaPausado, ponerPausa } from './estado.js';

export function iniciarMenu() {
  const barra = document.querySelector('.barra');
  const boton = document.querySelector('.menu-boton');
  const menu = document.getElementById('menu');
  const pausa = document.querySelector('.pausa');

  const abrir = (si) => {
    menu.hidden = !si;
    boton.setAttribute('aria-expanded', String(si));
  };
  barra.classList.add('menu-listo');
  boton.hidden = false;
  abrir(false);

  boton.addEventListener('click', () => abrir(menu.hidden));
  menu.addEventListener('click', (evento) => {
    if (evento.target.closest('a')) abrir(false);
  });
  document.addEventListener('click', (evento) => {
    if (!menu.hidden && !menu.contains(evento.target) && !boton.contains(evento.target)) abrir(false);
  });
  document.addEventListener('keydown', (evento) => {
    if ((evento.key === 'Escape' || evento.key === 'Esc') && !menu.hidden) {
      abrir(false);
      boton.focus();
    }
  });
  /* Al salir del menú con el tabulador, se cierra solo. */
  barra.addEventListener('focusout', (evento) => {
    if (evento.relatedTarget && !barra.contains(evento.relatedTarget)) abrir(false);
  });

  pausa.setAttribute('aria-pressed', String(estaPausado()));
  pausa.addEventListener('click', () => {
    ponerPausa(!estaPausado());
    pausa.setAttribute('aria-pressed', String(estaPausado()));
  });
}
