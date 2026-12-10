import { supabase, configurado } from './supabase.js';
import { mensajeError, ocupado, leerParam } from './ui.js';

const destino = new URL('../pages/laser.html', import.meta.url).href;
const form = document.getElementById('form-acceso');
const error = document.getElementById('error-acceso');
const boton = document.getElementById('btn-ingresar');

if (!configurado) {
  document.getElementById('aviso-config').hidden = false;
  boton.disabled = true;
} else {
  const { data } = await supabase.auth.getSession();
  if (data?.session) location.replace(destino);
}

if (leerParam('inactivo')) {
  const aviso = document.getElementById('aviso-estado');
  aviso.textContent = 'Tu usuario está desactivado. Habla con el administrador.';
  aviso.hidden = false;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  error.textContent = '';
  const email = form.email.value.trim();
  const clave = form.clave.value;
  if (!email || !clave) {
    error.textContent = 'Escribe tu correo y tu contraseña.';
    (email ? form.clave : form.email).focus();
    return;
  }
  ocupado(boton, true, 'Ingresando…');
  const { error: err } = await supabase.auth.signInWithPassword({ email, password: clave });
  if (err) {
    ocupado(boton, false);
    error.textContent = mensajeError(err);
    form.clave.select();
    return;
  }
  location.replace(destino);
});
