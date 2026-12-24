/*
  Puente entre los animales y la música. Sin música encendida no hay nada registrado y no suena
  nada: este archivo no crea audio ni importa el módulo que sí lo hace.
*/
let musica = null;

export function ponerSonido(nueva) {
  musica = nueva;
}

export function trinar() {
  if (musica) musica.trino();
}
