/* Prepara los fotogramas del caballo fuera del hilo de la página: aquí se dibuja, allí solo se copia. */
import { CINTAS } from './cintas.js';
import { fotograma } from './pintor.js';

self.onmessage = ({ data: { alto, orden } }) => {
  const crear = (w, h) => new OffscreenCanvas(w, h);
  orden.forEach((nombre) => {
    const { alto: parte, poses } = CINTAS[nombre];
    const cuadros = poses().map((pose) => fotograma(crear, pose, Math.round(alto * parte)).transferToImageBitmap());
    self.postMessage({ nombre, cuadros }, cuadros);
  });
};
