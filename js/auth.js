// Sesión y perfil del usuario. Las páginas internas llaman a requerirSesion().
import { supabase, configurado } from './supabase.js';

export const URL_INICIO = new URL('../index.html', import.meta.url).href;

// Detiene la página mientras el navegador cambia de dirección.
const detener = () => new Promise(() => {});

export async function requerirSesion() {
  if (!configurado) {
    location.replace(URL_INICIO);
    return detener();
  }
  const { data, error } = await supabase.auth.getSession();
  const session = data?.session;
  if (error || !session) {
    location.replace(URL_INICIO);
    return detener();
  }

  const { data: perfil, error: errPerfil } = await supabase
    .from('perfiles')
    .select('id, nombre, rol, activo, email')
    .eq('id', session.user.id)
    .maybeSingle();

  if (errPerfil) throw errPerfil;
  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut();
    location.replace(`${URL_INICIO}?inactivo=1`);
    return detener();
  }

  supabase.auth.onAuthStateChange((evento) => {
    if (evento === 'SIGNED_OUT') location.replace(URL_INICIO);
  });

  return { session, perfil, esAdmin: perfil.rol === 'admin' };
}

export async function salir() {
  await supabase.auth.signOut();
  location.replace(URL_INICIO);
}
