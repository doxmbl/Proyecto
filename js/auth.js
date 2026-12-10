// Sesión y perfil del usuario. Las páginas internas llaman a requerirSesion().
import { supabase, configurado } from './supabase.js';
import { perfilGuardado, guardarPerfil, borrarTodo } from './cache.js';

export const URL_INICIO = new URL('../index.html', import.meta.url).href;

// Detiene la página mientras el navegador cambia de dirección.
const detener = () => new Promise(() => {});
let saliendo = false; // la salida la maneja quien la empezó (con su propio destino)

async function traerPerfil(idUsuario) {
  const { data, error } = await supabase
    .from('perfiles')
    .select('id, nombre, rol, activo, email')
    .eq('id', idUsuario)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function sacar(destino) {
  saliendo = true;
  borrarTodo();
  await supabase.auth.signOut();
  location.replace(destino);
  return detener();
}

/**
 * Devuelve { session, perfil, esAdmin, confirmado }.
 * Si el perfil ya está guardado en este equipo, responde al instante y lo confirma con el servidor en paralelo
 * (`confirmado` es esa promesa). Si la cuenta fue desactivada, saca al usuario; si le cambiaron el rol, recarga.
 * Las reglas de quién ve qué están en la base de datos (RLS): el perfil guardado solo decide qué se dibuja.
 */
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

  const guardado = perfilGuardado(session.user.id);
  const confirmado = traerPerfil(session.user.id).then((perfil) => {
    if (!perfil || !perfil.activo) return sacar(`${URL_INICIO}?inactivo=1`);
    guardarPerfil(perfil);
    if (guardado && guardado.rol !== perfil.rol) {
      location.reload();
      return detener();
    }
    return perfil;
  });

  supabase.auth.onAuthStateChange((evento) => {
    if (evento === 'SIGNED_OUT' && !saliendo) {
      borrarTodo();
      location.replace(URL_INICIO);
    }
  });

  if (guardado) {
    // Sin red, se sigue con lo guardado: las consultas de la página mostrarán su propio error.
    confirmado.catch(() => {});
    return { session, perfil: guardado, esAdmin: guardado.rol === 'admin', confirmado };
  }
  const perfil = await confirmado;
  return { session, perfil, esAdmin: perfil.rol === 'admin', confirmado };
}

export function salir() {
  return sacar(URL_INICIO);
}
