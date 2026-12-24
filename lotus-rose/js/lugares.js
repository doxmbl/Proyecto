/*
  Los cinco lugares: dónde empieza cada uno, cuál se está mirando, y todo lo que va con el
  desplazamiento (el cielo, los planos a distinta hondura y la vereda). Las medidas se toman al
  cargar y cuando algo cambia de tamaño; en cada fotograma solo se escriben transform y opacity.
*/
import { colorEn, puntosDe, tEn, CAPAS, INSTANTES } from './dia.js';
import { quieto, alCambiarMovimiento, alQuitarExtras, esLigero } from './estado.js';
import { enCadaPulso, pulso } from './bucle.js';

const FIRMAS = [0, 0.48, 0.82, 1]; // a qué altura de la pantalla va cada color del cielo
const LOSA = 512; // ancho de la losa de la vereda, en css

export const lugares = Array.from(document.querySelectorAll('.lugar')).map((seccion, indice) => ({
  seccion,
  indice,
  arriba: 0,
  altura: 0,
  vivo: false,
  cerca: null,
  asentado: false,
  alba: null,
  planos: Array.from(seccion.querySelectorAll('.plano')).map((nodo) => ({
    nodo, hondo: Number(nodo.dataset.hondo) || 0, zoom: Number(nodo.dataset.zoom) || 0, puesto: '',
  })),
}));
const oyentes = [];
export const alMedir = (oyente) => oyentes.push(oyente);

/* El lugar que ocupa el centro de la pantalla (o el último por el que se pasó). */
export function lugarActual(y = window.pageYOffset) {
  const medio = y + pulso.alto * 0.55;
  let actual = lugares[0];
  lugares.forEach((l) => { if (l.arriba <= medio) actual = l; });
  return actual;
}

/* Cuánto se ha recorrido un lugar: 0 al llegar arriba, 1 al terminarlo. */
export const avance = (lugar, y) => (y - lugar.arriba) / Math.max(1, lugar.altura - pulso.alto);

const acotar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export function iniciarLugares() {
  const cielo = document.querySelector('.cielo');
  const avisoAbajo = document.querySelector('.despertar--vereda');
  const barra = document.querySelector('.barra');
  const vereda = document.querySelector('.vereda');
  const suelos = Array.from(vereda.querySelectorAll('.vereda__lugar')).map((nodo) => ({ nodo, losa: nodo.firstElementChild, visto: 0 }));
  let puntos = [];
  let firma = '';
  let alto = '';
  let viaje = 0; // cuánto ha pasado el suelo bajo los cascos
  let viento = 0;
  let portada = null;
  let fuera = null;
  let movil = true;
  let densidad = 1;

  function pintarCielo(y) {
    let t = tEn(puntos, y);
    if (quieto()) t = INSTANTES[lugarActual(y).indice]; // sin movimiento, un color fijo por lugar
    /* De centésima en centésima: el salto de color no se nota y el cielo se repinta pocas veces. */
    const nueva = t.toFixed(2);
    if (nueva === firma) return;
    firma = nueva;
    const colores = colorEn(Number(nueva));
    cielo.style.backgroundImage = `linear-gradient(${CAPAS.slice(0, 4).map((capa, i) => `${colores[capa]} ${FIRMAS[i] * 100}%`).join(', ')})`;
    alto = `linear-gradient(${colores[CAPAS[0]]} 22%, transparent)`;
    cielo.setAttribute('data-t', nueva);
  }

  function pintarVereda(y) {
    /* Aparece cuando la portada ya se está yendo. */
    const entrada = quieto() ? Number(y > pulso.alto * 0.28) : acotar((y / pulso.alto - 0.1) / 0.24);
    const nuevaFuera = entrada < 0.5;
    if (nuevaFuera !== fuera) {
      fuera = nuevaFuera;
      vereda.classList.toggle('vereda--fuera', fuera);
    }
    vereda.style.transform = entrada < 1 ? `translate3d(0, ${((1 - entrada) * 100).toFixed(1)}%, 0)` : 'none';
    /* Las losas de dos lugares se funden en el tramo que los une. */
    const medio = y + pulso.alto * 0.8;
    suelos.forEach((s, i) => {
      /* Cada suelo se pide cuando el lugar anterior ya está cerca. */
      if (!s.pedido && y > lugares[i].arriba - pulso.alto * 2.2) {
        s.pedido = true;
        s.nodo.classList.add('vereda__lugar--lista');
      }
      const desde = lugares[i].arriba;
      const hasta = lugares[i + 1] ? lugares[i + 1].arriba : Infinity;
      const entra = i ? acotar((medio - desde) / (pulso.alto * 0.3) + 1) : 1;
      const cubierto = lugares[i + 1] ? acotar((medio - hasta) / (pulso.alto * 0.3) + 1) : 0;
      /* La siguiente se pinta encima: esta solo se retira cuando ya está tapada. */
      const visto = cubierto >= 1 ? 0 : entra;
      if (visto !== s.visto) {
        s.nodo.style.opacity = visto.toFixed(3);
        s.nodo.style.visibility = visto ? 'visible' : 'hidden';
        s.visto = visto;
      }
      if (visto) s.losa.style.transform = `translate3d(${-Math.round((((viaje % LOSA) + LOSA) % LOSA) * densidad) / densidad}px, 0, 0)`;
    });
  }

  function pintarPlanos(y) {
    lugares.forEach((lugar) => {
      /* Se pinta un poco antes de llegar; se mueve solo lo que está en pantalla. */
      const falta = Math.max(lugar.arriba - y - pulso.alto, y - lugar.arriba - lugar.altura);
      const cerca = falta < pulso.alto * 0.6;
      if (cerca !== lugar.cerca) {
        lugar.cerca = cerca;
        lugar.seccion.classList.toggle('lejos', !cerca);
      }
      const vivo = falta < -pulso.alto * 0.12;
      if (vivo !== lugar.vivo) {
        lugar.vivo = vivo;
        lugar.seccion.classList.toggle('viva', vivo);
      }
      if (falta > 0) return;
      /*
        La máscara que deshace la escena en el cielo obliga a componerla aparte. Mientras la escena
        llena la pantalla basta con una franja del color del cielo arriba; abajo la tapa la vereda.
      */
      if (lugar.alba) {
        const asentado = y > lugar.arriba && y + pulso.alto < lugar.arriba + lugar.altura;
        if (asentado !== lugar.asentado) {
          lugar.asentado = asentado;
          lugar.seccion.classList.toggle('asentado', asentado);
        }
        if (asentado && lugar.alba.puesto !== alto) {
          lugar.alba.puesto = alto;
          lugar.alba.style.backgroundImage = alto;
        }
      }
      if (quieto()) return;
      const u = acotar(avance(lugar, y), -0.5, 1.5) - 0.5;
      lugar.planos.forEach((p) => {
        /* En el celular el fondo se queda quieto y se funde en una sola capa: menos que componer. */
        if (movil && p.hondo < 0.5 && p.zoom < 0.3) return;
        /* A píxel entero y sin inclinar, copiar una capa cuesta una fracción: en el celular el
           viento empuja los planos de lado; en pantallas grandes, además los inclina. */
        const x = Math.round((-u * p.hondo * 20 - viento * (0.25 + p.hondo) * 9) * densidad) / densidad;
        const dy = Math.round(-u * p.hondo * 30 * densidad) / densidad;
        const escala = p.zoom ? ` scale(${(1 + Math.max(0, u + 0.5) * p.zoom).toFixed(3)})` : '';
        const inclina = movil || !viento ? '' : ` skewX(${(-viento * (0.3 + p.hondo) * 1.5).toFixed(2)}deg)`;
        const nuevo = `translate3d(${x}px, ${dy}px, 0)${inclina}${escala}`;
        if (nuevo === p.puesto) return;
        p.puesto = nuevo;
        p.nodo.style.transform = nuevo;
      });
    });
  }

  function pintar(y) {
    pintarCielo(y);
    pintarPlanos(y);
    pintarVereda(y);
    const enPortada = y < pulso.alto * 0.45;
    if (enPortada !== portada) {
      portada = enPortada;
      barra.classList.toggle('barra--portada', portada);
      avisoAbajo.classList.toggle('vereda-lejos', portada);
    }
  }

  function medir() {
    pulso.ancho = window.innerWidth;
    pulso.alto = window.innerHeight;
    movil = pulso.ancho < 900 || esLigero();
    densidad = window.devicePixelRatio || 1;
    const y = window.pageYOffset;
    lugares.forEach((l) => {
      l.arriba = l.seccion.getBoundingClientRect().top + y;
      l.altura = l.seccion.offsetHeight;
    });
    puntos = puntosDe(lugares, pulso.alto, Math.max(1, document.documentElement.scrollHeight - pulso.alto));
    firma = '';
    oyentes.forEach((oyente) => oyente());
    pintar(y);
  }

  lugares.forEach((l) => {
    const escena = l.seccion.querySelector('.escena');
    if (!escena) return;
    l.alba = document.createElement('div');
    l.alba.className = 'escena__alba';
    escena.appendChild(l.alba);
  });
  alQuitarExtras(() => {
    movil = true;
    lugares.forEach((l) => l.planos.forEach((p) => { p.puesto = ''; p.nodo.style.transform = ''; }));
  });
  document.documentElement.classList.add('con-cielo');
  window.addEventListener('resize', medir);
  /* B crece con "Ver más": hay que volver a medir. */
  if (window.ResizeObserver) new window.ResizeObserver(medir).observe(document.getElementById('contenido'));
  else window.addEventListener('load', medir);

  enCadaPulso(({ y, salto, velocidad, sentido, dt }) => {
    viaje += salto * 0.62;
    /* Bajar deprisa levanta viento: los planos ceden y vuelven a su sitio. */
    const empuje = Math.min(1, velocidad * 0.42) * sentido;
    viento += (empuje - viento) * (1 - Math.exp(-dt / 0.22));
    if (Math.abs(viento) < 0.002) viento = 0;
    pintar(y);
  });
  /* El caballo también puede andar parado el visitante: entonces el suelo no se mueve, se mueve él. */
  window.addEventListener('scroll', () => { if (quieto()) pintar(window.pageYOffset); }, { passive: true });
  alCambiarMovimiento((parado) => {
    lugares.forEach((l) => l.planos.forEach((p) => { p.puesto = ''; if (parado) p.nodo.style.transform = ''; }));
    firma = '';
    pintar(window.pageYOffset);
  });
  medir();
}
