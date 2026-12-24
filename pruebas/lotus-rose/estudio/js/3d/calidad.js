/*
  Niveles de calidad y vigilante de fotogramas. Sin three ni DOM, para poder probarlo solo.
  Se baja en el orden de la dirección: densidad de píxeles, pétalos, reflejo y, al final, la base.
  Nunca vuelve a subir sola.

  Hay dos umbrales. Bajo 40 fps se baja un nivel; a la base solo se vuelve si, ya en calidad baja,
  no se llega a 24. Un iPhone en ahorro de batería va a 30 y no debe quedarse sin 3D.
*/
export const NIVELES = [
  { nombre: 'alta', densidad: 1.5, particulas: 1, reflejo: true },
  { nombre: 'sin-densidad', densidad: 1, particulas: 1, reflejo: true },
  { nombre: 'media', densidad: 1, particulas: 0.5, reflejo: true },
  { nombre: 'baja', densidad: 0.8, particulas: 0.35, reflejo: false },
];

/* ?calidad=alta|media|baja|base fija el nivel, para pruebas. */
export function calidadForzada(busqueda) {
  const hallado = /[?&]calidad=(alta|media|baja|base)(&|$)/.exec(busqueda || '');
  return hallado ? hallado[1] : null;
}

export const indiceDeNivel = (nombre) => Math.max(0, NIVELES.findIndex((n) => n.nombre === nombre));

export const FPS_MINIMO_BASE = 24;

/* Qué hacer tras una ventana lenta: el índice del nivel que toca, o null para volver a la base. */
export function trasVentanaLenta(nivel, fps) {
  if (nivel < NIVELES.length - 1) return nivel + 1;
  return fps < FPS_MINIMO_BASE ? null : nivel;
}

/* Llama a alBajar() cada vez que la media de una ventana entera queda bajo el umbral. */
export function crearMonitor({ alBajar, umbral = 40, ventana = 2000, espera = 1500 }) {
  let pendiente = espera;
  let tiempo = 0;
  let cuadros = 0;
  return {
    cuadro(ms) {
      /* Al arrancar se compilan los shaders: esos fotogramas no cuentan. */
      if (pendiente > 0) {
        pendiente -= ms;
        return;
      }
      tiempo += ms;
      cuadros += 1;
      if (tiempo < ventana) return;
      const fps = (cuadros * 1000) / tiempo;
      tiempo = 0;
      cuadros = 0;
      if (fps < umbral) {
        pendiente = espera / 2;
        alBajar(fps);
      }
    },
    /* Tras una pausa se empieza la ventana de cero. */
    reiniciar() {
      tiempo = 0;
      cuadros = 0;
      pendiente = Math.max(pendiente, 300);
    },
  };
}
