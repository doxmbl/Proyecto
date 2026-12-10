// Barra superior + navegación común a las páginas internas.
// La barra ya viene en el HTML (se ve desde el primer cuadro); aquí solo se completan el nombre, el rol y «Salir».
import { requerirSesion, salir } from './auth.js';
import { el, llenar, mensajeError } from './ui.js';

const $id = (id) => document.getElementById(id);

function pintarUsuario(perfil, esAdmin) {
  const nombre = $id('usuario-nombre');
  nombre.textContent = perfil.nombre;
  nombre.title = perfil.email ?? '';
  $id('usuario-rol').textContent = esAdmin ? 'Admin' : 'Vendedor';
  $id('nav-ajustes').textContent = esAdmin ? 'Ajustes' : 'Cuenta';
}

/** Quita el aviso de «cargando» de la página (aria-busy) cuando ya se ven sus datos. */
export function paginaLista() {
  $id('contenido')?.removeAttribute('aria-busy');
}

/**
 * Verifica la sesión, completa la barra y devuelve { perfil, esAdmin, session, main, confirmado }.
 * Si algo falla, muestra el error en la página.
 */
export async function iniciarPagina() {
  const main = $id('contenido');
  $id('btn-salir').addEventListener('click', salir);
  let ctx;
  try {
    ctx = await requerirSesion();
  } catch (error) {
    paginaLista();
    llenar(main, el('div', { class: 'aviso aviso--error', role: 'alert' },
      el('strong', { text: 'No se pudo cargar tu cuenta.' }),
      el('span', { text: mensajeError(error) }),
    ));
    throw error;
  }
  pintarUsuario(ctx.perfil, ctx.esAdmin);
  // Si cambió el nombre desde la última visita, se actualiza al confirmarlo.
  ctx.confirmado.then((perfil) => perfil && pintarUsuario(perfil, perfil.rol === 'admin')).catch(() => {});
  return { ...ctx, main };
}
