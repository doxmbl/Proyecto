/* C · Túnel de glicinas: carrusel de TikTok. El reproductor solo se carga al tocar, y uno a la vez. */
import { el, svg, icono, enlace, vaciar } from '../dom.js';

const ESPERA = 8000;

function lotoPortada() {
  const petalo = 'M0 0C-20 -10 -18 -40 0 -54C18 -40 20 -10 0 0Z';
  return svg('svg', { clase: 'portada__loto', viewBox: '-48 -58 96 72', 'aria-hidden': 'true', focusable: 'false' }, [
    ...[-72, 72, -38, 38, 0].map((giro) => svg('path', { d: petalo, fill: '#F4A6C0', stroke: '#9A2F5C', 'stroke-width': 1.2, transform: `rotate(${giro})` })),
    svg('ellipse', { cx: 0, cy: 4, rx: 34, ry: 7, fill: '#8FAE93' }),
  ]);
}

export function pintarVideos({ videos }) {
  const raiz = vaciar(document.querySelector('[data-videos]'));
  if (!videos.length) {
    document.querySelector('[data-videos-texto]').textContent = 'Pronto habrá videos en este túnel.';
    return;
  }

  let abierto = null; // { marco, hueco, portada, temporizador }
  const cerrar = () => {
    if (!abierto) return;
    window.clearTimeout(abierto.temporizador);
    vaciar(abierto.hueco).appendChild(abierto.portada);
    abierto.marco.classList.remove('marco--puesto');
    abierto.aviso.textContent = '';
    abierto = null;
  };

  const marcos = videos.map((video, i) => {
    const hueco = el('div', { clase: 'marco__hueco' });
    const portada = el('div', { clase: 'portada' }, [lotoPortada()]);
    const aviso = el('span', { clase: 'nota', 'aria-live': 'polite' });
    const marco = el('li', { clase: 'marco', 'aria-label': `Video ${i + 1} de ${videos.length}` });

    if (video.id) {
      const boton = el('button', { clase: 'petalo', type: 'button', 'aria-label': `Reproducir ${video.titulo}` }, [icono('ver'), 'Ver video']);
      boton.addEventListener('click', () => {
        cerrar();
        const marcoVideo = el('iframe', {
          src: `https://www.tiktok.com/player/v1/${video.id}`,
          title: `Video de TikTok: ${video.titulo}`, allowfullscreen: true,
        });
        vaciar(hueco).appendChild(marcoVideo);
        marco.classList.add('marco--puesto');
        marcoVideo.focus();
        abierto = {
          marco, hueco, portada, aviso,
          temporizador: window.setTimeout(() => { aviso.textContent = '¿No carga? Usa “Ver en TikTok”.'; }, ESPERA),
        };
      });
      portada.appendChild(boton);
    } else if (video.url) {
      /* Enlace corto: no trae el número del video, así que solo se abre en TikTok. */
      portada.appendChild(enlace(video.url, { clase: 'petalo' }, ['Ver en TikTok']));
    } else {
      portada.appendChild(el('p', { clase: 'ejemplo', texto: 'EJEMPLO: falta el enlace' }));
    }
    hueco.appendChild(portada);

    marco.appendChild(el('img', { clase: 'marco__ramas', src: 'arte/c/marco.svg', width: '320', height: '90', alt: '', loading: 'lazy' }));
    marco.appendChild(hueco);
    marco.appendChild(el('div', { clase: 'pie-marco' }, [
      el('p', { texto: video.titulo }),
      video.url && video.id ? enlace(video.url, {}, ['Ver en TikTok']) : null,
      aviso,
    ]));
    return marco;
  });

  const pista = el('ul', { clase: 'carrusel__pista', tabindex: '0', 'aria-label': 'Videos. Usa las flechas para pasar de uno a otro.' }, marcos);
  const anterior = el('button', { clase: 'petalo petalo--suave', type: 'button', 'aria-label': 'Video anterior' }, [icono('anterior')]);
  const siguiente = el('button', { clase: 'petalo petalo--suave', type: 'button', 'aria-label': 'Video siguiente' }, [icono('siguiente')]);
  const texto = el('span', { 'aria-live': 'polite' });
  const nudos = el('span', { clase: 'nudos', 'aria-hidden': 'true' }, videos.length <= 12 ? videos.map(() => el('i')) : []);
  const mandos = el('div', { clase: 'carrusel__mandos' }, [anterior, el('p', { clase: 'carrusel__posicion' }, [texto, nudos]), siguiente]);
  const carrusel = el('div', { clase: 'carrusel', role: 'group', 'aria-roledescription': 'carrusel', 'aria-label': 'Videos de TikTok' }, [pista, mandos]);

  let actual = 0;
  const marcar = (i) => {
    actual = i;
    const nuevo = `${i + 1} de ${videos.length}`;
    if (texto.textContent !== nuevo) texto.textContent = nuevo;
    Array.prototype.forEach.call(nudos.children, (nudo, k) => nudo.classList.toggle('actual', k === i));
    anterior.setAttribute('aria-disabled', String(i === 0));
    siguiente.setAttribute('aria-disabled', String(i === videos.length - 1));
  };
  const centro = (nodo) => {
    const caja = nodo.getBoundingClientRect();
    return caja.left + caja.width / 2;
  };
  const ir = (i) => {
    const destino = Math.min(videos.length - 1, Math.max(0, i));
    const izquierda = pista.scrollLeft + centro(marcos[destino]) - centro(pista);
    if ('scrollBehavior' in document.documentElement.style) {
      const suave = !document.documentElement.classList.contains('quieto');
      pista.scrollTo({ left: izquierda, behavior: suave ? 'smooth' : 'auto' });
    } else {
      pista.scrollLeft = izquierda;
    }
    marcar(destino);
  };

  let pendiente = false;
  let manual = 0; // mientras dura el desplazamiento pedido con botones, manda el destino
  pista.addEventListener('scroll', () => {
    if (pendiente || Date.now() < manual) return;
    pendiente = true;
    window.requestAnimationFrame(() => {
      pendiente = false;
      const medio = centro(pista);
      let cercano = 0;
      marcos.forEach((marco, i) => {
        if (Math.abs(centro(marco) - medio) < Math.abs(centro(marcos[cercano]) - medio)) cercano = i;
      });
      marcar(cercano);
    });
  }, { passive: true });
  const pedir = (i) => { manual = Date.now() + 600; ir(i); };
  anterior.addEventListener('click', () => pedir(actual - 1));
  siguiente.addEventListener('click', () => pedir(actual + 1));
  pista.addEventListener('keydown', (evento) => {
    if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
    evento.preventDefault();
    pedir(actual + (evento.key === 'ArrowRight' ? 1 : -1));
  });

  raiz.appendChild(carrusel);
  marcar(0);
  /* Si caben todos a la vez, sobran los botones. */
  const medir = () => {
    carrusel.classList.remove('carrusel--entero');
    const ancho = marcos.reduce((suma, m) => suma + m.offsetWidth, 0) + 16 * (marcos.length - 1);
    const entero = ancho <= pista.clientWidth - 2 * 16;
    carrusel.classList.toggle('carrusel--entero', entero);
    pista.style.paddingLeft = entero ? `${(pista.clientWidth - ancho) / 2}px` : '';
    pista.style.paddingRight = pista.style.paddingLeft;
  };
  medir();
  window.addEventListener('resize', medir);
}
