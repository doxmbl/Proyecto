/* E · Árbol de la noche: cada red es una luciérnaga con icono y nombre. */
import { el, icono, enlace, vaciar } from '../dom.js';
import { esEjemplo } from '../datos.js';

const CONOCIDAS = ['tiktok', 'instagram', 'youtube', 'discord', 'facebook', 'twitch', 'kick'];

export function pintarRedes({ redes, perfil }) {
  const lista = vaciar(document.querySelector('[data-redes]'));
  redes.forEach(({ red, usuario, url, ejemplo }) => {
    const clave = red.toLowerCase();
    const hijos = [
      el('span', { clase: 'luciernaga__luz' }, [icono(CONOCIDAS.indexOf(clave) >= 0 ? clave : 'enlace')]),
      el('strong', { texto: red }),
      usuario ? el('small', { texto: usuario }) : null,
      ejemplo && !esEjemplo(usuario) ? el('small', { texto: 'EJEMPLO' }) : null,
    ];
    lista.appendChild(el('li', {}, [enlace(url, { clase: 'luciernaga' }, hijos)]));
  });
  if (!redes.length) {
    lista.hidden = true;
    document.querySelector('[data-redes-texto]').hidden = true;
  }
  if (perfil.gracias) {
    const gracias = document.querySelector('[data-gracias]');
    gracias.textContent = perfil.gracias;
    gracias.hidden = false;
  }
}
