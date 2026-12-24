/*
  El pulso de la página: un solo requestAnimationFrame para todo lo que se mueve con JavaScript.
  Cada tarea recibe un `pulso` con lo que casi todas necesitan, leído una vez por fotograma:
  la hora, los segundos desde el anterior, el desplazamiento y su velocidad en pantallas por segundo.
  Se detiene con la pestaña oculta o el movimiento parado.
*/
import { quieto, alCambiarMovimiento, quitarExtras } from './estado.js';

const tareas = [];
export const pulso = { ahora: 0, dt: 0, y: 0, salto: 0, velocidad: 0, sentido: 1, ancho: 0, alto: 0 };
let pedido = 0;
let antes = 0;
/* Si va lento de verdad (media de 3 s por debajo de 40 fps), sobran los adornos. */
let suma = 0;
let cuadros = 0;

export function medirVentana() {
  pulso.ancho = window.innerWidth;
  pulso.alto = window.innerHeight;
}

function leer(ahora) {
  const ms = antes ? ahora - antes : 16;
  antes = ahora;
  const y = window.pageYOffset;
  const salto = y - pulso.y;
  pulso.ahora = ahora;
  pulso.dt = Math.min(0.05, Math.max(0.001, ms / 1000));
  pulso.y = y;
  /* Un salto de pantalla y media de golpe es ir a otro sitio, no bajar. */
  pulso.salto = Math.abs(salto) > pulso.alto * 1.5 ? 0 : salto;
  const v = Math.abs(pulso.salto) / pulso.alto / pulso.dt;
  /* Sube enseguida y baja despacio: el dedo da tirones. */
  pulso.velocidad += (v - pulso.velocidad) * (1 - Math.exp(-pulso.dt / (v > pulso.velocidad ? 0.07 : 0.2)));
  if (pulso.velocidad < 0.004) pulso.velocidad = 0;
  if (pulso.salto) pulso.sentido = pulso.salto > 0 ? 1 : -1;
  if (ms < 250) {
    suma += ms;
    cuadros += 1;
    if (suma > 3000) {
      if ((cuadros * 1000) / suma < 40) quitarExtras();
      suma = 0;
      cuadros = 0;
    }
  }
}

function cuadro(ahora) {
  pedido = 0;
  if (quieto() || document.hidden) {
    antes = 0;
    return;
  }
  leer(ahora);
  tareas.forEach((tarea) => {
    try {
      tarea(pulso);
    } catch (error) {
      console.error(error); // una pieza con problemas no detiene a las demás
    }
  });
  pedido = window.requestAnimationFrame(cuadro);
}

function revisar() {
  if (pedido || quieto() || document.hidden) return;
  antes = 0;
  pulso.y = window.pageYOffset;
  pedido = window.requestAnimationFrame(cuadro);
}

export function enCadaPulso(tarea) {
  tareas.push(tarea);
}

export function iniciarBucle() {
  medirVentana();
  window.addEventListener('resize', medirVentana);
  document.addEventListener('visibilitychange', revisar);
  alCambiarMovimiento(revisar);
  revisar();
}
