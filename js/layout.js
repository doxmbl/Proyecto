// Barra superior + navegación común a las páginas internas.
import { requerirSesion, salir } from './auth.js';
import { el, icono, llenar, mensajeError } from './ui.js';

const PAGINAS = [
  { id: 'laser', texto: 'Láser', archivo: 'laser.html', icono: 'laser' },
  { id: 'ventas', texto: 'Ventas', archivo: 'ventas.html', icono: 'ventas' },
  { id: 'stock', texto: 'Stock', archivo: 'stock.html', icono: 'stock' },
  { id: 'caja', texto: 'Caja', archivo: 'caja.html', icono: 'caja' },
  { id: 'ajustes', texto: 'Ajustes', textoVendedor: 'Cuenta', archivo: 'ajustes.html', icono: 'ajustes' },
];

const ruta = (archivo) => new URL(`../pages/${archivo}`, import.meta.url).href;

/**
 * Verifica la sesión, dibuja la barra y devuelve { perfil, esAdmin, main }.
 * Si algo falla, muestra el error en la página.
 */
export async function iniciarPagina(idPagina) {
  const main = document.getElementById('contenido');
  let ctx;
  try {
    ctx = await requerirSesion();
  } catch (error) {
    llenar(main, el('div', { class: 'aviso aviso--error', role: 'alert' },
      el('strong', { text: 'No se pudo cargar tu cuenta.' }),
      el('span', { text: mensajeError(error) }),
    ));
    throw error;
  }

  const { perfil, esAdmin } = ctx;
  const nav = el('nav', { class: 'nav', 'aria-label': 'Secciones' },
    PAGINAS.map((p) =>
      el('a', { href: ruta(p.archivo), 'aria-current': p.id === idPagina ? 'page' : null },
        icono(p.icono), el('span', { text: !esAdmin && p.textoVendedor ? p.textoVendedor : p.texto })),
    ),
  );

  const barra = el('header', { class: 'barra' },
    el('div', { class: 'barra__dentro' },
      el('a', { class: 'marca', href: ruta('laser.html'), translate: 'no' },
        icono('marca'), el('span', { class: 'mano', text: 'Taller Láser' })),
      nav,
      el('div', { class: 'usuario' },
        el('span', { class: 'usuario__nombre', text: perfil.nombre, title: perfil.email ?? '' }),
        el('span', { class: 'usuario__rol', text: esAdmin ? 'Admin' : 'Vendedor' }),
        el('button', { class: 'btn-salir', type: 'button', onclick: salir, text: 'Salir' }),
      ),
    ),
  );

  document.body.classList.add('con-nav');
  document.body.prepend(barra);
  // El enlace "Saltar al contenido" debe ser lo primero.
  const skip = document.querySelector('.skip');
  if (skip) document.body.prepend(skip);

  return { ...ctx, main };
}
