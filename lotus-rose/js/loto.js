/*
  Despierta el loto: cada lugar guarda un pétalo de luz en su árbol. Al sacudirlo vuela al loto de la
  cabecera; con los cinco, el loto florece y el árbol de la noche se enciende con un mensaje.
  El progreso se guarda en el navegador de quien visita y no sale de ahí.
*/
import { el } from './dom.js';
import { quieto } from './estado.js';
import { enCadaPulso, pulso } from './bucle.js';
import { lugares, avance } from './lugares.js';
import { lluvia, estallido } from './aire.js';

const CLAVE = 'lotus-petalos';
const LUGARES = [['#inicio', 'El sauce del lago'], ['#donadores', 'El cerezo'], ['#videos', 'Las glicinas'], ['#directo', 'El jacarandá'], ['#redes', 'El árbol de la noche']];

function leer() {
  try {
    const texto = window.localStorage.getItem(CLAVE) || '';
    return LUGARES.map((_, i) => texto[i] === '1');
  } catch (error) {
    return LUGARES.map(() => false);
  }
}
function guardar(dados) {
  try {
    window.localStorage.setItem(CLAVE, dados.map((d) => (d ? '1' : '0')).join(''));
  } catch (error) {
    /* sin almacenamiento, dura lo que dure la visita */
  }
}

export function iniciarLoto(mensaje) {
  const boton = document.querySelector('.loto');
  const panel = document.getElementById('loto-panel');
  const barra = document.querySelector('.barra');
  const petalos = Array.from(boton.querySelectorAll('.loto__abierto path'));
  const orden = [0, 2, 4, 3, 1]; // de fuera adentro no: se llena de izquierda a derecha
  const cuenta = boton.querySelector('[data-loto-cuenta]');
  const aviso = document.querySelector('[data-loto-aviso]');
  const texto = panel.querySelector('[data-loto-texto]');
  const otra = panel.querySelector('[data-loto-otra]');
  const noche = lugares[4];
  const despertado = document.querySelector('[data-despertado]');
  let dados = leer();
  let volando = 0;
  let alMarcar = () => {};
  let fiesta = 0; // 0 dormido, 1 pendiente de verse, 2 ya celebrado en esta visita
  const lista = LUGARES.map(([lugar, nombre]) => el('li', {}, [el('a', { href: lugar, texto: nombre })]));
  lista.forEach((li) => panel.querySelector('[data-loto-lista]').appendChild(li));
  despertado.querySelector('[data-despertado-mensaje]').textContent = mensaje;
  const cuantos = () => dados.filter(Boolean).length;
  const completo = () => cuantos() === LUGARES.length;

  function pintar() {
    const n = cuantos();
    orden.forEach((cual, i) => petalos[cual].classList.toggle('dado', i < n));
    cuenta.textContent = `${n} de ${LUGARES.length} pétalos`;
    lista.forEach((li, i) => {
      li.classList.toggle('dado', dados[i]);
      li.firstChild.setAttribute('aria-label', `${LUGARES[i][1]}: ${dados[i] ? 'pétalo conseguido' : 'falta su pétalo'}`);
    });
    texto.textContent = completo()
      ? 'Los cinco pétalos están juntos y el árbol de la noche quedó encendido.'
      : 'Cada árbol del valle guarda un pétalo de luz. Tócalos para juntar los cinco.';
    otra.hidden = !n;
    boton.classList.toggle('loto--florecido', completo());
    noche.seccion.classList.toggle('despierto', completo());
    despertado.hidden = !completo();
    alMarcar(dados);
  }

  const abrir = (si) => {
    panel.hidden = !si;
    boton.setAttribute('aria-expanded', String(si));
  };
  boton.hidden = false;
  boton.addEventListener('click', () => abrir(panel.hidden));
  panel.addEventListener('click', (e) => { if (e.target.closest('a')) abrir(false); });
  document.addEventListener('click', (e) => { if (!panel.hidden && !panel.contains(e.target) && !boton.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Escape' || e.key === 'Esc') && !panel.hidden) { abrir(false); boton.focus(); }
  });
  barra.addEventListener('focusout', (e) => { if (e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== boton) abrir(false); });
  otra.addEventListener('click', () => {
    dados = LUGARES.map(() => false);
    fiesta = 0;
    guardar(dados);
    pintar();
    boton.focus();
    abrir(false);
  });

  /* El pétalo sube en arco: una capa lleva lo ancho y otra lo alto, cada una a su ritmo. */
  function volar(x, y, alLlegar) {
    const r = boton.getBoundingClientRect();
    const [fx, fy] = [r.left + r.width / 2, r.top + r.height / 2];
    const dentro = el('i');
    const medio = el('div', { style: null }, [dentro]);
    const nodo = el('div', { clase: 'petalo-luz', 'aria-hidden': 'true' }, [medio]);
    document.body.appendChild(nodo);
    const tiempo = { duration: 1350, fill: 'forwards' };
    nodo.animate([{ transform: `translateX(${x}px)` }, { transform: `translateX(${x + (x > fx ? -1 : 1) * 46}px)`, offset: 0.3 }, { transform: `translateX(${fx}px)` }], { ...tiempo, easing: 'ease-in-out' });
    medio.animate([{ transform: `translateY(${y}px)` }, { transform: `translateY(${y + 54}px)`, offset: 0.24 }, { transform: `translateY(${fy}px)` }], { ...tiempo, easing: 'cubic-bezier(0.45, 0, 0.3, 1)' });
    dentro.animate([{ transform: 'scale(0.2)', opacity: 0 }, { transform: 'scale(1.7) rotate(40deg)', opacity: 1, offset: 0.22 }, { transform: 'scale(1.2) rotate(200deg)', opacity: 1, offset: 0.8 }, { transform: 'scale(0.5) rotate(320deg)', opacity: 0.9 }], tiempo)
      .onfinish = () => {
        nodo.remove();
        alLlegar(fx, fy);
      };
  }

  function llego(fx, fy) {
    pintar();
    const n = cuantos();
    if (!quieto() && boton.animate) {
      boton.animate([{ transform: 'scale(1)' }, { transform: `scale(${completo() ? 1.5 : 1.22})`, offset: 0.35 }, { transform: 'scale(1)' }], { duration: completo() ? 1200 : 520, easing: 'ease-out' });
      estallido(completo() ? ['luz', 'noche', 'cerezo', 'luz'] : ['luz'], fx, fy + 10, completo() ? 26 : 8, completo() ? 0.9 : 0.45);
    }
    if (completo()) {
      fiesta = 1;
      const enLaNoche = avance(noche, pulso.y) > -0.2;
      aviso.textContent = `El loto despertó. ${enLaNoche ? mensaje : 'El árbol de la noche te espera al final del valle.'}`;
      if (!enLaNoche) abrir(true);
    } else aviso.textContent = `Pétalo de luz: ${n} de ${LUGARES.length}.`;
  }

  /* Los cinco juntos y el árbol a la vista: estalla en luz, en tres olas. */
  function celebrar() {
    fiesta = 2;
    const r = noche.seccion.querySelector('.arbol').getBoundingClientRect();
    const [cx, cy] = [r.left + r.width / 2, r.top + r.height * 0.45];
    const caja = { x: Math.max(0, r.left), y: r.top, w: Math.min(r.width, pulso.ancho), h: r.height * 0.7 };
    [0, 320, 760].forEach((cuando, i) => window.setTimeout(() => {
      if (quieto()) return;
      estallido(['luz', 'noche', 'luz'], cx + (i - 1) * r.width * 0.2, cy, 18, 1.5);
      lluvia(i % 2 ? 'noche' : 'luz', caja, 12);
    }, cuando));
    noche.seccion.querySelectorAll('.halo, .savia').forEach((n) => n.animate && n.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.5)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 1900, easing: 'ease-out' },
    ));
    if (despertado.animate) despertado.animate([{ opacity: 0, transform: 'translateY(18px) scale(0.94)' }, { opacity: 1, transform: 'none' }], { duration: 1300, easing: 'ease-out' });
  }
  if (completo()) fiesta = 1;
  enCadaPulso(({ y }) => {
    if (fiesta !== 1 || volando) return;
    if (y > noche.arriba - pulso.alto * 0.25 && noche.vivo) celebrar();
  });

  pintar();
  return {
    alMarcar(oyente) {
      alMarcar = oyente;
      oyente(dados);
    },
    entregar(cual, x, y) {
      if (dados[cual]) return;
      dados = dados.map((d, i) => d || i === cual);
      guardar(dados);
      if (quieto() || !boton.animate) { alMarcar(dados); llego(0, 0); return; }
      volando += 1;
      alMarcar(dados);
      /* Un respiro: primero responde el árbol y enseguida se suelta el pétalo. */
      window.setTimeout(() => volar(x, y, (fx, fy) => { volando -= 1; llego(fx, fy); }), 90);
    },
  };
}
