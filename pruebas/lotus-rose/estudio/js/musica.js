/*
  Música ambiental hecha aquí mismo con Web Audio, sin archivos ni melodías de nadie: un colchón de
  voces que cambia despacio y, de vez en cuando, una nota de caja de música en escala pentatónica.
  Se importa solo al tocar el botón. Calla con la pestaña oculta o con un reproductor abierto.
*/

const VOLUMEN = 0.55;
const FUNDIDO = 1; // s
/* Acordes abiertos (Hz) que se alternan: do, la menor, fa y sol con notas comunes. */
const ACORDES = [[130.81, 196.0, 329.63], [110.0, 164.81, 261.63], [87.31, 130.81, 220.0], [98.0, 146.83, 246.94]];
const DURA_ACORDE = 9; // s
const NOTAS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]; // pentatónica de do

export function crearMusica(ctx) {
  const maestro = ctx.createGain();
  maestro.gain.value = 0;
  maestro.connect(ctx.destination);
  const suave = ctx.createBiquadFilter();
  suave.type = 'lowpass';
  suave.frequency.value = 2200;
  suave.connect(maestro);
  /* Un eco corto y apagado da aire a las notas. */
  const eco = ctx.createDelay(1);
  eco.delayTime.value = 0.42;
  const vuelta = ctx.createGain();
  vuelta.gain.value = 0.28;
  eco.connect(vuelta);
  vuelta.connect(eco);
  eco.connect(suave);

  let encendida = false;
  let reloj = 0;
  let parada = 0;
  let acorde = 0;
  let proximoAcorde = 0;
  let proximaNota = 0;

  /* Una voz con su entrada y su salida: nunca empieza ni acaba de golpe. */
  function voz({ hz, tipo = 'sine', cuando, pico, sube, dura, destino = suave, desliza }) {
    const oscilador = ctx.createOscillator();
    const volumen = ctx.createGain();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(hz, cuando);
    if (desliza) oscilador.frequency.exponentialRampToValueAtTime(desliza, cuando + dura);
    volumen.gain.setValueAtTime(0.0001, cuando);
    volumen.gain.exponentialRampToValueAtTime(pico, cuando + sube);
    volumen.gain.exponentialRampToValueAtTime(0.0001, cuando + dura);
    oscilador.connect(volumen);
    volumen.connect(destino);
    oscilador.start(cuando);
    oscilador.stop(cuando + dura + 0.05);
  }

  /* Prepara lo del próximo segundo. Con el audio suspendido su reloj no avanza y no se acumula. */
  function programar() {
    const hasta = ctx.currentTime + 1;
    if (proximoAcorde < hasta) {
      const cuando = Math.max(proximoAcorde, ctx.currentTime);
      ACORDES[acorde % ACORDES.length].forEach((hz, i) => {
        voz({ hz, tipo: i ? 'sine' : 'triangle', cuando, pico: 0.05 - i * 0.008, sube: 3.5, dura: DURA_ACORDE + 3 });
      });
      acorde += 1;
      proximoAcorde = cuando + DURA_ACORDE;
    }
    if (proximaNota < hasta) {
      const cuando = Math.max(proximaNota, ctx.currentTime);
      const hz = NOTAS[Math.floor(Math.random() * NOTAS.length)];
      voz({ hz, cuando, pico: 0.06, sube: 0.03, dura: 2.6 });
      voz({ hz, cuando, pico: 0.02, sube: 0.03, dura: 1.8, destino: eco });
      proximaNota = cuando + 2.8 + Math.random() * 3.6;
    }
  }

  const callada = () => document.hidden || Boolean(document.querySelector('main iframe'));

  function fundir(a, segundos) {
    const ahora = ctx.currentTime;
    maestro.gain.cancelScheduledValues(ahora);
    maestro.gain.setValueAtTime(maestro.gain.value, ahora);
    maestro.gain.linearRampToValueAtTime(a, ahora + segundos);
  }

  /* Pone el audio como debe estar según el botón, la pestaña y los reproductores. */
  function ajustar() {
    window.clearTimeout(parada);
    if (encendida && !callada()) {
      const arrancando = !reloj;
      ctx.resume().catch(() => {});
      if (arrancando) {
        proximoAcorde = ctx.currentTime;
        proximaNota = ctx.currentTime + 1.5;
        reloj = window.setInterval(programar, 250);
        programar();
      }
      fundir(VOLUMEN, FUNDIDO);
      return;
    }
    window.clearInterval(reloj);
    reloj = 0;
    /* Oculta o con un video: silencio ya. Apagada con el botón: se despide con un fundido. */
    if (callada()) {
      maestro.gain.cancelScheduledValues(ctx.currentTime);
      maestro.gain.value = 0;
      ctx.suspend().catch(() => {});
      return;
    }
    fundir(0, FUNDIDO * 0.6);
    parada = window.setTimeout(() => ctx.suspend().catch(() => {}), FUNDIDO * 700);
  }

  let tapada = callada();
  const vigilar = () => {
    if (callada() === tapada) return;
    tapada = callada();
    ajustar();
  };
  document.addEventListener('visibilitychange', vigilar);
  const principal = document.getElementById('contenido');
  if (window.MutationObserver && principal) new window.MutationObserver(vigilar).observe(principal, { childList: true, subtree: true });

  return {
    poner(si) {
      encendida = si;
      tapada = callada();
      ajustar();
    },
    /* El canto de un pajarito: tres píos cortos, solo con la música sonando. */
    trino() {
      if (!encendida || callada()) return;
      [0, 0.14, 0.27].forEach((t, i) => {
        voz({ hz: 2100 + i * 220, desliza: 3100 + i * 180, cuando: ctx.currentTime + t, pico: 0.07, sube: 0.015, dura: 0.11, destino: maestro });
      });
    },
  };
}
