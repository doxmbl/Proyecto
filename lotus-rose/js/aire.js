/*
  Todo lo que vuela: hojas, pétalos, polen, chispas y las ondas del agua. Un lienzo fijo que no
  recoge toques, con un grupo fijo de partículas que se reutilizan y dibujos hechos una sola vez.
  Cada fotograma borra únicamente lo que pintó en el anterior.
*/
import { quieto, alCambiarMovimiento, hayExtras } from './estado.js';
import { enCadaPulso, pulso } from './bucle.js';
import { lugares } from './lugares.js';

const LADO = 48; // px de cada dibujo
/* Lo que cae en cada lugar: qué, cada cuántos segundos. */
const AMBIENTE = [['sauce', 0.75], ['cerezo', 0.42], ['glicina', 0.5], ['jacaranda', 0.55], ['luz', 0.4]];
/* Tamaño, caída (px/s), vaivén, peso frente al viento. */
const COMO = {
  sauce: [17, 46, 34, 1], cerezo: [14, 40, 40, 1.2], glicina: [14, 44, 24, 0.9], jacaranda: [15, 40, 30, 1],
  flamboyan: [17, 52, 34, 0.9], noche: [15, 30, 28, 1], luz: [18, -14, 22, 0.5], polen: [8, -8, 26, 1.2], oleada: [100, 0, 0, 0], hierba: [15, 90, 10, 0.6],
};

function dibujar(pintar) {
  const c = document.createElement('canvas');
  c.width = LADO;
  c.height = LADO;
  const g = c.getContext('2d');
  g.translate(LADO / 2, LADO / 2);
  pintar(g);
  return c;
}
const petalo = (claro, medio, borde, muesca) => dibujar((g) => {
  const d = g.createLinearGradient(0, -20, 0, 20);
  d.addColorStop(0, claro);
  d.addColorStop(1, medio);
  g.fillStyle = d;
  g.strokeStyle = borde;
  g.lineWidth = 1.6;
  g.beginPath();
  g.moveTo(0, 20);
  g.bezierCurveTo(-19, 8, -16, -16, -5, -20);
  if (muesca) g.lineTo(0, -14);
  g.lineTo(5, -20);
  g.bezierCurveTo(16, -16, 19, 8, 0, 20);
  g.fill();
  g.stroke();
});
const hoja = (claro, oscuro, ancho) => dibujar((g) => {
  g.fillStyle = claro;
  g.beginPath();
  g.moveTo(-22, 0);
  g.quadraticCurveTo(0, -ancho, 22, 0);
  g.quadraticCurveTo(0, ancho, -22, 0);
  g.fill();
  g.fillStyle = oscuro;
  g.beginPath();
  g.moveTo(-22, 0);
  g.quadraticCurveTo(0, ancho, 22, 0);
  g.fill();
});
const brillo = (nucleo, halo) => dibujar((g) => {
  const d = g.createRadialGradient(0, 0, 0, 0, 0, 23);
  d.addColorStop(0, '#FFFFFF');
  d.addColorStop(0.2, nucleo);
  d.addColorStop(0.45, halo);
  d.addColorStop(1, 'rgba(255, 220, 150, 0)');
  g.fillStyle = d;
  g.fillRect(-24, -24, 48, 48);
});

const resplandor = () => dibujar((g) => {
  const d = g.createRadialGradient(0, 0, 0, 0, 0, 24);
  d.addColorStop(0, 'rgba(255, 244, 214, 0.75)');
  d.addColorStop(0.5, 'rgba(255, 214, 190, 0.32)');
  d.addColorStop(1, 'rgba(255, 190, 210, 0)');
  g.fillStyle = d;
  g.fillRect(-24, -24, 48, 48);
});

function crearDibujos() {
  return {
    sauce: hoja('#A9D3A0', '#5F9A78', 11),
    hierba: hoja('#B9DBA0', '#6FA985', 7),
    cerezo: petalo('#FFE6EE', '#F08FB2', '#B9517F', true),
    glicina: petalo('#D8CDF2', '#8A6CCB', '#5B3F9A', false),
    jacaranda: petalo('#CDBDF0', '#8F73CC', '#5B4590', true),
    flamboyan: petalo('#F0644E', '#B3202C', '#7E1420', false),
    noche: petalo('#FFE9F3', '#E48FC0', '#8A4A86', true),
    oleada: resplandor(),
    luz: brillo('#FFF1C2', 'rgba(255, 214, 130, 0.5)'),
    polen: brillo('#FFE9A0', 'rgba(255, 205, 100, 0.4)'),
  };
}

let soltar = () => {};
let onda = () => {};

/* Una lluvia dentro de una caja de la pantalla: lo que suelta un árbol al sacudirlo. */
export function lluvia(tipo, caja, cuantas) {
  for (let i = 0; i < cuantas; i += 1) {
    soltar(tipo, caja.x + Math.random() * caja.w, caja.y + Math.random() * caja.h, {
      vx: (Math.random() - 0.5) * 130, vy: 20 + Math.random() * 90, espera: Math.random() * 0.5, tam: 0.85 + Math.random() * 0.6,
    });
  }
}
/* Un estallido desde un punto, hacia arriba y a los lados. */
export function estallido(tipos, x, y, cuantas, fuerza = 1) {
  for (let i = 0; i < cuantas; i += 1) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
    const v = (110 + Math.random() * 190) * fuerza;
    soltar(tipos[i % tipos.length], x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v, tam: 0.8 + Math.random() * 0.6 });
  }
}
export const chispa = (tipo, x, y, mas) => soltar(tipo, x, y, mas);
export const ondear = (x, y, ancho) => onda(x, y, ancho);

export function iniciarAire() {
  const lienzo = document.createElement('canvas');
  lienzo.className = 'aire';
  lienzo.setAttribute('aria-hidden', 'true');
  document.body.appendChild(lienzo);
  const g = lienzo.getContext('2d');
  const dibujos = crearDibujos();
  let densidad = 1;
  let tope = 90;
  const grupo = Array.from({ length: 130 }, () => ({ vivo: false }));
  const ondas = Array.from({ length: 6 }, () => ({ vida: 0 }));
  let siguiente = 0;
  let turnoOnda = 0;
  let proxima = 0.2;
  let sucio = []; // cajas pintadas en el fotograma anterior

  const ajustar = () => {
    const movil = window.innerWidth < 768;
    densidad = 1; // lo que vuela es pequeño y suave: más píxeles solo cuestan
    tope = movil ? 60 : 130;
    lienzo.width = Math.round(window.innerWidth * densidad);
    lienzo.height = Math.round(window.innerHeight * densidad);
    sucio = [];
  };
  ajustar();
  window.addEventListener('resize', ajustar);

  soltar = (tipo, x, y, { vx = 0, vy = 0, espera = 0, tam = 1 } = {}) => {
    if (quieto()) return;
    const p = grupo[siguiente];
    siguiente = (siguiente + 1) % tope;
    const [lado, cae, mece, peso] = COMO[tipo];
    Object.assign(p, {
      vivo: true, dibujo: dibujos[tipo], tipo, x, y, vx, vy, espera, lado: lado * tam, cae: cae * (0.7 + Math.random() * 0.6), mece, peso,
      giro: Math.random() * 6.28, vgiro: (Math.random() - 0.5) * 5, fase: Math.random() * 6.28, edad: 0, dura: tipo === 'oleada' ? 0.85 : tipo === 'luz' || tipo === 'polen' ? 1.8 + Math.random() * 1.6 : 7,
    });
  };
  onda = (x, y, ancho = 60) => {
    if (quieto()) return;
    Object.assign(ondas[turnoOnda], { x, y, ancho, vida: 1.5 });
    turnoOnda = (turnoOnda + 1) % ondas.length;
  };

  /* Lo que cae solo, según el lugar que se mira. */
  function caer(dt, y) {
    proxima -= dt * (1 + Math.min(4, pulso.velocidad * 2.2));
    if (proxima > 0) return;
    const medio = y + pulso.alto * 0.5;
    let i = 0;
    lugares.forEach((l) => { if (l.arriba <= medio) i = l.indice; });
    const [tipo, cada] = AMBIENTE[i];
    proxima = cada * (0.6 + Math.random() * 0.8) * (pulso.ancho < 768 ? 1.25 : 0.7) * (hayExtras() ? 1 : 1.8);
    const sube = COMO[tipo][1] < 0;
    let x = Math.random() * pulso.ancho;
    /* Cada árbol suelta desde su sitio: el sauce, por la izquierda; el flamboyán, por la derecha. */
    let especie = tipo;
    if (tipo === 'sauce') x = Math.random() * pulso.ancho * 0.45;
    if (tipo === 'jacaranda' && Math.random() < 0.4) { especie = 'flamboyan'; x = pulso.ancho * (0.6 + Math.random() * 0.4); }
    if (tipo === 'luz' && Math.random() < 0.45) { especie = 'noche'; soltar(especie, x, pulso.alto * 0.1, { vx: 10 }); return; }
    soltar(especie, x, sube ? pulso.alto * (0.35 + Math.random() * 0.5) : -20 + Math.random() * pulso.alto * 0.25, { vx: 10 + Math.random() * 20, tam: 0.7 + Math.random() * 0.5 });
  }

  enCadaPulso(({ dt, y, salto, velocidad, sentido, ahora }) => {
    g.setTransform(densidad, 0, 0, densidad, 0, 0);
    sucio.forEach(([x, yy, w, h]) => g.clearRect(x, yy, w, h));
    sucio = [];
    caer(dt, y);
    const s = ahora / 1000;
    const viento = 14 + 16 * Math.sin(s * 0.5) - Math.min(3, velocidad) * 120 * sentido;
    ondas.forEach((o) => {
      if (o.vida <= 0) return;
      o.vida -= dt;
      o.y -= salto;
      const u = 1 - Math.max(0, o.vida) / 1.5;
      [0, 0.22].forEach((atras) => {
        const w = (u - atras) / (1 - atras);
        if (w <= 0 || w >= 1) return;
        const r = o.ancho * (0.25 + w * 1.1);
        g.globalAlpha = (1 - w) * 0.75;
        g.strokeStyle = '#FFF6E0';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(o.x, o.y, r, r * 0.3, 0, 0, 6.29);
        g.stroke();
      });
      const m = o.ancho * 1.4 + 4;
      sucio.push([o.x - m, o.y - m * 0.34, m * 2, m * 0.68]);
    });
    for (let i = 0; i < tope; i += 1) {
      const p = grupo[i];
      if (!p.vivo) continue;
      if (p.espera > 0) { p.espera -= dt; continue; }
      p.edad += dt;
      const freno = Math.exp(-dt * 1.5);
      p.vx = p.vx * freno + viento * p.peso * (1 - freno);
      p.vy = p.vy * freno + p.cae * (1 - freno);
      p.x += (p.vx + Math.sin(s * 2 + p.fase) * p.mece) * dt;
      p.y += p.vy * dt - salto * (p.tipo === 'oleada' ? 1 : 0.45);
      p.giro += p.vgiro * dt;
      if (p.edad > p.dura || p.y > pulso.alto + 30 || p.y < -pulso.alto * 0.4 || p.x < -50 || p.x > pulso.ancho + 50) { p.vivo = false; continue; }
      const l = p.lado;
      if (p.tipo === 'oleada') {
        g.globalAlpha = Math.sin((p.edad / p.dura) * Math.PI);
        g.drawImage(p.dibujo, p.x - l / 2, p.y - l / 2, l, l);
      } else if (p.tipo === 'luz' || p.tipo === 'polen') {
        g.globalAlpha = Math.min(1, p.edad * 5, (p.dura - p.edad) * 1.6);
        g.drawImage(p.dibujo, p.x - l / 2, p.y - l / 2, l, l);
      } else {
        g.globalAlpha = Math.min(1, p.edad * 6, (p.dura - p.edad) * 1.5);
        /* La hoja también da la vuelta sobre sí misma, no solo gira plana. */
        const cara = 0.35 + 0.65 * Math.abs(Math.cos(s * 1.8 + p.fase));
        const c = Math.cos(p.giro) * densidad;
        const n = Math.sin(p.giro) * densidad;
        g.setTransform(c, n, -n * cara, c * cara, p.x * densidad, p.y * densidad);
        g.drawImage(p.dibujo, -l / 2, -l / 2, l, l);
        g.setTransform(densidad, 0, 0, densidad, 0, 0);
      }
      sucio.push([p.x - l * 0.75 - 1, p.y - l * 0.75 - 1, l * 1.5 + 2, l * 1.5 + 2]);
    }
    g.globalAlpha = 1;
  });

  alCambiarMovimiento((parado) => {
    if (!parado) return;
    grupo.forEach((p) => { p.vivo = false; });
    ondas.forEach((o) => { o.vida = 0; });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, lienzo.width, lienzo.height);
  });
}

/* Con el paisaje quieto, un toque responde con una luz que se enciende y se apaga, sin moverse. */
export function destello(x, y) {
  const nodo = document.createElement('div');
  nodo.className = 'destello';
  nodo.setAttribute('aria-hidden', 'true');
  nodo.style.left = `${x}px`;
  nodo.style.top = `${y}px`;
  document.body.appendChild(nodo);
  const quitar = () => nodo.remove();
  if (!nodo.animate) { quitar(); return; }
  nodo.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: 1100, easing: 'ease-in-out' }).onfinish = quitar;
}
