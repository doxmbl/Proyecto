/*
  Mariposas azules y rosadas que siguen al cursor o al dedo con un retraso natural (un muelle con
  freno). Son adorno: van en una capa que no recoge toques, escuchan sin frenar el desplazamiento
  y, cuando nadie se mueve, se van. Con movimiento reducido o pausado no existen, y si los
  fotogramas van lentos se quitan.
*/
import { el, svg } from './dom.js';
import { quieto, alCambiarMovimiento, hayExtras, alQuitarExtras } from './estado.js';
import { enCadaPulso } from './bucle.js';

const DESCANSO = 3.5; // s sin mover nada antes de irse
const COLORES = {
  azul: ['#9CCBF5', '#CBE4FB', '#4A6FB5'],
  rosa: ['#F4A6C0', '#FBD0DE', '#9A2F5C'],
};

function dibujo([ala, clara, mancha]) {
  const lado = (espejo) => svg('g', espejo ? { transform: 'scale(-1 1)' } : {}, [
    svg('path', { d: 'M1 -2C5 -15 20 -17 19 -8C18 -1 10 1 1 1Z', fill: ala, stroke: '#6B4A78', 'stroke-width': 1 }),
    svg('path', { d: 'M1 1C10 1 16 5 13 11C10 16 3 12 1 3Z', fill: clara, stroke: '#6B4A78', 'stroke-width': 1 }),
    svg('circle', { cx: 13, cy: -8, r: 2.6, fill: mancha }),
    svg('circle', { cx: 8, cy: 7, r: 1.6, fill: mancha }),
  ]);
  return svg('svg', { viewBox: '-21 -17 42 34', focusable: 'false' }, [
    lado(false), lado(true),
    svg('path', { d: 'M0 -6Q-2 -12 -6 -14M0 -6Q2 -12 6 -14', fill: 'none', stroke: '#3A2147', 'stroke-width': 0.9, 'stroke-linecap': 'round' }),
    svg('ellipse', { cx: 0, cy: 1, rx: 1.6, ry: 8, fill: '#3A2147' }),
  ]);
}

export function iniciarMariposas() {
  if (!window.requestAnimationFrame) return;
  const movil = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  const colores = movil ? ['azul', 'rosa'] : ['azul', 'rosa', 'azul', 'rosa'];
  let capa = null;
  let bichos = [];
  let meta = null; // { x, y, alza }: hacia dónde van
  let ultimo = 0;
  let tiempo = 0;

  /* Se crean con el primer movimiento y entran volando desde los lados. */
  function crear() {
    capa = el('div', { clase: 'mariposas', 'aria-hidden': 'true' });
    bichos = colores.map((color, i) => {
      const nodo = el('div', { clase: `mariposa mariposa--${color}` }, [dibujo(COLORES[color])]);
      capa.appendChild(nodo);
      return {
        nodo, x: i % 2 ? window.innerWidth + 30 : -30, y: meta.y - 120 + i * 60, vx: 0, vy: 0, fase: i * 2.4,
        /* Cada una con su pereza: no van en formación. */
        fuerza: 9 - i * 1.4, freno: 3.6 - i * 0.3, radio: (movil ? 30 : 36) + i * 11,
      };
    });
    document.body.appendChild(capa);
  }

  function cuadro({ ahora, dt }) {
    const parada = (ahora - ultimo) / 1000;
    if (!capa || parada > DESCANSO + 1) return; // ya se desvanecieron
    tiempo += dt;
    const reposo = parada > DESCANSO;
    capa.classList.toggle('mariposas--fuera', reposo);
    bichos.forEach((b) => {
      const giro = tiempo * (1.3 + b.fase * 0.08) + b.fase;
      /* Revolotean alrededor del punto, algo por encima, para no tapar lo que se toca. */
      const x = meta.x + Math.cos(giro) * b.radio;
      const y = meta.y - meta.alza + Math.sin(giro * 1.7) * b.radio * 0.5;
      b.vx = (b.vx + (x - b.x) * b.fuerza * dt) * Math.exp(-b.freno * dt);
      b.vy = (b.vy + (y - b.y) * b.fuerza * dt) * Math.exp(-b.freno * dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const inclina = Math.max(-35, Math.min(35, b.vx * 0.12));
      const bamboleo = Math.sin(tiempo * 9 + b.fase) * 3;
      b.nodo.style.transform = `translate3d(${b.x.toFixed(1)}px, ${(b.y + bamboleo).toFixed(1)}px, 0) rotate(${inclina.toFixed(1)}deg)`;
    });
  }

  function seguir(x, y, alza) {
    if (quieto() || !hayExtras()) return;
    meta = { x, y, alza };
    ultimo = window.performance.now();
    if (!capa) crear();
  }

  /* El ratón avisa con pointermove; el dedo, con touch, que sigue llegando mientras la página se desplaza. */
  const raton = (e) => {
    /* Con el paisaje moviéndose debajo, el navegador repite el aviso aunque la mano esté quieta. */
    if (e.pointerType === 'touch' || (capa && e.clientX === meta.x && e.clientY === meta.y)) return;
    seguir(e.clientX, e.clientY, 22);
  };
  const dedo = (e) => {
    const t = e.touches[0];
    if (t) seguir(t.clientX, t.clientY, 70);
  };
  const eventos = [['pointermove', raton], ['pointerdown', raton], ['touchstart', dedo], ['touchmove', dedo]];
  eventos.forEach(([tipo, oyente]) => window.addEventListener(tipo, oyente, { passive: true }));

  function quitar() {
    if (capa) capa.remove();
    capa = null;
    bichos = [];
  }
  enCadaPulso(cuadro);
  alCambiarMovimiento((parado) => { if (parado) quitar(); });
  alQuitarExtras(() => {
    eventos.forEach(([tipo, oyente]) => window.removeEventListener(tipo, oyente, { passive: true }));
    quitar();
  });
}
