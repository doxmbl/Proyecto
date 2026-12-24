/* Entrada: valida el contenido, pinta cada sección y mueve la hora del día con el scroll. */
import { normalizar } from './datos.js';
import { el } from './dom.js';
import { colorEn, puntosDe, tEn, CAPAS, INSTANTES } from './dia.js';
import { iniciarEstado, quieto, alCambiarMovimiento, ponerHora } from './estado.js';
import { iniciarMenu, iniciarMusica } from './menu.js';
import { iniciarHabilidad } from './habilidad.js';
import { iniciarArboles } from './arboles.js';
import { iniciarMariposas } from './mariposas.js';
import { pintarLago } from './secciones/lago.js';
import { pintarDonadores } from './secciones/donadores.js';
import { pintarVideos } from './secciones/videos.js';
import { pintarDirecto } from './secciones/directo.js';
import { pintarRedes } from './secciones/redes.js';
import { iniciarTresD, iniciarCaballo3D } from './3d/arranque.js';
import { montarCaballos } from './caballo/silueta.js';
import { iniciarRecorrido } from './caballo/recorrido.js';

function iniciarCielo() {
  const cielo = document.querySelector('.cielo');
  const barra = document.querySelector('.barra');
  const secciones = Array.prototype.slice.call(document.querySelectorAll('.lugar'));
  let puntos = [];
  let cajas = [];
  let alto = window.innerHeight;
  let pendiente = false;
  let anterior = '';

  const pintar = () => {
    pendiente = false;
    const y = window.pageYOffset;
    let t = tEn(puntos, y);
    if (quieto()) {
      /* Sin movimiento, el color cambia por sección, no con el dedo. */
      let i = 0;
      cajas.forEach((caja, k) => { if (caja.arriba <= y + alto * 0.5) i = k; });
      t = INSTANTES[i];
    }
    ponerHora(t);
    const colores = colorEn(t);
    const firma = CAPAS.map((capa) => colores[capa]).join();
    if (firma !== anterior) {
      anterior = firma;
      CAPAS.forEach((capa) => cielo.style.setProperty(`--${capa}`, colores[capa]));
      cielo.setAttribute('data-t', t.toFixed(3));
    }
    barra.classList.toggle('barra--portada', y < alto * 0.45);
  };
  const pedir = () => {
    if (pendiente) return;
    pendiente = true;
    window.requestAnimationFrame(pintar);
  };
  const medir = () => {
    alto = window.innerHeight;
    cajas = secciones.map((s) => ({ arriba: s.getBoundingClientRect().top + window.pageYOffset, altura: s.offsetHeight }));
    puntos = puntosDe(cajas, alto, Math.max(1, document.documentElement.scrollHeight - alto));
    pedir();
  };

  document.documentElement.classList.add('con-cielo');
  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', medir);
  /* B crece con "Ver más": hay que volver a medir. */
  if (window.ResizeObserver) new window.ResizeObserver(medir).observe(document.getElementById('contenido'));
  else {
    window.addEventListener('load', medir);
    document.addEventListener('click', () => window.setTimeout(medir, 50));
  }
  alCambiarMovimiento(pedir);
  medir();
  pintar();
}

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

const datos = normalizar(window.CONTENIDO);
iniciarEstado();
intentar(iniciarMenu);
intentar(() => iniciarMusica(datos.musica));
intentar(iniciarHabilidad);
[pintarLago, pintarDonadores, pintarVideos, pintarDirecto, pintarRedes].forEach((pintar) => intentar(() => pintar(datos)));
const caballos = intentar(montarCaballos);
const anotar = intentar(() => revisar(datos.avisos)) || (() => {});
intentar(iniciarCielo);
/* Después del cielo: necesita la página ya medida. */
intentar(() => iniciarRecorrido(caballos));
intentar(iniciarMariposas);
intentar(iniciarArboles);
/* Lo último: la escena 3D llega cuando la base ya se ve. */
intentar(iniciarTresD);
intentar(() => iniciarCaballo3D(datos.caballo3D, anotar));
