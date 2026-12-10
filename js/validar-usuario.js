// Reglas para crear un usuario. Copia idéntica en supabase/functions/crear-usuario/validar.js (una prueba lo verifica).
export const ROLES = ['vendedor', 'admin'];
export const CLAVE_MINIMA = 6;

/** Devuelve { datos } limpios o { error } con un mensaje en español. */
export function validarNuevoUsuario(cuerpo) {
  if (!cuerpo || typeof cuerpo !== 'object') return { error: 'Faltan los datos del usuario.' };
  const nombre = String(cuerpo.nombre ?? '').trim();
  const email = String(cuerpo.email ?? '').trim().toLowerCase();
  const password = String(cuerpo.password ?? '');
  const rol = String(cuerpo.rol ?? 'vendedor');
  if (!nombre) return { error: 'Escribe el nombre de la persona.' };
  if (nombre.length > 80) return { error: 'El nombre puede tener hasta 80 caracteres.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return { error: 'Escribe un correo válido, por ejemplo ana@gmail.com.' };
  if (password.length < CLAVE_MINIMA) return { error: `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.` };
  if (password.length > 72) return { error: 'La contraseña puede tener hasta 72 caracteres.' };
  if (!ROLES.includes(rol)) return { error: 'El rol debe ser vendedor o admin.' };
  return { datos: { nombre, email, password, rol } };
}

export const MENSAJES = {
  sinSesion: 'Tu sesión venció. Vuelve a ingresar.',
  soloAdmin: 'Solo un administrador activo puede crear usuarios.',
  correoExiste: 'Ya existe un usuario con ese correo.',
  claveDebil: 'La contraseña es muy débil. Usa una más larga o con números.',
  falla: 'No se pudo crear el usuario. Intenta de nuevo.',
};
