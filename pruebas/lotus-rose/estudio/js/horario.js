/* Horario semanal: convierte la hora de ella (zona fija) a la del visitante con Intl. */

/* Sin tildes, en el orden de Date.getUTCDay(). */
export const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];

export function leerHora(texto) {
  const partes = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(texto || '');
  return partes ? Number(partes[1]) * 60 + Number(partes[2]) : null;
}

export function zonaValida(zona) {
  try {
    new Intl.DateTimeFormat('es', { timeZone: zona });
    return true;
  } catch (error) {
    return false;
  }
}

/* Reloj de pared en `zona` para un instante, como si fuera UTC (en milisegundos). */
function relojEn(instante, zona) {
  const partes = {};
  new Intl.DateTimeFormat('en-US', {
    timeZone: zona, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  }).formatToParts(new Date(instante)).forEach((p) => { partes[p.type] = Number(p.value); });
  return Date.UTC(partes.year, partes.month - 1, partes.day, partes.hour % 24, partes.minute);
}

function instanteDe(reloj, zona) {
  let instante = reloj - (relojEn(reloj, zona) - reloj);
  instante -= relojEn(instante, zona) - reloj; // segunda pasada por los cambios de horario de verano
  return instante;
}

/* Próxima vez que empieza cada turno. Si ya está en marcha, cuenta la semana siguiente. */
export function proximosTurnos(horario, ahora = Date.now()) {
  const hoy = relojEn(ahora, horario.zona);
  const fecha = new Date(hoy);
  const medianoche = Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate());
  return horario.dias.map((turno) => {
    const faltan = (turno.dia - fecha.getUTCDay() + 7) % 7;
    let reloj = medianoche + faltan * 86400000 + turno.inicio * 60000;
    if (instanteDe(reloj, horario.zona) <= ahora) reloj += 7 * 86400000;
    const inicio = instanteDe(reloj, horario.zona);
    let fin = null;
    if (turno.fin !== null) {
      const duracion = (turno.fin - turno.inicio + 1440) % 1440; // un fin menor cruza la medianoche
      fin = instanteDe(reloj + duracion * 60000, horario.zona);
    }
    return { inicio, fin };
  });
}

/* "lunes 20:00 – 23:00". Sin `zona` usa la del visitante. */
export function escribirTurno(turno, zona) {
  const opciones = zona ? { timeZone: zona } : {};
  const dia = new Intl.DateTimeFormat('es', Object.assign({ weekday: 'long' }, opciones));
  const hora = new Intl.DateTimeFormat('es', Object.assign({ hour: '2-digit', minute: '2-digit', hour12: false }, opciones));
  const desde = `${dia.format(turno.inicio)} ${hora.format(turno.inicio)}`;
  return turno.fin === null ? desde : `${desde} – ${hora.format(turno.fin)}`;
}
