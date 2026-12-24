/*
  Decide si toca cargar el 3D. No importa three: eso solo pasa aquí dentro, con import(),
  cuando la base ya está a la vista y el equipo puede con ello.
*/
import { calidadForzada } from './calidad.js';
import { quieto, movimientoReducido, alCambiarMovimiento } from '../estado.js';
import { TRAMOS } from '../dia.js';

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

/* Los cinco climas, de arriba abajo. Cada módulo exporta su MONTAJE y su fábrica. */
const CLIMAS = [
  { clave: 'lago', seccion: '#inicio', fabrica: 'crearLago', cargar: () => import('./lago.js') },
  { clave: 'cerezos', seccion: '#donadores', fabrica: 'crearCerezos', cargar: () => import('./clima-b.js') },
  { clave: 'glicinas', seccion: '#videos', fabrica: 'crearGlicinas', cargar: () => import('./clima-c.js') },
  { clave: 'colinas', seccion: '#directo', fabrica: 'crearColinas', cargar: () => import('./clima-d.js') },
  { clave: 'arbol', seccion: '#redes', fabrica: 'crearArbol', cargar: () => import('./clima-e.js') },
];
/* En pantallas de distancia: cuándo se monta un clima y cuándo se suelta. */
const CERCA = 0.4;
const LEJOS = 1.4;

function distancia(selector) {
  const r = document.querySelector(selector).getBoundingClientRect();
  return Math.max(0, r.top - window.innerHeight, -r.bottom) / window.innerHeight;
}

export function iniciarTresD() {
  const forzada = calidadForzada(window.location.search);
  if (forzada === 'base') return;
  let pedidoDeMotor = null;
  let motor = null;
  let webgl = null; // se pregunta una sola vez: cada prueba gasta un contexto
  let listo = false; // nada se pide antes de que la página haya cargado
  let pedido = 0;
  const pidiendo = new Set();
  const fallidos = new Set(); // lo que falló se queda en la base: no se reintenta
  const vistos = new Set();

  function soltarMotor() {
    if (motor) motor.destruir();
    motor = null;
    pedidoDeMotor = null;
  }

  function cargarMotor() {
    pedidoDeMotor = pedidoDeMotor || import('./motor.js').then(({ crearMotor }) => {
      motor = crearMotor({ forzada });
      return motor;
    });
    return pedidoDeMotor;
  }

  function montar(clima, indice) {
    const { clave, fabrica, cargar } = clima;
    if (pidiendo.has(clave) || fallidos.has(clave) || (motor && motor.tiene(clave))) return;
    pidiendo.add(clave);
    Promise.all([cargarMotor(), cargar()])
      .then(([creado, modulo]) => {
        /* Con un salto por el menú se pasa de largo: no se construye lo que ya quedó lejos. */
        if (distancia(clima.seccion) > LEJOS) return null;
        return creado.montar(clave, modulo[fabrica], modulo.MONTAJE, TRAMOS[indice], vistos.has(clave));
      })
      .then(() => {
        pidiendo.delete(clave);
        if (motor && motor.tiene(clave)) vistos.add(clave);
        /* Pudo llegar cuando ya se estaba lejos: se revisa otra vez. */
        pedirRevision();
        /* La preferencia cambió mientras cargaba: se desmonta y se podrá volver a montar. */
        if (movimientoReducido() && motor && !motor.rendido()) soltarMotor();
      })
      .catch((error) => {
        pidiendo.delete(clave);
        fallidos.add(clave);
        /* La base ya es la versión final: no es un error para quien visita. */
        console.info('Sin 3D:', error && error.message);
      });
  }

  /* Monta los climas que se acercan y suelta los que quedan lejos. En pausa no se toca nada. */
  function revisar() {
    pedido = 0;
    if (!listo || quieto() || ahorroDeDatos() || (motor && motor.rendido())) return;
    if (webgl === null) webgl = hayWebGL2();
    if (!webgl) return;
    CLIMAS.forEach((clima, indice) => {
      const lejos = distancia(clima.seccion);
      if (lejos < CERCA) montar(clima, indice);
      else if (lejos > LEJOS && motor) motor.desmontar(clima.clave);
    });
  }
  const pedirRevision = () => {
    if (!pedido) pedido = window.requestAnimationFrame(revisar);
  };
  const empezar = () => {
    listo = true;
    revisar();
  };

  window.addEventListener('scroll', pedirRevision, { passive: true });
  window.addEventListener('resize', pedirRevision);
  alCambiarMovimiento((parado) => {
    /* Con "movimiento reducido" del sistema la base es la versión final. */
    if (motor && movimientoReducido() && !motor.rendido()) soltarMotor();
    else if (!parado) cuandoLibre(empezar);
  });
  cuandoLibre(empezar);
}
