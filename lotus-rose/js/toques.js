/*
  Todos los toques de la página pasan por aquí. Un toque siempre da algo: primero el caballo, luego
  un animal, luego un árbol; y si no hay nada, el suelo o el agua responden y el caballo acude.
  Se escucha `click`: con el dedo, bajar la página nunca llega a ser uno. Nada se cancela.
*/

/* Lo que responde por sí mismo (o lo parece, como un botón de EJEMPLO): ahí el toque no es para el paisaje. */
export const CONTROLES = 'a, button:not(.arbol), .sin-enlace, input, select, textarea, label, summary, iframe, .marco, .pantalla__hueco, .turno, .loto-panel, .menu, .barra';
const ARRASTRE = 12; // px

export function iniciarToques({ caballo, animales, arboles, suelo, farol }) {
  let abajo = null;
  document.addEventListener('mousedown', (e) => { abajo = { x: e.clientX, y: e.clientY }; }, { passive: true });
  document.addEventListener('click', (e) => {
    const [x, y] = [e.clientX, e.clientY];
    const arrastre = abajo && e.detail > 0 && Math.hypot(x - abajo.x, y - abajo.y) > ARRASTRE;
    abajo = null;
    const objetivo = e.target instanceof Element ? e.target : document.body;
    if (arrastre || objetivo.closest(CONTROLES)) return;
    const boton = objetivo.closest('.arbol');
    /* Con el teclado no hay punto: se sacude el árbol del botón. */
    if (boton && e.detail === 0) { arboles.sacudir(boton); return; }
    if (caballo.tocado(x, y)) { caballo.relinchar(); return; }
    if (objetivo.closest('.farol, .puesto')) { farol(objetivo.closest('.farol, .puesto'), x, y); return; }
    if (animales.tocar(x, y)) return;
    if (!objetivo.closest('.vereda') && arboles.tocar(x, y)) { caballo.mirarA(x); return; }
    suelo(x, y);
    caballo.ir(x);
  }, { passive: true });

  /* Con ratón, la mano dice qué se puede tocar. Se mira como mucho diez veces por segundo. */
  let ultima = 0;
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || e.timeStamp - ultima < 100) return;
    ultima = e.timeStamp;
    const objetivo = e.target instanceof Element ? e.target : document.body;
    const libre = !objetivo.closest(CONTROLES);
    const hay = libre && (caballo.tocado(e.clientX, e.clientY) || animales.hay(e.clientX, e.clientY) || arboles.hay(e.clientX, e.clientY));
    document.documentElement.classList.toggle('se-toca', Boolean(hay));
  }, { passive: true });
}
