/* Rango de un donador según su monto. `rangos` llega ordenado de menor a mayor. */
export function rangoDe(monto, rangos) {
  let actual = null;
  for (const rango of rangos) {
    if (monto >= rango.desde) actual = rango;
  }
  return actual;
}
