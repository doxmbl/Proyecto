/*
  Rango de un donador según su monto, y su insignia: la misma flor abriéndose, cada vez más llena.
  Se distinguen por la silueta y por el nombre escrito al lado, no solo por el color.
*/
import { svg } from './dom.js';

/* `rangos` llega ordenado de menor a mayor. */
export function rangoDe(monto, rangos) {
  let actual = null;
  for (const rango of rangos) {
    if (monto >= rango.desde) actual = rango;
  }
  return actual;
}

export const FLORES = ['brote', 'capullo', 'flor', 'loto-dorado', 'loto-eterno'];

/* La flor se reconoce por el nombre; un nombre propio toma la de su lugar en la lista. */
export function florDe(rango, rangos) {
  const nombre = rango.nombre.toLowerCase().trim().replace(/\s+/g, '-');
  if (FLORES.indexOf(nombre) >= 0) return nombre;
  return FLORES[Math.min(FLORES.length - 1, Math.max(0, rangos.indexOf(rango)))];
}

const VINO = '#9A2F5C';
const HOJA = '#4F7A5A';
const ORO = '#A87A24';

const trazo = (d, fill, stroke = VINO, ancho = 1.4, mas = {}) =>
  svg('path', Object.assign({ d, fill, stroke, 'stroke-width': ancho, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, mas));
const punto = (cx, cy, r, fill, stroke, ancho = 1) => svg('circle', { cx, cy, r, fill, stroke, 'stroke-width': ancho });
/* El mismo pétalo repetido alrededor de (cx, cy). */
const corona = (angulos, cx, cy, hacer) => angulos.map((a) => hacer({ transform: `rotate(${a} ${cx} ${cy})` }));

const DIBUJOS = {
  /* Dos hojas y un tallo: todavía sin flor. */
  brote: () => [
    trazo('M20 37C20 30 20 25 20 19', 'none', HOJA, 2.6),
    trazo('M20 26C11 27 4 21 3 12C12 11 19 16 20 26Z', '#BFDDBE', HOJA, 1.6),
    trazo('M20 21C20 11 27 5 37 5C37 15 30 21 20 21Z', '#A9CFA8', HOJA, 1.6),
    trazo('M20 24L8 15M20 20L32 10', 'none', HOJA, 1),
  ],
  /* Cerrado: una gota con sus sépalos. */
  capullo: () => [
    trazo('M20 33V39', 'none', HOJA, 2.6),
    trazo('M20 3C29 12 33 19 31 25C29 31 25 33 20 33C15 33 11 31 9 25C7 19 11 12 20 3Z', '#F4A6C0'),
    trazo('M20 4C14 14 14 24 20 32C26 24 26 14 20 4Z', '#FBCBDA', VINO, 1),
    trazo('M8 24C10 32 15 36 20 36C25 36 30 32 32 24C28 29 24 30 20 30C16 30 12 29 8 24Z', '#BFDDBE', HOJA, 1.3),
  ],
  /* Abierta de frente: cinco pétalos redondos. */
  flor: () => [
    ...corona([0, 72, 144, 216, 288], 20, 21, (giro) => trazo('M20 21C10 19 8 9 14 5C17 3 19 5 20 7C21 5 23 3 26 5C32 9 30 19 20 21Z', '#F4A6C0', VINO, 1.3, giro)),
    punto(20, 21, 4.6, '#F6DA8E', ORO, 1.3),
  ],
  /* Loto de perfil: siete pétalos con borde dorado. */
  'loto-dorado': () => [
    ...corona([-74, 74, -50, 50, -25, 25, 0], 20, 31, (giro) => trazo('M20 31C13.5 26 13.5 17 20 11C26.5 17 26.5 26 20 31Z', '#FBCBDA', ORO, 1.5, giro)),
    trazo('M7 34Q20 41 33 34Q20 31 7 34Z', '#E8C77E', ORO, 1.3),
  ],
  /* Siete pétalos dobles dentro de un aro. */
  'loto-eterno': () => [
    punto(20, 20, 18.6, '#FFF4D6', ORO, 1.8),
    ...corona([0, 51.4, 102.8, 154.3, 205.7, 257.1, 308.6], 20, 20, (giro) => trazo('M20 20C13 16 14 8 20 3C26 8 27 16 20 20Z', '#B9A2DB', '#6B4A78', 1.1, giro)),
    ...corona([25.7, 77.1, 128.5, 180, 231.4, 282.8, 334.3], 20, 20, (giro) => trazo('M20 20C16 17 16 13 20 9C24 13 24 17 20 20Z', '#F4A6C0', VINO, 1, giro)),
    punto(20, 20, 3.4, '#F6DA8E', ORO, 1.2),
  ],
};

export function insignia(rango, rangos) {
  const flor = florDe(rango, rangos);
  return svg('svg', { clase: 'insignia', viewBox: '0 0 40 40', 'data-flor': flor, 'aria-hidden': 'true', focusable: 'false' }, DIBUJOS[flor]());
}
