/*
  Paso, contrapaso, galope, recogido y tumbado, derivados del reposo: mismos trazos y mismo número de
  puntos, para poder pasar de una pose a otra punto a punto. Solo se escriben las patas; cuello, crin y
  cola se deducen (tumbado escribe además la línea de la grupa y la cola, que descansan en el suelo).
  Así, si se redibuja el reposo, las otras poses lo heredan.

  Son dibujos quietos, aprobados en la puerta visual; el recorrido los encadena con cicloEn().
*/
import { REPOSO } from './trazos.js';

const PIVOTE_CUELLO = [200, 185];
const PATAS = { delanteCerca: 'pata-dc', delanteLejos: 'pata-dl', traseraCerca: 'pata-tc', traseraLejos: 'pata-tl' };

const n = (v) => Math.round(v * 10) / 10;
const sumar = (a, b) => [n(a[0] + b[0]), n(a[1] + b[1])];
const restar = (a, b) => [a[0] - b[0], a[1] - b[1]];
const acotar = (v) => Math.min(1, Math.max(0, v));

/* En pantalla, grados positivos giran como las agujas del reloj. */
export function girar([x, y], [cx, cy], grados) {
  const a = (grados * Math.PI) / 180;
  return [n(cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a)), n(cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a))];
}

/* Cuánto sigue un punto al cuello: la cabeza entera, la nuca cada vez menos, el pecho nada. */
const delCuello = ([x, y]) => acotar((200 - x) / 42) * acotar((195 - y) / 45);

const angulo = (puntos, i) => {
  const k = Math.min(i, puntos.length - 2);
  return (Math.atan2(puntos[k + 1][1] - puntos[k][1], puntos[k + 1][0] - puntos[k][0]) * 180) / Math.PI;
};

function derivar({ patas, cuello = 0, crin = 0, flequillo = 0, cola = 0, lineas = {}, giro }) {
  const cabecear = (p) => girar(p, PIVOTE_CUELLO, cuello * delCuello(p));
  const nuevas = {};
  Object.keys(REPOSO.patas).forEach((clave) => {
    nuevas[clave] = Object.assign({}, REPOSO.patas[clave], { puntos: patas[clave] });
  });

  /* El trazo de cada pata acompaña a su volumen, con su separación girada igual que el hueso. */
  const trazoDePata = (trazo) => {
    const clave = Object.keys(PATAS).find((k) => PATAS[k] === trazo.id);
    const antes = REPOSO.patas[clave].puntos;
    const ahora = patas[clave];
    return trazo.puntos.map((p, i) => sumar(ahora[i], girar(restar(p, antes[i]), [0, 0], angulo(ahora, i) - angulo(antes, i))));
  };
  /* Crin y cola: la raíz va con el cuerpo y las puntas se levantan con el aire. */
  const volar = (puntos, raiz, grados) => {
    const salto = restar(raiz, puntos[0]);
    return puntos.map((p, i) => girar(sumar(p, salto), raiz, (grados * i) / (puntos.length - 1)));
  };

  const trazos = REPOSO.trazos.map((trazo) => {
    let puntos;
    if (lineas[trazo.id]) puntos = lineas[trazo.id];
    else if (trazo.pata) puntos = trazoDePata(trazo);
    /* El flequillo gira con la cabeza: si volara como el resto, taparía el ojo. */
    else if (trazo.flequillo) puntos = volar(trazo.puntos.map(cabecear), cabecear(trazo.puntos[0]), flequillo);
    else if (trazo.mechon) puntos = volar(trazo.puntos, cabecear(trazo.puntos[0]), crin);
    else if (trazo.id.startsWith('cola')) puntos = volar(trazo.puntos, trazo.puntos[0], cola);
    else puntos = trazo.puntos.map(cabecear);
    return Object.assign({}, trazo, { puntos });
  });

  const [ojoX, ojoY] = cabecear([REPOSO.ojo.x, REPOSO.ojo.y]);
  const [florX, florY] = cabecear([REPOSO.flor.x, REPOSO.flor.y]);
  return {
    cuerpo: REPOSO.cuerpo.map(cabecear),
    patas: nuevas,
    trazos,
    orejaLejos: REPOSO.orejaLejos.map(cabecear),
    orejaDentro: REPOSO.orejaDentro.map(cabecear),
    nariz: REPOSO.nariz.map(cabecear),
    ojo: { x: ojoX, y: ojoY, giro: REPOSO.ojo.giro + cuello },
    flor: { x: florX, y: florY },
    giro,
  };
}

/* Paso: una mano levantada y doblada, la pata de atrás contraria entrando bajo el cuerpo. */
export const PASO = derivar({
  patas: {
    delanteCerca: [[172, 218], [164, 249], [141, 279], [150, 312], [158, 323], [161, 335]],
    delanteLejos: [[190, 228], [196, 262], [200, 296], [207, 325], [210, 339], [211, 351]],
    traseraCerca: [[298, 208], [296, 250], [325, 290], [329, 334], [327, 347], [325, 357]],
    traseraLejos: [[270, 222], [249, 252], [261, 290], [246, 320], [237, 335], [230, 346]],
  },
  cuello: -4,
  crin: -8,
  flequillo: 4,
  cola: -14,
  giro: { angulo: 0, dy: -1, dx: -18 },
});

/* Galope de cuento: en el aire, manos hacia delante, patas hacia atrás y todo el pelo al viento. */
export const GALOPE = derivar({
  patas: {
    delanteCerca: [[172, 218], [151, 243], [120, 259], [93, 267], [80, 277], [70, 288]],
    delanteLejos: [[190, 228], [168, 252], [139, 259], [128, 283], [137, 299], [135, 313]],
    traseraCerca: [[298, 208], [317, 243], [351, 261], [368, 293], [379, 304], [389, 312]],
    traseraLejos: [[270, 222], [288, 257], [319, 275], [329, 307], [339, 318], [349, 325]],
  },
  cuello: -14,
  crin: -20,
  flequillo: 10,
  cola: -48,
  /* Con la cola al viento no cabía en el lienzo: el dibujo entero se adelanta y encoge un 5 %. */
  giro: { angulo: 4, dy: -18, dx: -56, escala: 0.95 },
});

/*
  Una pata por los ángulos de sus cinco huesos, desde la vertical y hacia delante en positivo: así
  conserva los largos del reposo y no se estira por mucho que se doble.
*/
function pata(clave, angulos) {
  const { puntos } = REPOSO.patas[clave];
  const salida = [puntos[0]];
  angulos.forEach((grados, i) => {
    const [dx, dy] = restar(puntos[i + 1], puntos[i]);
    const largo = Math.hypot(dx, dy);
    const a = (grados * Math.PI) / 180;
    salida.push(sumar(salida[i], [-Math.sin(a) * largo, Math.cos(a) * largo]));
  });
  return salida;
}
const patasDe = (angulos) => {
  const patas = {};
  Object.keys(angulos).forEach((clave) => { patas[clave] = pata(clave, angulos[clave]); });
  return patas;
};

/* Contrapaso: la otra mano levantada, y la pata de atrás cercana entrando bajo el cuerpo. */
export const CONTRAPASO = derivar({
  patas: patasDe({
    delanteCerca: [-16, -4, -14, -10, 6],
    delanteLejos: [18, 44, -18, -38, -14],
    traseraCerca: [22, -16, 24, 30, 34],
    traseraLejos: [4, -36, -6, 4, 12],
  }),
  cuello: -2,
  crin: -10,
  flequillo: 3,
  cola: -10,
  giro: { angulo: 0, dy: -1, dx: -18 },
});

/* Recogido: el otro cuadro en el aire del galope, con las cuatro patas dobladas bajo el cuerpo. */
export const RECOGIDO = derivar({
  patas: patasDe({
    delanteCerca: [40, 48, -56, -60, -44],
    delanteLejos: [16, 40, -48, -52, -34],
    traseraCerca: [22, -34, 34, 48, 54],
    traseraLejos: [36, -26, 40, 54, 60],
  }),
  cuello: -5,
  crin: -14,
  flequillo: 6,
  cola: -30,
  giro: { angulo: -2, dy: -20, dx: -56, escala: 0.95 },
});

/* Los apoyos que unen los cuadros de cada ciclo: por ellos la pata que vuelve va por el aire y la otra pisa. */
const PASO_MEDIO = derivar({
  patas: patasDe({
    delanteCerca: [-3, 9, 0, 12, 24],
    delanteLejos: [6, 34, -54, -52, -30],
    traseraCerca: [22, -40, 18, 40, 50],
    traseraLejos: [20, -28, 8, 18, 26],
  }),
  cuello: -3, crin: -9, flequillo: 3, cola: -12,
  giro: { angulo: 0, dy: 0, dx: -18 },
});
const CONTRAPASO_MEDIO = derivar({
  patas: patasDe({
    delanteCerca: [6, 36, -54, -50, -28],
    delanteLejos: [-2, 8, -10, -14, 8],
    traseraCerca: [11, -30, 8, 20, 32],
    traseraLejos: [30, -36, 22, 40, 48],
  }),
  cuello: -3, crin: -9, flequillo: 3, cola: -12,
  giro: { angulo: 0, dy: 0, dx: -18 },
});
/* Del extendido al recogido pisan las manos; del recogido al extendido, empujan las patas de atrás. */
export const APOYO_DE_MANOS = derivar({
  patas: patasDe({
    delanteCerca: [0, 12, 0, 12, 24],
    delanteLejos: [-26, -6, -26, -26, -10],
    traseraCerca: [-6, -66, 6, 0, -8],
    traseraLejos: [8, -58, 16, 14, 8],
  }),
  cuello: 1, crin: -17, flequillo: 6, cola: -42,
  giro: { angulo: -4, dy: -3, dx: -56, escala: 0.95 },
});
const EMPUJE = derivar({
  patas: patasDe({
    delanteCerca: [46, 66, -30, -46, -34],
    delanteLejos: [40, 60, -58, -62, -44],
    traseraCerca: [4, -36, -4, 4, 12],
    traseraLejos: [18, -32, 4, 14, 20],
  }),
  cuello: -12, crin: -16, flequillo: 9, cola: -36,
  giro: { angulo: 6, dy: -4, dx: -56, escala: 0.95 },
});

/* Tumbado, para el descanso bajo el árbol: patas recogidas, una mano estirada y la cola en el suelo. */
export const TUMBADO = derivar({
  patas: {
    delanteCerca: [[172, 218], [152, 238], [122, 250], [140, 259], [154, 260], [165, 259]],
    delanteLejos: [[190, 228], [164, 243], [130, 253], [108, 257], [96, 258], [86, 258]],
    traseraCerca: [[298, 208], [290, 232], [298, 251], [274, 258], [258, 259], [246, 258]],
    traseraLejos: [[270, 222], [258, 240], [262, 252], [246, 257], [236, 258], [227, 258]],
  },
  cuello: -6,
  lineas: {
    'pata-tc': [[323, 212], [325, 232], [315, 250], [292, 262], [266, 264], [244, 263]],
    'cola-1': [[314, 188], [346, 194], [362, 222], [356, 246], [374, 258], [404, 254]],
    'cola-2': [[316, 196], [338, 212], [343, 234], [333, 250], [345, 259], [371, 262]],
    'cola-3': [[315, 186], [347, 182], [374, 202], [382, 228], [397, 246], [416, 246]],
  },
  giro: { angulo: 0, dy: 94 },
});

export const POSES = {
  reposo: REPOSO, paso: PASO, contrapaso: CONTRAPASO, galope: GALOPE, recogido: RECOGIDO, tumbado: TUMBADO,
};

/* Los cuadros de cada aire, en orden. El primero es con el que arranca al dejar el reposo. */
export const CICLOS = {
  paso: [PASO, PASO_MEDIO, CONTRAPASO, CONTRAPASO_MEDIO],
  galope: [EMPUJE, GALOPE, APOYO_DE_MANOS, RECOGIDO],
};

const entre = (a, b, u) => a + (b - a) * u;
const puntosEntre = (a, b, u) => a.map((p, i) => [entre(p[0], b[i][0], u), entre(p[1], b[i][1], u)]);
const trazoEntre = (a, b, u) => Object.assign({}, a, {
  puntos: puntosEntre(a.puntos, b.puntos, u),
  anchos: a.anchos.map((v, i) => entre(v, b.anchos[i], u)),
});

/* Lo que no dice la pose vale esto: sin giro, sin desplazar y a tamaño natural. */
export const GIRO_NEUTRO = { angulo: 0, dy: 0, dx: 0, escala: 1 };

/* Punto a punto entre dos poses, con u de 0 (la primera) a 1 (la segunda). */
export function mezclar(a, b, u) {
  if (u <= 0) return a;
  if (u >= 1) return b;
  const giroA = Object.assign({}, GIRO_NEUTRO, a.giro);
  const giroB = Object.assign({}, GIRO_NEUTRO, b.giro);
  const patas = {};
  Object.keys(a.patas).forEach((clave) => { patas[clave] = trazoEntre(a.patas[clave], b.patas[clave], u); });
  const lista = (clave) => puntosEntre(a[clave], b[clave], u);
  const campos = (x, y) => {
    const salida = {};
    Object.keys(x).forEach((k) => { salida[k] = entre(x[k], y[k], u); });
    return salida;
  };
  return {
    cuerpo: lista('cuerpo'),
    patas,
    trazos: a.trazos.map((t, i) => trazoEntre(t, b.trazos[i], u)),
    orejaLejos: lista('orejaLejos'),
    orejaDentro: lista('orejaDentro'),
    nariz: lista('nariz'),
    ojo: campos(a.ojo, b.ojo),
    flor: campos(a.flor, b.flor),
    giro: campos(giroA, giroB),
  };
}

/* Un ciclo en la fase dada (cada vuelta suma 1), sin esquinas: frena un poco al llegar a cada cuadro. */
export function cicloEn(cuadros, fase) {
  const p = (fase - Math.floor(fase)) * cuadros.length;
  const i = Math.floor(p) % cuadros.length;
  const u = p - Math.floor(p);
  return mezclar(cuadros[i], cuadros[(i + 1) % cuadros.length], u + (u * u * (3 - 2 * u) - u) * 0.4);
}

/* Cabeza, cuello y crin camino de `gesto`; patas, cola y apoyo se quedan como en `base`. */
export function conCabeza(base, gesto, u) {
  if (u <= 0) return base;
  const mezcla = mezclar(base, gesto, u);
  return Object.assign({}, mezcla, {
    patas: base.patas,
    giro: base.giro,
    trazos: mezcla.trazos.map((t, i) => (t.pata || t.id.startsWith('cola') ? base.trazos[i] : t)),
  });
}

/* ───── Gestos: el caballo parado también vive ───── */

/* Baja el cuello a oler las flores: dobla un poco las manos y se inclina hacia delante. */
export const OLER = derivar({
  patas: patasDe({
    delanteCerca: [6, 0, 2, 20, 28],
    delanteLejos: [16, 8, -12, -8, 6],
    traseraCerca: [12, -26, 10, 22, 34],
    traseraLejos: [22, -34, 12, 20, 28],
  }),
  cuello: -41, crin: -12, flequillo: -14, cola: 6,
  giro: { angulo: -11, dy: 6, dx: 10 },
});

/* Alza la cabeza y mira. */
export const MIRAR = Object.assign({}, derivar({
  patas: Object.fromEntries(Object.entries(REPOSO.patas).map(([k, v]) => [k, v.puntos])),
  cuello: 13, crin: 6, flequillo: -8, cola: -12,
}), { giro: { angulo: 0, dy: 0, dx: 0, escala: 1 } });

/* Relincho: se alza de manos con la crin suelta. */
export const CORVETA = derivar({
  patas: patasDe({
    delanteCerca: [52, 74, -44, -62, -48],
    delanteLejos: [36, 58, -60, -70, -52],
    traseraCerca: [20, -34, 2, 14, 24],
    traseraLejos: [34, -30, 10, 20, 28],
  }),
  cuello: 8, crin: -26, flequillo: 14, cola: -34,
  giro: { angulo: 19, dy: -6, dx: -12 },
});

const vuelta = (puntos, raiz, grados) => puntos.map((p, i) => girar(p, raiz, grados(i / (puntos.length - 1))));

/*
  Lo que se mueve solo, sobre cualquier pose: respira, mece la cola, la crin ondea y mueve una oreja.
  `u` es la vuelta del aliento (0 a 1). Todo vuelve al principio en u = 1, para encadenar sin salto.
*/
export function alentar(pose, u, { brio = 1, oreja = 0, cola = 1 } = {}) {
  const w = u * Math.PI * 2;
  const pecho = (Math.sin(w) * 0.5 + 0.5) * 3.4 * brio;
  const hincha = ([x, y]) => {
    if (x < 150 || x > 330) return [x, y];
    const k = Math.sin(((x - 150) / 180) * Math.PI);
    return y > 214 ? [x, n(y + pecho * k)] : [x, n(y - pecho * 0.35 * k * acotar((y - 120) / 50))];
  };
  const trazos = pose.trazos.map((t) => {
    if (t.id.startsWith('cola')) {
      const j = Number(t.id.slice(-1));
      return Object.assign({}, t, { puntos: vuelta(t.puntos, t.puntos[0], (k) => (Math.sin(w - k * 2.2 - j * 0.5) * 11 + Math.sin(w * 2 - k * 3) * 4) * k * cola) });
    }
    if (t.mechon) {
      const j = Number(t.id.slice(-1));
      return Object.assign({}, t, { puntos: vuelta(t.puntos, t.puntos[0], (k) => Math.sin(w * (j % 2 ? 1 : 2) - k * 2.6 - j) * (t.flequillo ? 4 : 9) * k * brio) });
    }
    if (t.id === 'oreja') return Object.assign({}, t, { puntos: t.puntos.map((p) => girar(p, t.puntos[0], oreja)) });
    if (t.id === 'lomo' || t.id === 'vientre') return Object.assign({}, t, { puntos: t.puntos.map(hincha) });
    return t;
  });
  const raiz = pose.trazos.find((t) => t.id === 'oreja').puntos[0];
  return Object.assign({}, pose, {
    trazos,
    cuerpo: pose.cuerpo.map(hincha),
    orejaDentro: pose.orejaDentro.map((p) => girar(p, raiz, oreja)),
    orejaLejos: pose.orejaLejos.map((p) => girar(p, pose.orejaLejos[0], oreja * -0.5)),
  });
}
