// Ajustes: máquinas y usuarios (solo admin) y cambio de contraseña (todos).
import { supabase } from './supabase.js';
import { iniciarPagina, paginaLista } from './layout.js';
import { el, llenar, soles, fmtHM, pad2, num, avisar, mensajeError, ocupado, confirmar } from './ui.js';
import { validarNuevoUsuario, CLAVE_MINIMA } from './validar-usuario.js';

const { perfil, esAdmin, session } = await iniciarPagina('ajustes');
const $id = (id) => document.getElementById(id);

$id('mi-correo').textContent = `Cuenta: ${perfil.email ?? session.user.email ?? ''}`;
$id('clave-usuario').value = perfil.email ?? session.user.email ?? '';

for (const dlg of document.querySelectorAll('dialog')) {
  dlg.querySelector('[data-cerrar]')?.addEventListener('click', () => dlg.close());
}

/* ---------- Contraseña ---------- */
$id('form-clave').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const err = $id('error-clave');
  err.textContent = '';
  const nueva = form.nueva.value;
  if (nueva.length < CLAVE_MINIMA) { err.textContent = `La contraseña debe tener al menos ${CLAVE_MINIMA} caracteres.`; form.nueva.focus(); return; }
  if (nueva !== form.repetir.value) { err.textContent = 'Las dos contraseñas no coinciden.'; form.repetir.focus(); return; }
  const boton = $id('btn-clave');
  ocupado(boton, true);
  const { error } = await supabase.auth.updateUser({ password: nueva });
  ocupado(boton, false);
  if (error) { err.textContent = mensajeError(error); return; }
  form.reset();
  avisar('Contraseña cambiada. Úsala la próxima vez que ingreses.');
});

if (!esAdmin) {
  $id('titulo-pagina').textContent = 'Mi cuenta';
  $id('subtitulo').textContent = perfil.nombre;
  $id('solo-admin').hidden = false;
  paginaLista();
} else {
  $id('zona-maquinas').hidden = false;
  $id('zona-usuarios').hidden = false;
  iniciarAdmin().finally(paginaLista);
}

function iniciarAdmin() {
  /* ---------- Máquinas ---------- */
  let maquinas = [];
  let editando = null;
  const form = $id('form-maquina');

  async function cargarMaquinas() {
    const { data, error } = await supabase.from('maquinas').select('*').order('orden').order('nombre');
    if (error) { llenar($id('maquinas'), el('tr', {}, el('td', { colspan: 6 }, mensajeError(error)))); return; }
    maquinas = data;
    if (!data.length) {
      llenar($id('maquinas'), el('tr', {}, el('td', { colspan: 6, class: 'vacio', text: 'Todavía no hay máquinas. Agrega la primera con «+ Máquina».' })));
      return;
    }
    llenar($id('maquinas'), data.map((m) => el('tr', {},
      el('td', { class: 'principal', text: m.nombre }),
      el('td', { class: 'num', 'data-etiqueta': 'Tarifa:', text: `${soles(m.tarifa_minuto)}/min` }),
      el('td', { class: 'num', 'data-etiqueta': 'Meta perdida:', text: m.meta_perdida_min == null ? 'No se mide' : `${m.meta_perdida_min} min` }),
      el('td', { class: 'num', 'data-etiqueta': 'Última lectura:', text: fmtHM(m.ultima_lectura_min) }),
      el('td', {}, el('span', { class: `insignia ${m.activa ? 'insignia--verde' : 'insignia--gris'}`, text: m.activa ? 'Activa' : 'Desactivada' })),
      el('td', { class: 'acciones' },
        el('button', { class: 'btn btn--secundario btn--chico', type: 'button', 'aria-label': `Editar ${m.nombre}`, onclick: () => abrir(m), text: 'Editar' })),
    )));
  }

  function abrir(m = null) {
    editando = m;
    form.reset();
    $id('error-maquina').textContent = '';
    $id('dlg-maquina-titulo').textContent = m ? `Editar ${m.nombre}` : 'Agregar máquina';
    form.nombre.value = m?.nombre ?? '';
    form.tarifa.value = Number(m?.tarifa_minuto ?? 1).toFixed(2);
    form.medir.checked = !m || m.meta_perdida_min != null;
    form.meta.value = m?.meta_perdida_min ?? 20;
    form.meta.disabled = !form.medir.checked;
    $id('btn-borrar-maquina').hidden = !m;
    form.orden.value = m?.orden ?? maquinas.length;
    form.lh.value = m?.ultima_lectura_min == null ? '' : Math.floor(m.ultima_lectura_min / 60);
    form.lm.value = m?.ultima_lectura_min == null ? '' : pad2(m.ultima_lectura_min % 60);
    form.activa.checked = m?.activa ?? true;
    $id('dlg-maquina').showModal();
    form.nombre.focus();
  }
  $id('btn-nueva-maquina').addEventListener('click', () => abrir());
  form.medir.addEventListener('change', () => {
    form.meta.disabled = !form.medir.checked;
    if (form.medir.checked) form.meta.focus();
  });

  // Borrar solo si la máquina no tiene sesiones; si tiene, se ofrece desactivarla (el historial se conserva).
  $id('btn-borrar-maquina').addEventListener('click', async () => {
    const m = editando;
    if (!m) return;
    const err = $id('error-maquina');
    err.textContent = '';
    const boton = $id('btn-borrar-maquina');
    ocupado(boton, true);
    const { count, error: errCuenta } = await supabase.from('sesiones_laser')
      .select('id', { count: 'exact', head: true }).eq('maquina_id', m.id);
    ocupado(boton, false);
    if (errCuenta) { err.textContent = mensajeError(errCuenta); return; }
    $id('dlg-maquina').close();
    if (count > 0) {
      if (!m.activa) {
        avisar(`«${m.nombre}» tiene ${count} ${count === 1 ? 'sesión registrada' : 'sesiones registradas'} y no se puede borrar. Ya está desactivada.`, 'error');
        return;
      }
      const desactivar = await confirmar({
        titulo: `«${m.nombre}» no se puede borrar`,
        mensaje: `Tiene ${count} ${count === 1 ? 'sesión registrada' : 'sesiones registradas'} y se perdería el historial y los reportes. Puedes desactivarla: dejará de aparecer en Láser y sus sesiones se conservan.`,
        aceptar: 'Desactivarla',
      });
      if (!desactivar) return;
      const { error } = await supabase.from('maquinas').update({ activa: false }).eq('id', m.id);
      if (error) { avisar(mensajeError(error), 'error'); return; }
      avisar(`Máquina «${m.nombre}» desactivada.`);
      cargarMaquinas();
      return;
    }
    const ok = await confirmar({
      titulo: `¿Borrar ${m.nombre}?`,
      mensaje: 'No tiene sesiones registradas. Se borrará para siempre.',
      aceptar: 'Sí, borrar',
    });
    if (!ok) return;
    const { data, error } = await supabase.from('maquinas').delete().eq('id', m.id).select('id');
    if (error) { avisar(mensajeError(error), 'error'); return; }
    if (!data?.length) { avisar('No se pudo borrar la máquina. Vuelve a cargar la página e inténtalo otra vez.', 'error'); return; }
    avisar(`Máquina «${m.nombre}» borrada.`);
    cargarMaquinas();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $id('error-maquina');
    const nombre = form.nombre.value.trim();
    const tarifa = num(form.tarifa.value);
    const medir = form.medir.checked;
    const meta = medir ? num(form.meta.value) : null;
    const orden = num(form.orden.value || 0);
    const lh = num(form.lh.value), lm = num(form.lm.value || 0);
    if (!nombre) { err.textContent = 'Escribe el nombre de la máquina.'; form.nombre.focus(); return; }
    if (!(tarifa >= 0)) { err.textContent = 'La tarifa debe ser un número, por ejemplo 1.00.'; form.tarifa.focus(); return; }
    if (medir && (!Number.isInteger(meta) || meta < 0)) { err.textContent = 'La meta debe ser un número entero de minutos.'; form.meta.focus(); return; }
    if (!Number.isInteger(orden)) { err.textContent = 'El orden debe ser un número entero.'; form.orden.focus(); return; }
    let ultima = null;
    if (form.lh.value.trim()) {
      if (!Number.isInteger(lh) || lh < 0 || !Number.isInteger(lm) || lm < 0 || lm > 59) {
        err.textContent = 'Revisa la última lectura: horas enteras y minutos de 0 a 59.';
        form.lh.focus();
        return;
      }
      ultima = lh * 60 + lm;
    }
    const fila = { nombre, tarifa_minuto: tarifa, meta_perdida_min: meta, orden, ultima_lectura_min: ultima, activa: form.activa.checked };
    if (editando && editando.activa && !fila.activa) {
      const ok = await confirmar({
        titulo: `¿Desactivar ${editando.nombre}?`,
        mensaje: 'Dejará de aparecer en Láser. Sus sesiones anteriores se conservan.',
        aceptar: 'Sí, desactivar',
      });
      if (!ok) return;
    }
    const boton = $id('btn-guardar-maquina');
    ocupado(boton, true);
    const { error } = editando
      ? await supabase.from('maquinas').update(fila).eq('id', editando.id)
      : await supabase.from('maquinas').insert(fila);
    ocupado(boton, false);
    if (error) { err.textContent = mensajeError(error); return; }
    $id('dlg-maquina').close();
    avisar(editando ? `Máquina «${nombre}» actualizada.` : `Máquina «${nombre}» agregada.`);
    cargarMaquinas();
  });

  /* ---------- Usuarios ---------- */
  let usuario = null;
  const formU = $id('form-usuario');

  async function cargarUsuarios() {
    const { data, error } = await supabase.from('perfiles').select('id, nombre, email, rol, activo').order('nombre');
    if (error) { llenar($id('usuarios'), el('tr', {}, el('td', { colspan: 5 }, mensajeError(error)))); return; }
    llenar($id('usuarios'), data.map((u) => el('tr', {},
      el('td', { class: 'principal' }, u.nombre, u.id === perfil.id ? el('span', { class: 'suave', text: ' (tú)' }) : null),
      el('td', { 'data-etiqueta': 'Correo:', text: u.email ?? '—' }),
      el('td', {}, el('span', { class: `insignia ${u.rol === 'admin' ? '' : 'insignia--gris'}`, text: u.rol === 'admin' ? 'Admin' : 'Vendedor' })),
      el('td', {}, el('span', { class: `insignia ${u.activo ? 'insignia--verde' : 'insignia--rojo'}`, text: u.activo ? 'Activo' : 'Sin acceso' })),
      el('td', { class: 'acciones' },
        el('button', { class: 'btn btn--secundario btn--chico', type: 'button', 'aria-label': `Editar ${u.nombre}`, onclick: () => abrirUsuario(u), text: 'Editar' })),
    )));
  }

  function abrirUsuario(u) {
    usuario = u;
    formU.reset();
    $id('error-usuario').textContent = '';
    $id('dlg-usuario-titulo').textContent = `Editar ${u.nombre}`;
    $id('usuario-correo').textContent = u.email ?? '';
    formU.nombre.value = u.nombre;
    formU.querySelector(`input[name="rol"][value="${u.rol === 'admin' ? 'admin' : 'vendedor'}"]`).checked = true;
    formU.activo.checked = u.activo;
    $id('dlg-usuario').showModal();
    formU.nombre.focus();
  }

  formU.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $id('error-usuario');
    const nombre = formU.nombre.value.trim();
    const rol = formU.querySelector('input[name="rol"]:checked')?.value ?? 'vendedor';
    if (!nombre) { err.textContent = 'Escribe el nombre de la persona.'; formU.nombre.focus(); return; }
    const cambios = { nombre, rol, activo: formU.activo.checked };
    if (usuario.activo && !cambios.activo) {
      const ok = await confirmar({
        titulo: `¿Quitar el acceso a ${usuario.nombre}?`,
        mensaje: 'Ya no podrá ingresar. Sus ventas y sesiones se conservan en los reportes.',
        aceptar: 'Sí, quitar acceso',
      });
      if (!ok) return;
    }
    const boton = $id('btn-guardar-usuario');
    ocupado(boton, true);
    const { error } = await supabase.from('perfiles').update(cambios).eq('id', usuario.id);
    ocupado(boton, false);
    if (error) { err.textContent = mensajeError(error); return; }
    $id('dlg-usuario').close();
    avisar(`Usuario «${nombre}» actualizado.`);
    if (usuario.id === perfil.id && (rol !== 'admin' || !cambios.activo)) {
      location.reload();
      return;
    }
    cargarUsuarios();
  });

  /* ---------- Nuevo usuario (Edge Function crear-usuario) ---------- */
  const formN = $id('form-nuevo-usuario');
  $id('btn-nuevo-usuario').addEventListener('click', () => {
    formN.reset();
    formN.password.type = 'password';
    $id('error-nuevo-usuario').textContent = '';
    $id('dlg-nuevo-usuario').showModal();
    formN.nombre.focus();
  });
  $id('nu-mostrar').addEventListener('change', (e) => { formN.password.type = e.currentTarget.checked ? 'text' : 'password'; });

  formN.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $id('error-nuevo-usuario');
    err.textContent = '';
    const datos = {
      nombre: formN.nombre.value.trim(),
      email: formN.email.value.trim().toLowerCase(),
      password: formN.password.value,
      rol: formN.querySelector('input[name="rol"]:checked')?.value ?? 'vendedor',
    };
    const { error: invalido } = validarNuevoUsuario(datos);
    if (invalido) {
      err.textContent = invalido;
      const campo = /nombre/i.test(invalido) ? formN.nombre : /correo/i.test(invalido) ? formN.email : /contraseña/i.test(invalido) ? formN.password : null;
      campo?.focus();
      return;
    }
    const boton = $id('btn-crear-usuario');
    ocupado(boton, true);
    const { data, error } = await supabase.functions.invoke('crear-usuario', { body: datos });
    ocupado(boton, false);
    if (error) { err.textContent = await mensajeFuncion(error); return; }
    $id('dlg-nuevo-usuario').close();
    avisar(`Usuario «${data?.usuario?.nombre ?? datos.nombre}» creado. Ya puede ingresar con ${datos.email}.`);
    cargarUsuarios();
  });

  return Promise.all([cargarMaquinas(), cargarUsuarios()]);
}

/** Mensaje claro para un error de supabase.functions.invoke. */
async function mensajeFuncion(error) {
  const respuesta = error?.context;
  if (respuesta && typeof respuesta.json === 'function') {
    try {
      const cuerpo = await respuesta.clone().json();
      if (cuerpo?.error) return cuerpo.error;
    } catch { /* sin cuerpo JSON */ }
    if (respuesta.status === 401) return 'Tu sesión venció. Vuelve a ingresar.';
    if (respuesta.status === 404) return 'La función para crear usuarios no está instalada en Supabase.';
  }
  if (error?.name === 'FunctionsFetchError') return 'Sin conexión con el servidor. Revisa tu internet e intenta de nuevo.';
  return mensajeError(error);
}
