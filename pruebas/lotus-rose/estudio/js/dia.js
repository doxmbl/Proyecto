/*
  La hora del día. Tabla única de 13 paradas (dirección, sección 6), mezclada en OKLab.
  La usan el cielo en CSS y, más adelante, la escena 3D. Funciones puras.
*/
export const CAPAS = ['cenit', 'medio', 'horizonte', 'niebla', 'suelo'];

export const PARADAS = [
  [0.00, '#5A4A86', '#C98FB4', '#F6CBA8', '#F3D9C4', '#4A3566'],
  [0.10, '#A99AC9', '#F0BFCB', '#FBE3BE', '#FBEBD8', '#B98AB0'],
  [0.19, '#CFC9E4', '#F6DCE0', '#FCECD6', '#FCF1E6', '#F0D3D8'],
  [0.28, '#BFE0DC', '#DDF0E6', '#FBF1E4', '#FBF7F4', '#BFDDBE'],
  [0.39, '#D3CBEA', '#EDE4F4', '#FFF8E8', '#F8F3F8', '#B6D4B2'],
  [0.50, '#8E73C4', '#B9A2DB', '#FFF6DC', '#EFE6F7', '#A9C9A0'],
  [0.58, '#B095D0', '#DDB2D6', '#FDE3BC', '#F5E2E4', '#CDBBDD'],
  [0.66, '#C9A0CC', '#F4A6C0', '#FBC79A', '#FBDCCB', '#B08AB4'],
  [0.74, '#8C6BAE', '#E98FA6', '#FFB98A', '#F8CDB4', '#6B4668'],
  [0.80, '#63498F', '#BE7199', '#F0987F', '#C08BA6', '#4E3462'],
  [0.86, '#3F2F70', '#8A5590', '#C06A8E', '#7A5A94', '#35245A'],
  [0.94, '#1E1740', '#2E2160', '#4B3478', '#3A2D6B', '#1A1438'],
  [1.00, '#1E1740', '#3A2766', '#5E3C82', '#3A2D6B', '#1A1438'],
];

/* Tramo de t de cada sección, de A a E. Entre tramos van los vados. */
export const TRAMOS = [[0, 0.16], [0.24, 0.34], [0.42, 0.54], [0.66, 0.78], [0.92, 1]];

/* Instante quieto de cada sección cuando no hay movimiento. */
export const INSTANTES = [0.10, 0.28, 0.50, 0.74, 1.00];

const aLineal = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const aGamma = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

export function hexAOklab(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = aLineal(((n >> 16) & 255) / 255);
  const g = aLineal(((n >> 8) & 255) / 255);
  const b = aLineal((n & 255) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}

export function oklabARgb([L, A, B]) {
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.6996226760 * s,
  ].map((v) => Math.round(Math.min(1, Math.max(0, aGamma(Math.max(0, v)))) * 255));
}

const TABLA = PARADAS.map(([t, ...colores]) => ({ t, lab: colores.map(hexAOklab) }));

/* Colores del instante t como { cenit: 'rgb(...)', ... }. */
export function colorEn(t) {
  const x = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < TABLA.length - 2 && x > TABLA[i + 1].t) i += 1;
  const a = TABLA[i];
  const b = TABLA[i + 1];
  const mezcla = (x - a.t) / (b.t - a.t);
  const salida = {};
  CAPAS.forEach((capa, c) => {
    const lab = a.lab[c].map((v, k) => v + (b.lab[c][k] - v) * mezcla);
    salida[capa] = `rgb(${oklabARgb(lab).join(', ')})`;
  });
  return salida;
}

/*
  Puntos [scroll, t]. Cada sección avanza mientras ocupa la pantalla; lo que mida no
  cambia el día (B crece con los donadores y el color no se desajusta).
*/
export function puntosDe(secciones, alto, scrollMax) {
  const puntos = [[0, 0]];
  secciones.forEach(({ arriba, altura }, i) => {
    const inicio = i === 0 ? 0 : arriba;
    /* En A se pasa de la noche al sol: necesita más recorrido para que no haya saltos. */
    let fin = arriba + Math.max(altura - alto, alto * (i === 0 ? 0.7 : 0.25));
    const siguiente = secciones[i + 1];
    if (siguiente) fin = Math.min(fin, siguiente.arriba - 1);
    if (i === secciones.length - 1) {
      puntos.push([Math.min(inicio, scrollMax - alto * 0.25), TRAMOS[i][0]]);
      puntos.push([scrollMax, 1]);
      return;
    }
    if (i > 0) puntos.push([inicio, TRAMOS[i][0]]);
    puntos.push([fin, TRAMOS[i][1]]);
  });
  return puntos;
}

export function tEn(puntos, y) {
  if (!puntos.length || y <= puntos[0][0]) return 0;
  for (let i = 1; i < puntos.length; i += 1) {
    const [x1, t1] = puntos[i];
    if (y <= x1) {
      const [x0, t0] = puntos[i - 1];
      return x1 === x0 ? t1 : t0 + ((y - x0) / (x1 - x0)) * (t1 - t0);
    }
  }
  return puntos[puntos.length - 1][1];
}
