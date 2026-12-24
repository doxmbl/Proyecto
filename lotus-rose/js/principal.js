/* Entrada: valida el contenido, pinta cada sección y pone en marcha el valle. */
import { normalizar } from './datos.js';
import { el } from './dom.js';
import { iniciarEstado, quieto, alCambiarMovimiento } from './estado.js';
import { iniciarBucle } from './bucle.js';
import { iniciarLugares, lugarActual } from './lugares.js';
import { iniciarAire, estallido, ondear, destello } from './aire.js';
import { crearCorcel } from './caballo/corcel.js';
import { iniciarArboles } from './arboles.js';
import { iniciarVida } from './vida.js';
import { iniciarLoto } from './loto.js';
import { iniciarToques } from './toques.js';
import { iniciarMenu, iniciarMusica, iniciarDespertar } from './menu.js';
import { iniciarHabilidad } from './habilidad.js';
import { iniciarMariposas } from './mariposas.js';
import { pintarLago } from './secciones/lago.js';
import { pintarDonadores } from './secciones/donadores.js';
import { pintarVideos } from './secciones/videos.js';
import { pintarDirecto } from './secciones/directo.js';
import { pintarRedes } from './secciones/redes.js';

/*
  Lista de datos que no se entendieron, solo al abrir la página con ?revisar=1. Devuelve cómo
  añadir un aviso que llegue más tarde.
*/
function revisar(avisos) {
  if (!/[?&]revisar=1(&|$)/.test(window.location.search)) return () => {};
  const titulo = el('p', { texto: avisos.length ? 'Revisa esto en contenido.js:' : 'No se encontraron datos mal escritos en contenido.js.' });
  const lista = el('ul', {}, avisos.map((aviso) => el('li', { texto: aviso })));
  const main = document.getElementById('contenido');
  main.parentNode.insertBefore(el('aside', { clase: 'revision', 'aria-label': 'Revisión de contenido.js' }, [titulo, lista]), main);
  return (aviso) => {
    titulo.textContent = 'Revisa esto en contenido.js:';
    lista.appendChild(el('li', { texto: aviso }));
  };
}

function intentar(paso) {
  try {
    return paso();
  } catch (error) {
    console.error(error); // una sección con problemas no apaga las demás
  }
}

/*
  El modelo 3D del caballo, solo con caballo3D: true. Si no, no se pide nada. `anotar` recibe la
  explicación cuando no se puede usar: el caballo dibujado se queda y la visita no lo nota.
*/
function iniciarCaballo3D(activo, anotar) {
  if (!activo) return;
  let pedido = false;
  const montar = () => {
    const ahorro = window.navigator.connection && window.navigator.connection.saveData;
    if (pedido || quieto() || ahorro) return;
    pedido = true; // si falla no se reintenta
    import('./caballo/modelo.js').then(({ ponerModelo }) => ponerModelo()).catch((error) => {
      console.info('Caballo sin modelo 3D:', error && error.message);
      anotar(`caballo3D está en true, pero no se pudo usar modelos/caballo.glb: ${error && error.message}. Se ve el caballo dibujado.`);
    });
  };
  const cuandoLibre = () => window.setTimeout(montar, 400);
  alCambiarMovimiento((parado) => { if (!parado) cuandoLibre(); });
  if (document.readyState === 'complete') cuandoLibre();
  else window.addEventListener('load', cuandoLibre, { once: true });
}

/* Lo que responde el suelo de cada lugar cuando no se toca nada en particular. */
const SUELO = [['cerezo', 'luz'], ['hierba', 'cerezo', 'cerezo'], ['glicina', 'polen', 'hierba'], ['jacaranda', 'flamboyan', 'hierba'], ['luz', 'noche', 'luz']];
function tocarSuelo(x, y) {
  if (quieto()) { destello(x, y); return; }
  const { indice } = lugarActual();
  if (indice === 0 && y > window.innerHeight * 0.17) ondear(x, y, 64);
  estallido(SUELO[indice], x, y, 9, 0.6);
}
/* Un farol tocado se enciende por dentro y suelta pétalos. */
function tocarFarol(farol, x, y) {
  farol.classList.add('farol--encendido');
  if (quieto()) destello(x, y);
  else estallido(['luz', 'cerezo'], x, y, 10, 0.6);
}

const datos = normalizar(window.CONTENIDO);
iniciarEstado();
intentar(iniciarMenu);
intentar(() => iniciarMusica(datos.musica));
intentar(iniciarDespertar);
intentar(iniciarHabilidad);
[pintarLago, pintarDonadores, pintarVideos, pintarDirecto, pintarRedes].forEach((pintar) => intentar(() => pintar(datos)));
const anotar = intentar(() => revisar(datos.avisos)) || (() => {});
const animales = intentar(iniciarVida);
intentar(iniciarLugares);
intentar(iniciarAire);
const caballo = intentar(crearCorcel);
intentar(iniciarMariposas);
intentar(() => {
  const loto = iniciarLoto(datos.loto.mensaje);
  const arboles = iniciarArboles(loto.entregar);
  loto.alMarcar(arboles.marcar);
  iniciarToques({ caballo, animales, arboles, suelo: tocarSuelo, farol: tocarFarol });
});
intentar(iniciarBucle);
intentar(() => iniciarCaballo3D(datos.caballo3D, anotar));
