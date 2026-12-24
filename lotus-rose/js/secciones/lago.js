/* A · Lago del loto: bienvenida, juegos y seguidores con su tallo de nivel. */
import { el, vaciar } from '../dom.js';
import { esEjemplo } from '../datos.js';

const numero = (v) => v.toLocaleString('es-PE');

/* Se empieza en el nivel 1 y se sube uno al llegar a cada hito y a la meta. */
export function nivelDe({ cifra, meta, hitos }) {
  const escalones = Array.from(new Set(hitos.concat(meta))).sort((a, b) => a - b);
  const pasados = escalones.filter((escalon) => cifra >= escalon).length;
  return { actual: 1 + pasados, siguiente: escalones[pasados] || null };
}

function tallo({ cifra, meta, hitos }, { actual }) {
  const parte = Math.min(100, (cifra / meta) * 100);
  const barra = el('div', {
    clase: 'tallo', role: 'progressbar', 'aria-label': 'Camino a la próxima meta de seguidores',
    'aria-valuemin': '0', 'aria-valuemax': String(meta), 'aria-valuenow': String(Math.min(cifra, meta)),
    'aria-valuetext': `Nivel ${actual}: ${numero(cifra)} de ${numero(meta)} seguidores`,
  });
  const crecido = el('span', { clase: 'tallo__crecido' });
  crecido.style.width = `${parte}%`;
  barra.appendChild(crecido);
  hitos.forEach((hito) => {
    const nudo = el('span', { clase: hito <= cifra ? 'tallo__nudo tallo__nudo--alcanzado' : 'tallo__nudo' });
    nudo.style.left = `${(hito / meta) * 100}%`;
    barra.appendChild(nudo);
  });
  return barra;
}

export function pintarLago({ perfil, seguidores }) {
  if (perfil.frase) {
    const frase = document.querySelector('[data-frase]');
    frase.textContent = perfil.frase;
    frase.hidden = false;
  }
  if (perfil.juegos.length) {
    const juegos = document.querySelector('[data-juegos]');
    juegos.textContent = perfil.juegos.join(' y ');
    juegos.hidden = false;
  }
  if (perfil.usuarioTikTok && !esEjemplo(perfil.usuarioTikTok)) {
    const juegos = document.querySelector('[data-juegos]');
    juegos.textContent = [juegos.textContent, `TikTok ${perfil.usuarioTikTok}`].filter(Boolean).join(' · ');
    juegos.hidden = false;
  }

  if (seguidores) {
    const caja = vaciar(document.querySelector('[data-seguidores]'));
    const nivel = seguidores.meta ? nivelDe(seguidores) : null;
    caja.appendChild(el('p', {}, [
      el('strong', { texto: numero(seguidores.cifra) }),
      ' seguidores ',
      seguidores.ejemplo ? el('span', { clase: 'ejemplo', texto: 'EJEMPLO' }) : null,
      nivel ? el('span', { clase: 'nivel', texto: `Nivel ${nivel.actual}` }) : null,
    ]));
    if (seguidores.meta) {
      caja.appendChild(tallo(seguidores, nivel));
      caja.appendChild(el('p', {
        clase: 'nota',
        texto: nivel.siguiente
          ? `${nivel.siguiente - seguidores.cifra === 1 ? 'Falta' : 'Faltan'} ${numero(nivel.siguiente - seguidores.cifra)} para el nivel ${nivel.actual + 1} (meta: ${numero(seguidores.meta)})`
          : `¡Meta de ${numero(seguidores.meta)} cumplida!`,
      }));
    }
    caja.hidden = false;
  }
}
