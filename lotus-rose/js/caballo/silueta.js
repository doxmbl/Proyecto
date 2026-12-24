/* Silueta de luz del caballo en SVG: mancha de cuerpo, patas y 19 trazos rellenos de grosor variable. */
import { svg } from '../dom.js';
import { LIENZO, REPOSO } from './trazos.js';
import { GIRO_NEUTRO } from './poses.js';

const PASOS = 8;
const n = (v) => Math.round(v * 10) / 10;

/* Catmull-Rom: la curva pasa por los puntos, que es como se dibuja a mano. */
function catmull(p0, p1, p2, p3, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return [0, 1].map((k) => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u +
    (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3));
}

export function caminoCerrado(puntos) {
  const total = puntos.length;
  let d = `M${n(puntos[0][0])} ${n(puntos[0][1])}`;
  for (let i = 0; i < total; i += 1) {
    const p0 = puntos[(i - 1 + total) % total];
    const p1 = puntos[i];
    const p2 = puntos[(i + 1) % total];
    const p3 = puntos[(i + 2) % total];
    d += `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)} ` +
      `${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return `${d}Z`;
}

/* Convierte una línea central con grosores en el contorno relleno de una pincelada. */
export function pincelada({ puntos, anchos }, extra = 0) {
  const centro = [];
  const ultimo = puntos.length - 1;
  for (let i = 0; i < ultimo; i += 1) {
    const p0 = puntos[Math.max(0, i - 1)];
    const p3 = puntos[Math.min(ultimo, i + 2)];
    for (let j = 0; j < PASOS; j += 1) {
      const u = j / PASOS;
      const [x, y] = catmull(p0, puntos[i], puntos[i + 1], p3, u);
      centro.push([x, y, anchos[i] + (anchos[i + 1] - anchos[i]) * u]);
    }
  }
  centro.push([puntos[ultimo][0], puntos[ultimo][1], anchos[ultimo]]);

  const izquierda = [];
  const derecha = [];
  centro.forEach(([x, y, ancho], i) => {
    const antes = centro[Math.max(0, i - 1)];
    const despues = centro[Math.min(centro.length - 1, i + 1)];
    const dx = despues[0] - antes[0];
    const dy = despues[1] - antes[1];
    const largo = Math.sqrt(dx * dx + dy * dy) || 1;
    /* El borde también se afila: sin esto, las puntas de crin y cola acaban cortadas en recto. */
    const medio = Math.max(0, ancho + extra * Math.min(1, ancho / 3)) / 2;
    izquierda.push(`${n(x - (dy / largo) * medio)} ${n(y + (dx / largo) * medio)}`);
    derecha.push(`${n(x + (dy / largo) * medio)} ${n(y - (dx / largo) * medio)}`);
  });
  return `M${izquierda.join('L')}L${derecha.reverse().join('L')}Z`;
}

function degradado(id, desde, hasta, paradas) {
  return svg('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: desde[0], y1: desde[1], x2: hasta[0], y2: hasta[1] },
    paradas.map(([offset, color, opacidad]) => svg('stop', { offset, 'stop-color': color, 'stop-opacity': opacidad })));
}

const caida = ({ puntos }) => {
  const [a, b] = puntos.slice(-2);
  return (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
};

/* El casco está dibujado para la pata en reposo: en otra pose gira lo mismo que la caña. */
function formaDeCasco(pata) {
  const [x, y] = pata.puntos[pata.puntos.length - 1].map(n);
  return `M${n(x - 3)} ${n(y - 6)}L${n(x + 7)} ${n(y - 4)}L${n(x + 6)} ${n(y + 5)}` +
    `Q${n(x - 2)} ${n(y + 7)} ${n(x - 8)} ${n(y + 4)}Z`;
}

function giroDeCasco(pata) {
  const [x, y] = pata.puntos[pata.puntos.length - 1].map(n);
  const reposo = Object.values(REPOSO.patas).find((p) => p.id === pata.id);
  const giro = n(caida(pata) - caida(reposo));
  return giro ? `rotate(${giro} ${x} ${y})` : null;
}

/* La pose entera: se desplaza, se encoge hacia el suelo y cabecea sobre el lomo. */
function colocar(giro) {
  const { angulo, dy, dx, escala } = Object.assign({}, GIRO_NEUTRO, giro);
  const partes = [];
  if (dx || dy) partes.push(`translate(${n(dx)} ${n(dy)})`);
  if (escala !== 1) partes.push(`translate(235 362) scale(${Math.round(escala * 1000) / 1000}) translate(-235 -362)`);
  if (angulo) partes.push(`rotate(${n(angulo)} 235 230)`);
  return partes.join(' ') || null;
}

/* A mitad de la vuelta se estrecha, pero nunca llega a ser una raya: ahí cambia de lado. */
function deLado(mira) {
  if (mira === 1) return null;
  const ancho = Math.round((mira < 0 ? -1 : 1) * Math.max(0.3, Math.abs(mira)) * 100) / 100;
  return `translate(${LIENZO.ancho / 2} 0) scale(${ancho} 1) translate(${-LIENZO.ancho / 2} 0)`;
}

/* Cómo cambiar de pose o de lado cada dibujo ya creado. */
const vivos = new WeakMap();

/* `mira`: 1 a la izquierda (como está dibujado), -1 a la derecha; lo de en medio es la vuelta. */
export function posar(dibujo, pose, mira = 1) {
  const pintar = vivos.get(dibujo);
  if (pintar) pintar(pose, mira);
}

/* `serie` separa los degradados: con varios caballos en la página, los id no se pueden repetir. */
export function crearSilueta(pose = REPOSO, serie = 'cab') {
  const tinta = (nombre) => `url(#${serie}-${nombre})`;
  const piezas = [];
  /* Apunta un atributo que depende de la pose: posar() lo vuelve a calcular. */
  const vivo = (nodo, atributo, valor) => {
    piezas.push((p, mira) => {
      const nuevo = valor(p, mira);
      if (nuevo === null) nodo.removeAttribute(atributo);
      else nodo.setAttribute(atributo, String(nuevo));
    });
    return nodo;
  };
  const camino = (props, forma) => vivo(svg('path', props), 'd', forma);
  const cerrado = (props, puntos) => camino(props, (p) => caminoCerrado(puntos(p)));

  /* El borde de las patas cercanas va detrás de la mancha, para que no corte la cadera ni el hombro. */
  const borde = (clave, color) => camino({ fill: color }, (p) => pincelada(p.patas[clave], 2.4));
  const carne = (clave, color) => camino({ fill: color }, (p) => pincelada(p.patas[clave]));
  const casco = (clave, color) => vivo(camino({ fill: color }, (p) => formaDeCasco(p.patas[clave])),
    'transform', (p) => giroDeCasco(p.patas[clave]));

  /* Los trazos van siempre en el mismo orden en todas las poses: se buscan una vez por nombre. */
  const lugar = {};
  REPOSO.trazos.forEach((x, i) => { lugar[x.id] = i; });
  const ids = REPOSO.trazos.map((x) => x.id);
  const crin = ids.filter((id) => id.startsWith('crin'));
  const cola = ids.filter((id) => id.startsWith('cola'));
  const linea = ids.filter((id) => !id.startsWith('crin') && !id.startsWith('cola') && id !== 'oreja');

  /* Doble tono: borde ciruela media del lado de sombra y núcleo perla encima. */
  const trazo = (id, relleno) => {
    const datos = REPOSO.trazos[lugar[id]];
    const clase = ['trazo', datos.lejos ? 'trazo--lejos' : '', datos.extra ? 'caballo-extra' : ''].join(' ').trim();
    return svg('g', { clase, 'data-trazo': id }, [
      camino({ fill: '#6B4A78', transform: 'translate(0.9 1.1)' }, (p) => pincelada(p.trazos[lugar[id]], 2.6)),
      camino({ fill: relleno }, (p) => pincelada(p.trazos[lugar[id]], -0.4)),
    ]);
  };

  const ojo = vivo(svg('g', {}, [
    svg('path', { d: 'M-9 1C-7 -7 4 -9 9 -1C6 7 -5 7 -9 1Z', fill: '#3A2147' }),
    svg('circle', { cx: -2.6, cy: -1.8, r: 1.9, fill: '#FBF7F4' }),
    svg('path', { clase: 'caballo-extra', d: 'M3 -5Q7 -9 11 -9M7 -3Q11 -5 14 -4', fill: 'none', stroke: '#3A2147', 'stroke-width': 1.5, 'stroke-linecap': 'round' }),
  ]), 'transform', ({ ojo: { x, y, giro, abierto = 1 } }) =>
    `translate(${n(x)} ${n(y)}) rotate(${n(giro)}) scale(1.35 ${Math.round(1.35 * abierto * 100) / 100})`);

  /* Loto pequeño tras la oreja. */
  const petalo = 'M0 0C-6 -5 -5 -13 0 -17C5 -13 6 -5 0 0Z';
  const flor = vivo(svg('g', {}, [
    ...[-78, -40, 40, 78].map((a) => svg('path', { d: petalo, fill: '#F4A6C0', stroke: '#9A2F5C', 'stroke-width': 0.8, transform: `rotate(${a})` })),
    svg('path', { d: petalo, fill: '#FBCBDA', stroke: '#9A2F5C', 'stroke-width': 0.8 }),
    svg('circle', { cy: -2, r: 2.6, fill: '#E8C77E' }),
  ]), 'transform', (p) => `translate(${n(p.flor.x)} ${n(p.flor.y)})`);

  const dibujo = [
    borde('delanteLejos', '#6B4A78'),
    carne('delanteLejos', '#BBA9D8'),
    borde('traseraLejos', '#6B4A78'),
    carne('traseraLejos', '#BBA9D8'),
    casco('delanteLejos', '#8A74A8'),
    casco('traseraLejos', '#8A74A8'),
    ...cola.map((id) => trazo(id, tinta('cola'))),

    cerrado({ fill: '#C9B8E4', stroke: '#6B4A78', 'stroke-width': 1.2 }, (p) => p.orejaLejos),
    borde('delanteCerca', '#9B86B8'),
    borde('traseraCerca', '#9B86B8'),
    cerrado({ fill: tinta('cuerpo') }, (p) => p.cuerpo),
    carne('delanteCerca', tinta('pata')),
    carne('traseraCerca', tinta('pata')),
    casco('delanteCerca', '#6B4A78'),
    casco('traseraCerca', '#6B4A78'),

    /* Volumen: sombra lila en vientre, codo y babilla; luz cálida en lomo y grupa. */
    svg('path', { d: 'M160 232C182 244 214 244 238 239C254 235 268 230 280 236C262 248 226 256 196 253C180 251 168 243 160 232Z', fill: '#B9A2DB', 'fill-opacity': 0.55 }),
    svg('path', { d: 'M286 184C268 198 262 222 272 244C264 236 254 222 258 206C262 192 274 184 286 184Z', fill: '#B9A2DB', 'fill-opacity': 0.4 }),
    svg('path', { d: 'M178 176C188 192 190 214 180 232C194 222 200 202 194 186Z', fill: '#B9A2DB', 'fill-opacity': 0.34 }),
    svg('path', { d: 'M222 180C242 188 262 184 284 173C300 171 312 180 320 192C306 182 290 182 276 188C258 196 236 192 222 180Z', fill: '#F9D6C8', 'fill-opacity': 0.75 }),

    ...linea.map((id) => trazo(id, REPOSO.trazos[lugar[id]].luz ? '#FFFDFB' : '#FBF7F4')),
    cerrado({ fill: '#FBF7F4' }, (p) => p.trazos[lugar.oreja].puntos),
    cerrado({ fill: '#F4C9D8' }, (p) => p.orejaDentro),
    trazo('oreja', '#FBF7F4'),
    ...crin.map((id) => trazo(id, tinta('crin'))),
    flor,
    camino({ clase: 'caballo-extra', fill: 'none', stroke: '#9B86B8', 'stroke-width': 2, 'stroke-linecap': 'round' },
      (p) => `M${p.nariz[0].map(n).join(' ')}Q${p.nariz[1].map(n).join(' ')} ${p.nariz[2].map(n).join(' ')}`),
    ojo,
  ];

  /* Sombra de apoyo, para que no flote. En el aire se queda en el suelo y se aclara. */
  const apoyo = vivo(vivo(svg('ellipse', { cy: 361, rx: 112, ry: 8, fill: '#2A1838' }),
    'cx', (p) => n(235 + ((p.giro && p.giro.dx) || 0))),
  'fill-opacity', (p) => Math.round((0.35 - 0.17 * Math.min(1, Math.max(0, (-((p.giro && p.giro.dy) || 0) - 1) / 11))) * 100) / 100);

  const nodo = svg('svg', { clase: 'caballo', viewBox: `0 0 ${LIENZO.ancho} ${LIENZO.alto}`, 'aria-hidden': 'true', focusable: 'false' }, [
    svg('defs', {}, [
      degradado(`${serie}-cuerpo`, [190, 110], [215, 260], [[0, '#FFFDFB'], [0.55, '#FBF7F4'], [1, '#C9B8E4']]),
      degradado(`${serie}-pata`, [0, 208], [0, 360], [[0, '#FBF7F4', 0], [0.3, '#FBF7F4'], [1, '#E6DCF0']]),
      degradado(`${serie}-crin`, [120, 50], [250, 210], [[0, '#FFFDFB'], [0.6, '#FBF1F4'], [1, '#D9C6EA']]),
      degradado(`${serie}-cola`, [320, 170], [400, 340], [[0, '#FBF7F4'], [0.55, '#F6E4EE'], [1, '#C4AEE0']]),
    ]),
    vivo(svg('g', {}, [apoyo, vivo(svg('g', {}, dibujo), 'transform', (p) => colocar(p.giro))]),
      'transform', (p, mira) => deLado(mira)),
  ]);

  const pintar = (p, mira) => piezas.forEach((pieza) => pieza(p, mira));
  vivos.set(nodo, pintar);
  pintar(pose, 1);
  return nodo;
}

/*
  Un caballo en cada hueco [data-caballo] (uno por lugar). Por debajo de 160 px se quitan las
  pestañas y la crin pasa a cuatro mechones. Devuelve cada hueco con su dibujo, para el recorrido.
*/
export function montarCaballos() {
  const huecos = Array.from(document.querySelectorAll('[data-caballo]'));
  const dibujos = huecos.map((hueco, i) => hueco.appendChild(crearSilueta(REPOSO, `cab${i}`)));
  const ajustar = () => dibujos.forEach((dibujo, i) => dibujo.classList.toggle('caballo--pequeno', huecos[i].offsetHeight < 160));
  ajustar();
  window.addEventListener('resize', ajustar);
  return huecos.map((hueco, i) => ({ hueco, dibujo: dibujos[i] }));
}
