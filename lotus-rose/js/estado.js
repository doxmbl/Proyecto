/* Estado compartido: movimiento (preferencia del sistema o botón), pestaña oculta y adornos. */

const CLAVE = 'lotus-pausa';
const CLAVE_VIDA = 'lotus-vida';
const consulta = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
const oyentes = [];
let pausado = leer(CLAVE);
/* El visitante pidió movimiento aquí aunque su equipo lo reduzca (a veces es solo el ahorro de batería). */
let conVida = leer(CLAVE_VIDA);
let sinExtras = false;
const oyentesExtras = [];

function leer(clave) {
  try {
    return window.localStorage.getItem(clave) === '1';
  } catch (error) {
    return false; // navegación privada o almacenamiento bloqueado
  }
}

export const movimientoReducido = () => Boolean(consulta && consulta.matches && !conVida);
export const estaPausado = () => pausado;
export const quieto = () => pausado || movimientoReducido();

/* Devuelve cómo dejar de escuchar: el modelo 3D del caballo se puede desmontar. */
export function alCambiarMovimiento(oyente) {
  oyentes.push(oyente);
  return () => {
    const i = oyentes.indexOf(oyente);
    if (i >= 0) oyentes.splice(i, 1);
  };
}

function aplicar() {
  document.documentElement.classList.toggle('quieto', quieto());
  document.documentElement.classList.toggle('con-vida', conVida);
  oyentes.slice().forEach((oyente) => oyente(quieto()));
}

export function darVida() {
  conVida = true;
  pausado = false;
  try {
    window.localStorage.setItem(CLAVE_VIDA, '1');
    window.localStorage.setItem(CLAVE, '0');
  } catch (error) {
    /* sin almacenamiento, dura lo que dure la visita */
  }
  aplicar();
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
  document.documentElement.classList.add('ligero');
  oyentesExtras.splice(0).forEach((oyente) => oyente());
}
export function alQuitarExtras(oyente) {
  oyentesExtras.push(oyente);
}

/* En pantallas pequeñas se empieza ya con la versión ligera del movimiento (css/movimiento.css). */
export const esLigero = () => sinExtras || window.innerWidth < 768;

export function iniciarEstado() {
  document.documentElement.classList.toggle('ligero', esLigero());
  if (consulta) {
    if (consulta.addEventListener) consulta.addEventListener('change', aplicar);
    else if (consulta.addListener) consulta.addListener(aplicar);
  }
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('oculta', document.hidden);
  });
  aplicar();
}
