/*
  Decide si toca cargar el 3D. No importa three: eso solo pasa aquí dentro, con import(),
  cuando la base ya está a la vista y el equipo puede con ello.
*/
import { calidadForzada } from './calidad.js';
import { quieto, movimientoReducido, alCambiarMovimiento } from '../estado.js';

function hayWebGL2() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return false;
    const soltar = gl.getExtension('WEBGL_lose_context');
    if (soltar) soltar.loseContext();
    return true;
  } catch (error) {
    return false;
  }
}

const ahorroDeDatos = () => Boolean(window.navigator.connection && window.navigator.connection.saveData);

/* Después de cargar la página y en un momento libre. */
function cuandoLibre(tarea) {
  const enCola = () => {
    if (window.requestIdleCallback) window.requestIdleCallback(tarea, { timeout: 1500 });
    else window.setTimeout(tarea, 250);
  };
  if (document.readyState === 'complete') enCola();
  else window.addEventListener('load', enCola, { once: true });
}

/*
  El modelo del caballo, solo con caballo3D: true. Si no, no se pide nada. `anotar` recibe la
  explicación cuando no se puede usar: la silueta dibujada se queda y la visita no lo nota.
*/
export function iniciarCaballo3D(activo, anotar) {
  if (!activo || calidadForzada(window.location.search) === 'base') return;
  let pedido = false;
  const montar = () => {
    if (pedido || quieto() || ahorroDeDatos() || !hayWebGL2()) return;
    pedido = true; // si falla no se reintenta
    import('./caballo-glb.js')
      .then(({ ponerModelo }) => ponerModelo())
      .catch((error) => {
        console.info('Caballo sin modelo 3D:', error && error.message);
        anotar(`caballo3D está en true, pero no se pudo usar modelos/caballo.glb: ${error && error.message}. Se ve el caballo dibujado.`);
      });
  };
  alCambiarMovimiento((parado) => {
    if (!parado) cuandoLibre(montar);
  });
  cuandoLibre(montar);
}

export function iniciarTresD() {
  const forzada = calidadForzada(window.location.search);
  if (forzada === 'base') return;
  let motor = null;
  let ocupado = false;

  const montar = () => {
    if (motor || ocupado || quieto() || ahorroDeDatos()) return;
    if (!hayWebGL2()) return;
    ocupado = true; // si falla se queda así: no se reintenta
    import('./motor.js')
      .then(({ crearMotor }) => crearMotor({ forzada }))
      .then((creado) => {
        motor = creado;
        ocupado = false;
        /* La preferencia cambió mientras cargaba: se desmonta y se podrá volver a montar. */
        if (movimientoReducido()) {
          motor.destruir();
          motor = null;
        }
      })
      .catch((error) => {
        /* La base ya es la versión final: no es un error para quien visita. */
        console.info('Sin 3D:', error && error.message);
      });
  };

  alCambiarMovimiento((parado) => {
    /* Con "movimiento reducido" del sistema la base es la versión final. */
    if (motor && movimientoReducido() && !motor.rendido()) {
      motor.destruir();
      motor = null;
    } else if (!parado) cuandoLibre(montar);
  });
  cuandoLibre(montar);
}
