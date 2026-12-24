/* Estado compartido: movimiento (preferencia del sistema o botón), pestaña oculta, hora y viento. */

const CLAVE = 'lotus-pausa';
const consulta = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const oyentes = [];
let pausado = leerPausa();
let hora = 0;
let enRafaga = false;
let sinExtras = false;
const oyentesExtras = [];

function leerPausa() {
  try {
    return window.localStorage.getItem(CLAVE) === '1';
  } catch (error) {
    return false; // navegación privada o almacenamiento bloqueado
  }
}

export const movimientoReducido = () => Boolean(consulta && consulta.matches);
export const estaPausado = () => pausado;
export const quieto = () => pausado || movimientoReducido();

/* La hora del día (0 a 1) que marca el scroll: la escribe el cielo y la lee la escena 3D. */
export const horaActual = () => hora;
export function ponerHora(t) {
  hora = t;
}

/* Un solo viento para todo, con su ráfaga. `s` son segundos. */
export const viento = (s) => 0.5 + 0.22 * Math.sin(s * 0.37) + 0.12 * Math.sin(s * 1.13) + (enRafaga ? 0.7 : 0);

/* Devuelve cómo dejar de escuchar: el 3D se desmonta y no debe quedar retenido. */
export function alCambiarMovimiento(oyente) {
  oyentes.push(oyente);
  return () => {
    const i = oyentes.indexOf(oyente);
    if (i >= 0) oyentes.splice(i, 1);
  };
}

function aplicar() {
  document.documentElement.classList.toggle('quieto', quieto());
  oyentes.slice().forEach((oyente) => oyente(quieto()));
}

export function ponerPausa(valor) {
  pausado = Boolean(valor);
  try {
    window.localStorage.setItem(CLAVE, pausado ? '1' : '0');
  } catch (error) {
    /* sin almacenamiento, la pausa dura lo que dure la visita */
  }
  aplicar();
}

/*
  Con los fotogramas bajos, los adornos que siguen al visitante (mariposas, abejas, polen) son lo
  primero que se quita. No vuelven en esa visita.
*/
export const hayExtras = () => !sinExtras;
export function quitarExtras() {
  if (sinExtras) return;
  sinExtras = true;
  oyentesExtras.splice(0).forEach((oyente) => oyente());
}
export function alQuitarExtras(oyente) {
  oyentesExtras.push(oyente);
}

/* Una ráfaga suave cada 8 a 12 s; el CSS decide quién se mueve más. */
function rafagas() {
  window.setTimeout(() => {
    if (!quieto() && !document.hidden) {
      enRafaga = true;
      document.documentElement.classList.add('rafaga');
      window.setTimeout(() => {
        enRafaga = false;
        document.documentElement.classList.remove('rafaga');
      }, 2600);
    }
    rafagas();
  }, 8000 + Math.random() * 4000);
}

export function iniciarEstado() {
  if (consulta) {
    if (consulta.addEventListener) consulta.addEventListener('change', aplicar);
    else if (consulta.addListener) consulta.addListener(aplicar);
  }
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('oculta', document.hidden);
  });
  aplicar();
  rafagas();
}
