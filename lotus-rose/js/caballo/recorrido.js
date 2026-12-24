/*
  El recorrido del caballo, ligado al scroll: reposa al parar, camina si se baja despacio y galopa
  si se baja rápido; al subir se da la vuelta. En el árbol de la noche cruza al galope y se tumba.

  Solo interpola las poses aprobadas (poses.js): aquí no se dibuja nada nuevo.
*/
import { POSES, CICLOS, mezclar, cicloEn, conCabeza } from './poses.js';
import { posar } from './silueta.js';
import { el } from '../dom.js';
import { quieto, alCambiarMovimiento } from '../estado.js';
import { animar, detener } from '../bucle.js';

export const VENTANA = 400; // ms: la velocidad es la media de este tramo, para que no tiemble con el dedo
/* En pantallas por segundo. Sube con un valor y baja con otro menor, para que no parpadee. */
const PASO_SUBE = 0.1;
const PASO_BAJA = 0.03;
const GALOPE_SUBE = 1.4;
const GALOPE_BAJA = 0.9;

export function aireSegun(velocidad, actual) {
  if (velocidad > GALOPE_SUBE || (actual === 'galope' && velocidad > GALOPE_BAJA)) return 'galope';
  if (velocidad > PASO_SUBE || (actual !== 'reposo' && velocidad > PASO_BAJA)) return 'paso';
  return 'reposo';
}

const SUAVE = 0.14; // s: cuánto tarda una pose en dejar paso a otra
const VUELTA = 0.28; // s: media vuelta

const acercar = (valor, meta, dt) => {
  const nuevo = valor + (meta - valor) * (1 - Math.exp(-dt / SUAVE));
  return Math.abs(meta - nuevo) < 0.01 ? meta : nuevo;
};

/* Cuánto hay de cada aire ahora mismo y en qué punto del ciclo va. */
function crearMarcha() {
  const m = { aire: 'reposo', paso: 0, galope: 0, tumbado: 0, fase: 0, mira: 1, cambiando: false };
  m.avanzar = (dt, aire, mira) => {
    m.aire = aire;
    ['paso', 'galope', 'tumbado'].forEach((clave) => { m[clave] = acercar(m[clave], aire === clave ? 1 : 0, dt); });
    const giro = (2 / VUELTA) * dt;
    m.mira += Math.max(-giro, Math.min(giro, mira - m.mira));
    /* Vueltas por segundo: del paso tranquilo al galope de cuento, algo más lento que el de verdad. */
    m.fase = m.paso || m.galope ? m.fase + dt * (0.95 + m.galope * 0.85) : 0;
    m.cambiando = m.mira !== mira || ['paso', 'galope', 'tumbado'].some((c) => m[c] !== (aire === c ? 1 : 0));
  };
  /* Quieto del todo devuelve la pose tal cual, sin restos de la interpolación. */
  m.pose = () => {
    let pose = POSES.reposo;
    /* Paso: una mano, la otra. Galope: empuje, extendido en el aire, manos al suelo y recogido. */
    if (m.paso) pose = mezclar(pose, cicloEn(CICLOS.paso, m.fase), m.paso);
    if (m.galope) pose = mezclar(pose, cicloEn(CICLOS.galope, m.fase), m.galope);
    return mezclar(pose, POSES.tumbado, m.tumbado);
  };
  return m;
}

/* El cruce de la noche, en segundos: galope, freno al paso, media vuelta y a descansar. */
const CARRERA = 2;
const FRENO = 3;
const TUMBARSE = 3.3;
const TOQUE = 1.4;

/*
  En el celular el dibujo cambia de pose unas 30 veces por segundo como mucho: rehacer sus trazos
  es lo más caro de cada fotograma, y a ese tamaño no se nota.
*/
const CADA = 20; // ms

/* Un modelo 3D que no trae ni paso ni galope se queda en su sitio. */
const sinMarcha = (hueco) => hueco.classList.contains('con-modelo') && !hueco.classList.contains('modelo-anda');

const suavizar = (u) => u * u * (3 - 2 * u);
const acotar = (v) => Math.min(1, Math.max(0, v));

function ponerEstela(hueco) {
  if (hueco.querySelector('.estela')) return;
  const petalos = Array.from({ length: 8 }, () => el('i'));
  hueco.insertBefore(el('div', { clase: 'estela', 'aria-hidden': 'true' }, petalos), hueco.firstChild);
}

export function iniciarRecorrido(caballos) {
  if (!caballos || !caballos.length || !window.requestAnimationFrame) return;
  const lista = caballos.map((c) => Object.assign({ seccion: c.hueco.closest('.lugar'), aLaVista: false }, c));
  const noche = lista.find((c) => c.seccion && c.seccion.id === 'redes');
  const lago = lista.find((c) => c.seccion && c.seccion.id === 'inicio');

  const marcha = crearMarcha();
  let marchaNoche = crearMarcha();
  let cruce = null; // segundos desde que empezó; null si aún no ha salido
  let toque = null;
  let muestras = [];
  let sentido = 1;
  let ultimoY = window.pageYOffset;
  let antes = 0;
  const movil = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  let marca = 0; // instante del fotograma en curso
  let falta = false; // quedó una pose sin pintar: hace falta otro fotograma

  const pintar = (caballo, pose, mira, aire) => {
    const { hueco, dibujo } = caballo;
    if (sinMarcha(hueco)) {
      hueco.removeAttribute('data-aire'); // sin estela
      return;
    }
    if (hueco.getAttribute('data-aire') !== aire) hueco.setAttribute('data-aire', aire);
    const lado = mira < 0 ? 'derecha' : 'izquierda';
    if (hueco.getAttribute('data-mira') !== lado) hueco.setAttribute('data-mira', lado);
    if (aire === 'paso' || aire === 'galope') ponerEstela(hueco);
    /* Con el modelo puesto, el dibujo está escondido: el modelo lee el aire y el lado, y se mueve solo. */
    if (hueco.classList.contains('con-modelo')) return;
    if (caballo.pose === pose && caballo.mira === mira) return;
    if (movil && !quieto() && marca - caballo.cuando < CADA) {
      falta = true;
      return;
    }
    caballo.cuando = marca;
    caballo.pose = pose;
    caballo.mira = mira;
    posar(dibujo, pose, mira);
  };

  const mover = (hueco, x, y) => {
    hueco.style.transform = x || y ? `translate(${Math.round(x)}px, ${Math.round(y)}px)` : '';
  };

  /* Sale cuando el árbol ya llena la pantalla y se olvida cuando casi se ha ido. */
  function vigilarNoche() {
    if (!noche) return;
    const arriba = noche.seccion.getBoundingClientRect().top;
    if (cruce === null && arriba <= window.innerHeight * 0.1) {
      cruce = 0;
      marchaNoche = crearMarcha();
      marchaNoche.mira = -1;
    } else if (cruce !== null && arriba > window.innerHeight * 0.7) cruce = null;
  }

  function cruzar(dt) {
    if (!noche) return false;
    const { hueco } = noche;
    if (sinMarcha(hueco)) {
      mover(hueco, 0, 0);
      return false;
    }
    /* Entra por la izquierda, fuera de la escena, corriendo hacia la derecha, hasta su sitio. */
    const salida = -(hueco.offsetLeft + hueco.offsetWidth);
    /*
      Con el árbol recién llegado, el texto tapa la orilla: se tumba al pie del árbol. Al seguir
      bajando, el velo sube y el caballo baja a su sitio, junto al agradecimiento.
    */
    const escena = hueco.offsetParent;
    const suelo = escena ? escena.clientHeight - hueco.offsetTop - hueco.offsetHeight : 0;
    const recorrido = Math.max(1, noche.seccion.offsetHeight - window.innerHeight);
    const bajado = acotar(-noche.seccion.getBoundingClientRect().top / recorrido);
    const alzada = escena ? Math.max(0, escena.clientHeight * 0.34 - suelo) * (1 - suavizar(bajado)) : 0;
    if (cruce === null) {
      mover(hueco, salida, -alzada);
      pintar(noche, POSES.reposo, -1, 'reposo');
      return false;
    }
    cruce += dt;
    const u = acotar(cruce / FRENO);
    mover(hueco, salida * (1 - u) * (1 - u), -alzada);
    let aire = 'tumbado';
    if (cruce < CARRERA) aire = 'galope';
    else if (cruce < FRENO) aire = 'paso';
    else if (cruce < TUMBARSE) aire = 'reposo';
    marchaNoche.avanzar(dt, aire, cruce < FRENO ? -1 : 1);
    pintar(noche, marchaNoche.pose(), marchaNoche.mira, aire);
    return cruce < TUMBARSE || marchaNoche.cambiando;
  }

  /* Devuelve true mientras quede algo que mover: parado, no se vuelve a pedir ni a dibujar. */
  function cuadro(ahora) {
    const dt = antes ? Math.min(0.1, Math.max(0, (ahora - antes) / 1000)) : 1 / 60;
    antes = ahora;
    marca = ahora;
    falta = false;

    const y = window.pageYOffset;
    const salto = y - ultimoY;
    ultimoY = y;
    /* Un salto de más de pantalla y media de golpe es un cambio de sitio, no un desplazamiento. */
    if (salto && Math.abs(salto) < window.innerHeight * 1.5) {
      muestras.push([ahora, Math.abs(salto)]);
      sentido = salto > 0 ? 1 : -1;
    }
    muestras = muestras.filter(([cuando]) => ahora - cuando < VENTANA);
    const velocidad = muestras.reduce((suma, [, px]) => suma + px, 0) / (VENTANA / 1000) / window.innerHeight;

    const aire = aireSegun(velocidad, marcha.aire);
    marcha.avanzar(dt, aire, aire !== 'reposo' && sentido < 0 ? -1 : 1);
    const pose = marcha.pose();
    const asentado = !marcha.cambiando && aire === 'reposo';

    let gesto = pose;
    if (toque !== null) {
      toque += dt;
      if (toque >= TOQUE) toque = null;
      else {
        gesto = conCabeza(pose, POSES.galope, 0.8 * Math.sin((Math.PI * toque) / TOQUE));
        const parpadeo = Math.abs(toque - TOQUE / 2);
        if (parpadeo < 0.12) gesto = Object.assign({}, gesto, { ojo: Object.assign({}, gesto.ojo, { abierto: 0.12 + parpadeo * 7 }) });
      }
    }

    /* Primero el de la noche: mide la página antes de que los demás la cambien. */
    vigilarNoche();
    const cruzando = cruzar(dt);
    lista.forEach((caballo) => {
      if (caballo === noche) return;
      /* Fuera de pantalla (u oculto) no se recalcula ni un trazo; al volver a verse se pone al día. */
      if (caballo.aLaVista) pintar(caballo, caballo === lago ? gesto : pose, marcha.mira, aire);
      else if (caballo.hueco.getAttribute('data-aire') !== aire) caballo.hueco.setAttribute('data-aire', aire);
    });

    const sigue = muestras.length > 0 || !asentado || toque !== null || cruzando || falta;
    if (!sigue) antes = 0;
    return sigue;
  }

  function pedir() {
    if (!quieto()) animar(cuadro);
  }

  /*
    Sin movimiento no hay cruce que lo saque de detrás del texto: el de la noche pasa al velo, justo
    después del agradecimiento, y se ve sin tapar nada. Al volver el movimiento, regresa a la escena.
  */
  const casaNoche = noche && noche.hueco.parentNode;
  function junto() {
    if (!noche) return;
    const { hueco, seccion } = noche;
    const velo = seccion.querySelector('.velo');
    if (!velo || hueco.parentNode === velo) return;
    const gracias = velo.querySelector('.gracias');
    hueco.setAttribute('aria-hidden', 'true');
    velo.insertBefore(hueco, gracias ? gracias.nextSibling : null);
  }

  /* Sin movimiento: todos en reposo, sin estela, y el de la noche ya descansando bajo el árbol. */
  function aquietar() {
    detener(cuadro);
    antes = 0;
    muestras = [];
    toque = null;
    cruce = null;
    Object.assign(marcha, crearMarcha());
    lista.forEach((caballo) => {
      const estela = caballo.hueco.querySelector('.estela');
      if (estela) estela.remove();
      mover(caballo.hueco, 0, 0);
      if (caballo === noche) pintar(caballo, POSES.tumbado, 1, 'tumbado');
      else pintar(caballo, POSES.reposo, 1, 'reposo');
    });
    junto();
  }

  function reanudar() {
    if (noche && noche.hueco.parentNode !== casaNoche) casaNoche.appendChild(noche.hueco);
    ultimoY = window.pageYOffset;
    /* Si ya se está mirando el árbol, sigue tumbado: no vuelve a salir corriendo. */
    if (noche && noche.seccion.getBoundingClientRect().top <= window.innerHeight * 0.1) {
      cruce = TUMBARSE;
      marchaNoche = crearMarcha();
      marchaNoche.aire = 'tumbado';
      marchaNoche.tumbado = 1;
    }
    pedir();
  }

  /* Se vigila cada hueco, no su sección: uno escondido (C en el celular) tampoco cuenta. */
  if (window.IntersectionObserver) {
    const vigia = new window.IntersectionObserver((entradas) => {
      entradas.forEach((e) => { lista.find((c) => c.hueco === e.target).aLaVista = e.isIntersecting; });
      pedir();
    });
    lista.forEach((c) => vigia.observe(c.hueco));
  } else lista.forEach((c) => { c.aLaVista = true; });

  window.addEventListener('scroll', pedir, { passive: true });
  window.addEventListener('resize', () => {
    if (quieto()) aquietar();
    else pedir();
  });
  /*
    Al tocar el caballo del lago, cabecea y parpadea. Con el clic, no al posar el dedo: empezar ahí a
    bajar la página no es tocarlo. Es adorno: no está en el tabulador.
  */
  if (lago) {
    lago.seccion.querySelector('.lugar__cuerpo').addEventListener('click', (evento) => {
      if (quieto() || toque !== null || evento.target.closest('a, button')) return;
      const r = lago.hueco.getBoundingClientRect();
      if (evento.clientX < r.left || evento.clientX > r.right || evento.clientY < r.top || evento.clientY > r.bottom) return;
      toque = 0;
      pedir();
    }, { passive: true });
  }

  alCambiarMovimiento((parado) => {
    if (parado) aquietar();
    else reanudar();
  });
  if (quieto()) aquietar();
  else pedir();
}
