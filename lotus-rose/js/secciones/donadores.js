/* B · Bosque de cerezos: los tres primeros en tocones y el resto en farolitos de 12 en 12. */
import { el, svg, vaciar } from '../dom.js';
import { rangoDe, insignia } from '../rangos.js';

const TANDA = 12;
const LARGO = 90;

/* Farol de papel con forma de capullo. `cerrado` es el capullo sin encender. */
function farol(cerrado) {
  const color = cerrado ? '#F7C9D8' : '#FBD0DE';
  return svg('svg', { clase: 'farol__dibujo', viewBox: '0 0 58 84', 'aria-hidden': 'true', focusable: 'false' }, [
    svg('path', { d: 'M29 0V16', stroke: '#9C7A3C', 'stroke-width': 2 }),
    svg('path', { d: 'M29 15C13 22 5 36 8 49C11 62 20 70 29 72C38 70 47 62 50 49C53 36 45 22 29 15Z', fill: color, stroke: '#9A2F5C', 'stroke-width': 1.4 }),
    svg('path', { d: 'M29 16C20 30 18 52 29 71C40 52 38 30 29 16Z', fill: cerrado ? '#F4A6C0' : '#FFF1C9', stroke: '#B05C82', 'stroke-width': 1 }),
    svg('path', { d: 'M20 71Q29 76 38 71L35 77H23Z', fill: '#E8C77E' }),
    svg('path', { d: 'M29 77V84', stroke: '#9C7A3C', 'stroke-width': 2 }),
  ]);
}

export function escribirMonto(monto, moneda) {
  const cifra = monto.toLocaleString('es-PE');
  if (!moneda) return cifra;
  /* "S/" y "$" van delante; una palabra como "diamantes" va detrás. */
  return /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{3,}$/.test(moneda) ? `${cifra} ${moneda}` : `${moneda} ${cifra}`;
}

function mensaje(texto, contenedor) {
  if (!texto) return [];
  const largo = texto.length > LARGO || texto.split('\n').length > 3;
  const parrafo = el('p', { clase: largo ? 'mensaje mensaje--corto' : 'mensaje', texto });
  if (!largo) return [parrafo];
  const boton = el('button', { clase: 'leer', type: 'button', 'aria-expanded': 'false', texto: 'Leer todo' });
  boton.addEventListener('click', () => {
    const abrir = boton.getAttribute('aria-expanded') !== 'true';
    boton.setAttribute('aria-expanded', String(abrir));
    boton.textContent = abrir ? 'Cerrar' : 'Leer todo';
    parrafo.classList.toggle('mensaje--corto', !abrir);
    if (contenedor.classList.contains('farol')) contenedor.classList.toggle('farol--abierto', abrir);
  });
  return [parrafo, boton];
}

function datosDe(donador, { moneda, rangos }, prefijo) {
  const rango = rangoDe(donador.monto, rangos);
  return [
    el('p', { clase: `${prefijo}__nombre`, texto: donador.nombre }),
    el('p', { clase: `${prefijo}__monto`, texto: escribirMonto(donador.monto, moneda) }, [
      rango ? el('span', { clase: `${prefijo}__rango` }, [insignia(rango, rangos), el('span', { texto: rango.nombre })]) : null,
    ]),
  ];
}

function puesto(donador, indice, datos) {
  const item = el('li', { clase: `puesto puesto--${indice + 1}` });
  const cartel = el('div', { clase: 'puesto__cartel' }, [
    el('span', { clase: 'puesto__numero', texto: `${indice + 1}.º` }),
    ...datosDe(donador, datos, 'puesto'),
  ]);
  mensaje(donador.mensaje, item).forEach((nodo) => cartel.appendChild(nodo));
  item.appendChild(cartel);
  item.appendChild(el('img', { clase: 'puesto__tocon', src: 'arte/b/tocon.webp', width: '600', height: '320', alt: '', loading: 'lazy' }));
  return item;
}

function farolito(donador, datos) {
  const item = el('li', { clase: 'farol', tabindex: '-1' });
  const etiqueta = el('div', { clase: 'farol__etiqueta' }, datosDe(donador, datos, 'farol'));
  mensaje(donador.mensaje, item).forEach((nodo) => etiqueta.appendChild(nodo));
  item.appendChild(farol(false));
  item.appendChild(etiqueta);
  return item;
}

export function pintarDonadores(datos) {
  const raiz = vaciar(document.querySelector('[data-donadores]'));
  const { donadores } = datos;

  if (!donadores.length) {
    raiz.appendChild(el('div', { clase: 'capullos', 'aria-hidden': 'true' }, [farol(true), farol(true), farol(true)]));
    raiz.appendChild(el('div', { clase: 'velo velo--b invita' }, [
      el('p', { texto: 'Todavía no hay farolitos encendidos. El primero puede ser el tuyo.' }),
      el('p', {}, [el('a', { clase: 'petalo', href: '#directo', texto: 'Ir al directo' })]),
    ]));
    return;
  }

  raiz.appendChild(el('ol', { clase: 'podio', 'aria-label': 'Los tres primeros' },
    donadores.slice(0, 3).map((donador, i) => puesto(donador, i, datos))));

  const resto = donadores.slice(3);
  if (!resto.length) return;
  const lista = el('ul', { clase: 'faroles', 'aria-label': 'Más donadores' });
  const boton = el('button', { clase: 'petalo petalo--suave', type: 'button', texto: 'Ver más farolitos' });
  const fila = el('div', { clase: 'mas' }, [boton]);
  let puestos = 0;
  const colgar = () => {
    const nuevos = resto.slice(puestos, puestos + TANDA).map((donador) => farolito(donador, datos));
    nuevos.forEach((nodo) => lista.appendChild(nodo));
    puestos += nuevos.length;
    fila.hidden = puestos >= resto.length;
    return nuevos[0];
  };
  boton.addEventListener('click', () => {
    const primero = colgar();
    if (fila.hidden && primero) primero.focus({ preventScroll: true }); // el botón desaparece: el foco no se pierde
  });
  colgar();
  raiz.appendChild(lista);
  raiz.appendChild(fila);
}
