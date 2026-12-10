// Memoria local (localStorage) para mostrar al instante lo último que se vio y actualizarlo en segundo plano.
// Todo va por usuario: una persona nunca ve lo guardado por otra en el mismo equipo, y al salir se borra.
const PREFIJO = 'taller.';
const VERSION = 1;

export const CLAVE_PERFIL = `${PREFIJO}perfil`; // la lee también el script de la barra en cada página

const leer = (clave) => {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? 'null');
  } catch {
    return null;
  }
};
const escribir = (clave, valor) => {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch { /* sin espacio o modo privado: se sigue sin memoria */ }
};

/** Perfil guardado de este usuario (o null). */
export function perfilGuardado(idUsuario) {
  const p = leer(CLAVE_PERFIL);
  return p && p.id === idUsuario ? p : null;
}

export function guardarPerfil(perfil) {
  const { id, nombre, rol, activo, email } = perfil;
  escribir(CLAVE_PERFIL, { id, nombre, rol, activo, email });
}

/** Datos guardados con `clave` por este usuario, o null. */
export function datosGuardados(idUsuario, clave) {
  const d = leer(`${PREFIJO}${idUsuario}.${clave}`);
  return d && d.v === VERSION ? d.datos : null;
}

export function guardarDatos(idUsuario, clave, datos) {
  escribir(`${PREFIJO}${idUsuario}.${clave}`, { v: VERSION, datos });
}

/** Borra todo lo guardado por el sistema (al salir o si la cuenta ya no está activa). */
export function borrarTodo() {
  try {
    for (const clave of Object.keys(localStorage)) if (clave.startsWith(PREFIJO)) localStorage.removeItem(clave);
  } catch { /* nada que borrar */ }
}
