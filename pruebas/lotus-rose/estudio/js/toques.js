/*
  Toques y cursor sobre el paisaje. Un toque solo cuenta si no es sobre un control ni una tarjeta,
  si el dedo no se arrastró (bajar la página no es tocar) y si el movimiento está permitido.
  Todo es pasivo: nunca frena el desplazamiento ni cancela un enlace.
*/
import { quieto } from './estado.js';

/*
  Lo que responde por sí mismo (o lo parece, como un botón de EJEMPLO): ahí el toque no es para el
  paisaje. Solo tarjetas y mandos: sus cajas contenedoras van de lado a lado y lo taparían.
*/
export const CONTROLES = 'a, button, .sin-enlace, input, select, textarea, label, summary, iframe, .farol, .puesto, .capullos svg, .marco, .pantalla__hueco, .turno';
const ARRASTRE = 12; // px

/* El caballo no recoge toques, pero quien lo toca no quería sacudir lo que tiene detrás. */
function sobreElCaballo(seccion, x, y) {
  const caballo = seccion.querySelector('[data-caballo]');
  if (!caballo) return false;
  const r = caballo.getBoundingClientRect();
  return x > r.left + r.width * 0.1 && x < r.right - r.width * 0.1 && y > r.top + r.height * 0.05 && y < r.bottom;
}

/*
  `toque(x, y)` y `pasar(x, y)` reciben píxeles de `ancla`. `pasar` dice si ahí hay algo que
  responde (cursor de mano). Devuelve la función que quita los oyentes.
*/
export function escucharToques(seccion, ancla, { toque, pasar }) {
  let abajo = null;
  const sitio = (e) => {
    const r = ancla.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const libre = (e) => !quieto() && !e.target.closest(CONTROLES) && !sobreElCaballo(seccion, e.clientX, e.clientY);
  const oyentes = {
    /* Con el dedo, desplazar nunca llega a ser un clic: esto es para los arrastres del ratón. */
    mousedown(e) { abajo = { x: e.clientX, y: e.clientY }; },
    click(e) {
      const arrastre = abajo && e.detail > 0 && Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > ARRASTRE;
      abajo = null;
      if (!arrastre && libre(e)) toque(...sitio(e));
    },
    pointermove(e) {
      if (!pasar || e.pointerType !== 'mouse') return;
      seccion.style.cursor = libre(e) && pasar(...sitio(e)) ? 'pointer' : '';
    },
    pointerleave() { seccion.style.cursor = ''; },
  };
  Object.entries(oyentes).forEach(([tipo, oyente]) => seccion.addEventListener(tipo, oyente, { passive: true }));
  return () => {
    Object.entries(oyentes).forEach(([tipo, oyente]) => seccion.removeEventListener(tipo, oyente, { passive: true }));
    seccion.style.cursor = '';
  };
}
