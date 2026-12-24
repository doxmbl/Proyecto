/*
  Las cintas de fotogramas del caballo. Cada una es una lista de poses; `alto` dice con cuánta
  resolución se pinta (1, la del lago; menos, las de andar, que se ven más pequeñas).
*/
import {
  POSES, CICLOS, OLER, MIRAR, CORVETA, RECOGIDO, APOYO_DE_MANOS, GALOPE, mezclar, cicloEn, alentar,
} from './poses.js';
import { REPOSO } from './trazos.js';

const lista = (cuantos, hacer) => Array.from({ length: cuantos }, (_, i) => hacer(i / cuantos, i));
const suave = (u) => u * u * (3 - 2 * u);

/* De una pose a otra pasando por todas, con su sitio en el tiempo (0 a 1). */
function camino(cuantos, paradas) {
  return Array.from({ length: cuantos }, (_, i) => {
    const u = i / (cuantos - 1);
    let k = 0;
    while (k < paradas.length - 2 && u > paradas[k + 1][0]) k += 1;
    const [t0, a] = paradas[k];
    const [t1, b] = paradas[k + 1];
    return alentar(mezclar(a, b, suave((u - t0) / (t1 - t0))), u, { cola: 0.7 });
  });
}

/* El trote: dos apoyos en diagonal y un bote entre uno y otro. */
const trotar = (u) => {
  const pose = mezclar(cicloEn([POSES.paso, POSES.contrapaso], u), GALOPE, 0.16);
  const bote = Math.abs(Math.sin(u * Math.PI * 2));
  return Object.assign({}, pose, { giro: Object.assign({}, pose.giro, { dy: -4 - bote * 12, dx: -24, angulo: 1 + Math.sin(u * Math.PI * 4) * 1.5 }) });
};
/* Una oreja que se sacude hacia el final del aliento. */
const tic = (u) => (u > 0.62 && u < 0.86 ? Math.sin((u - 0.62) / 0.24 * Math.PI * 3) * 15 : 0);

export const CINTAS = {
  reposo: { alto: 1, poses: () => lista(24, (u) => alentar(REPOSO, u, { oreja: tic(u) })) },
  galope: { alto: 0.72, poses: () => lista(16, (u) => alentar(cicloEn(CICLOS.galope, u), u, { brio: 0.5, cola: 0.8 })) },
  trote: { alto: 0.72, poses: () => lista(14, (u) => alentar(trotar(u), u, { brio: 0.7, cola: 0.9 })) },
  paso: { alto: 0.72, poses: () => lista(16, (u) => alentar(cicloEn(CICLOS.paso, u), u, { brio: 0.6 })) },
  salto: { alto: 0.86, poses: () => camino(18, [[0, REPOSO], [0.14, RECOGIDO], [0.34, CORVETA], [0.52, CORVETA], [0.7, GALOPE], [0.84, APOYO_DE_MANOS], [1, REPOSO]]) },
  mirar: { alto: 0.86, poses: () => camino(8, [[0, REPOSO], [1, MIRAR]]) },
  oler: { alto: 0.86, poses: () => camino(14, [[0, REPOSO], [0.8, OLER], [1, mezclar(OLER, REPOSO, 0.08)]]) },
  tumbarse: { alto: 0.86, poses: () => camino(12, [[0, REPOSO], [0.35, mezclar(RECOGIDO, REPOSO, 0.5)], [1, POSES.tumbado]]) },
  tumbado: { alto: 0.86, poses: () => lista(16, (u) => alentar(POSES.tumbado, u, { oreja: tic(u), cola: 0.35 })) },
};
