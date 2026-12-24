/*
  Un solo requestAnimationFrame para lo que se mueve fuera de la escena 3D (caballo y mariposas).
  Cada tarea recibe (ahora, segundos desde el anterior) y devuelve true si quiere otro fotograma.
  Sin tareas, no se pide nada. Si los fotogramas van lentos, se quitan los adornos.
*/
import { crearMonitor, calidadForzada } from './3d/calidad.js';
import { quitarExtras } from './estado.js';

const tareas = new Set();
const monitor = calidadForzada(window.location.search) ? null : crearMonitor({ alBajar: quitarExtras });
/* Un hueco así es un parón suelto (montar una escena, volver a la pestaña), no ir lento. */
const PARON = 250; // ms
let pedido = 0;
let antes = 0;

function cuadro(ahora) {
  pedido = 0;
  const ms = antes ? ahora - antes : 16;
  antes = ahora;
  tareas.forEach((tarea) => {
    let sigue = false;
    try {
      sigue = tarea(ahora, Math.min(0.1, Math.max(0, ms / 1000))) === true;
    } catch (error) {
      console.error(error); // una tarea con problemas no detiene a las demás
    }
    if (!sigue) tareas.delete(tarea);
  });
  if (monitor && ms > PARON) monitor.reiniciar();
  else if (monitor) monitor.cuadro(ms);
  if (tareas.size) pedir();
  else antes = 0;
}

function pedir() {
  if (!pedido) pedido = window.requestAnimationFrame(cuadro);
}

export function animar(tarea) {
  if (!antes && !pedido && monitor) monitor.reiniciar();
  tareas.add(tarea);
  pedir();
}

export function detener(tarea) {
  tareas.delete(tarea);
}
