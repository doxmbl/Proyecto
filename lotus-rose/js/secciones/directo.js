/* D · Colinas de jacarandá: aviso EN VIVO, reproductor y horario en las dos zonas. */
import { el, icono, enlace, vaciar } from '../dom.js';
import { PLATAFORMAS, reproductorDe, paginaDe } from '../plataformas.js';
import { proximosTurnos, escribirTurno } from '../horario.js';

const ESPERA = 8000;
const marcaEjemplo = () => el('span', { clase: 'ejemplo', texto: 'EJEMPLO' });

function proximo(horario) {
  if (!horario) return null;
  return proximosTurnos(horario).sort((a, b) => a.inicio - b.inicio)[0];
}

function pantalla(directo, horario) {
  const nombre = PLATAFORMAS[directo.plataforma] || '';
  const url = paginaDe(directo);
  const reproductor = directo.enVivo ? reproductorDe(directo, window.location.hostname) : null;
  const hueco = el('div', { clase: 'pantalla__hueco' });
  const aviso = el('p', { clase: 'pantalla__aviso', 'aria-live': 'polite', hidden: true });

  const titulo = directo.enVivo
    ? `Estoy en directo${nombre ? ` en ${nombre}` : ''}`
    : 'Ahora no estoy en directo';
  const siguiente = !directo.enVivo && proximo(horario);
  const portada = el('div', { clase: 'portada' }, [
    el('p', { texto: titulo }),
    siguiente ? el('p', { texto: `Próximo (tu hora): ${escribirTurno(siguiente)}` }) : null,
    directo.ejemplo || (siguiente && horario.ejemplo) ? marcaEjemplo() : null,
  ]);
  hueco.appendChild(portada);

  let boton = null;
  if (reproductor) {
    boton = el('button', { clase: 'petalo', type: 'button' }, [icono('ver'), 'Ver aquí']);
    boton.addEventListener('click', () => {
      /* Twitch exige un marco mínimo: si no cabe, se ofrece el enlace. */
      const min = reproductor.minimo;
      if (min && (hueco.clientWidth < min.ancho || hueco.clientHeight < min.alto)) return;
      const marco = el('iframe', {
        src: reproductor.src, title: `Directo de Lotus Rose en ${nombre}`,
        allow: 'autoplay', allowfullscreen: true,
      });
      vaciar(hueco).appendChild(marco);
      marco.focus();
      window.setTimeout(() => {
        aviso.textContent = '¿No carga? Usa el botón “Ver el directo”.';
        aviso.hidden = false;
      }, ESPERA);
    });
    portada.appendChild(boton);
  }

  let salida = null;
  if (url) {
    salida = enlace(url, { clase: reproductor ? 'petalo petalo--suave' : 'petalo' },
      [directo.enVivo ? 'Ver el directo' : `Seguir en ${nombre || 'mi canal'}`]);
  } else if (directo.ejemplo) {
    salida = el('span', { clase: 'petalo sin-enlace', texto: 'EJEMPLO: falta el enlace' });
  }

  const ramo = (arbol, lado) => el('div', { clase: `ramo ramo--${lado}`, 'aria-hidden': 'true' }, [
    el('img', { src: `arte/vida/ramo-${arbol}.webp`, width: '512', height: '512', alt: '', loading: 'lazy' }),
  ]);
  const caja = el('div', { clase: 'pantalla' }, [
    el('div', { clase: 'pantalla__marco' }, [hueco, ramo('jacaranda', 'izquierda'), ramo('flamboyan', 'derecha')]),
    el('img', { clase: 'pantalla__pasto', src: 'arte/d/pasto.svg', width: '600', height: '56', alt: '', loading: 'lazy' }),
    el('div', { clase: 'pantalla__enlace' }, [salida, aviso]),
  ]);

  if (boton && reproductor.minimo) {
    const medir = () => {
      if (hueco.contains(boton)) {
        boton.hidden = hueco.clientWidth < reproductor.minimo.ancho || hueco.clientHeight < reproductor.minimo.alto;
      }
    };
    window.requestAnimationFrame(medir);
    window.addEventListener('resize', medir);
  }
  return caja;
}

function tabla(horario) {
  const turnos = proximosTurnos(horario).sort((a, b) => a.inicio - b.inicio);
  return el('div', { clase: 'velo velo--d' }, [
    el('h3', {}, ['Horario de la semana ', horario.ejemplo ? marcaEjemplo() : null]),
    el('ul', { clase: 'turnos' }, turnos.map((turno) => el('li', { clase: 'turno' }, [
      el('p', { clase: 'turno__tuya', texto: `Tu hora: ${escribirTurno(turno)}` }),
      el('p', { clase: 'turno__suya', texto: `Hora de Lotus: ${escribirTurno(turno, horario.zona)}` }),
    ]))),
  ]);
}

export function pintarDirecto({ directo, horario }) {
  document.documentElement.classList.toggle('en-directo', directo.enVivo);
  document.querySelector('.en-vivo').hidden = !directo.enVivo;

  if (directo.enVivo) {
    document.querySelector('[data-estado]').textContent = 'Estoy en vivo ahora mismo.';
    document.querySelector('[data-al-directo]').textContent = '¡Estoy en directo! Entra';
  }

  vaciar(document.querySelector('[data-pantalla]'));
  if (directo.enVivo || directo.plataforma || directo.enlace) {
    document.querySelector('[data-pantalla]').appendChild(pantalla(directo, horario));
  }
  const cajaHorario = vaciar(document.querySelector('[data-horario]'));
  if (horario) cajaHorario.appendChild(tabla(horario));
}
