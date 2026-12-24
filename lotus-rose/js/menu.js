/* Menú pequeño siempre a mano. Se cierra con Escape, al elegir o al tocar fuera. */
import { estaPausado, ponerPausa, movimientoReducido, darVida, alCambiarMovimiento } from './estado.js';
import { ponerSonido } from './sonido.js';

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

/*
  Con las animaciones reducidas en el equipo el valle está quieto. Se dice, y se ofrece despertarlo:
  muchas veces es el ahorro de batería y no una preferencia de quien visita.
*/
export function iniciarDespertar() {
  const avisos = Array.from(document.querySelectorAll('[data-despertar]'));
  const revisar = () => avisos.forEach((aviso) => { aviso.hidden = !movimientoReducido(); });
  avisos.forEach((aviso) => aviso.querySelector('button').addEventListener('click', darVida));
  alCambiarMovimiento(revisar);
  revisar();
}

/*
  El botón de flor. La música está apagada al entrar, siempre: ni el audio ni su módulo existen
  hasta el primer toque. Con musica: false en contenido.js el botón no aparece.
*/
export function iniciarMusica(disponible) {
  const boton = document.querySelector('.musica');
  const Contexto = window.AudioContext || window.webkitAudioContext;
  if (!boton || !disponible || !Contexto) return;
  const estado = boton.querySelector('.musica__estado');
  let contexto = null;
  let modulo = null;
  let encendida = false;
  const marcar = (si) => {
    encendida = si;
    boton.setAttribute('aria-pressed', String(si));
    estado.textContent = si ? 'encendida' : 'apagada';
  };
  marcar(false);
  boton.hidden = false;
  boton.addEventListener('click', () => {
    /* Dentro del propio toque: en iPhone el audio solo arranca así. */
    try {
      contexto = contexto || new Contexto();
    } catch (error) {
      console.info('Sin música:', error && error.message); // el botón se queda en "apagada"
      return;
    }
    marcar(!encendida);
    if (encendida) contexto.resume().catch(() => {});
    modulo = modulo || import('./musica.js').then(({ crearMusica }) => crearMusica(contexto));
    modulo.then((musica) => {
      ponerSonido(musica);
      musica.poner(encendida);
    }).catch((error) => {
      console.info('Sin música:', error && error.message);
      modulo = null;
      marcar(false);
    });
  });
}
