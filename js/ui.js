// Utilidades de interfaz: nodos seguros (sin innerHTML), formatos, avisos y diálogos.
import { ZONA_HORARIA } from './config.js';

/* ---------- Nodos ---------- */

/**
 * Crea un elemento de forma segura.
 * el('button', { class: 'btn', type: 'button', onclick: fn, 'aria-label': 'Quitar' }, 'Texto', otroNodo)
 */
// Se escriben siempre como atributo (como propiedad no funcionan igual).
const ATRIBUTOS = new Set(['list', 'form', 'translate', 'style', 'role']);

export function el(tag, props = {}, ...hijos) {
  const nodo = document.createElement(tag);
  for (const [clave, valor] of Object.entries(props ?? {})) {
    if (valor === undefined || valor === null || valor === false) continue;
    if (clave === 'class') nodo.className = valor;
    else if (clave === 'text') nodo.textContent = valor;
    else if (clave === 'dataset') Object.assign(nodo.dataset, valor);
    else if (clave.startsWith('on') && typeof valor === 'function') nodo.addEventListener(clave.slice(2), valor);
    else if (clave in nodo && !clave.includes('-') && !ATRIBUTOS.has(clave)) nodo[clave] = valor;
    else nodo.setAttribute(clave, valor === true ? '' : String(valor));
  }
  agregar(nodo, hijos);
  return nodo;
}

function agregar(nodo, hijos) {
  for (const hijo of hijos.flat(Infinity)) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    nodo.append(hijo instanceof Node ? hijo : document.createTextNode(String(hijo)));
  }
}

/** Reemplaza el contenido de un nodo. */
export function llenar(nodo, ...hijos) {
  nodo.replaceChildren();
  agregar(nodo, hijos);
  return nodo;
}

export const $ = (sel, raiz = document) => raiz.querySelector(sel);
export const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];

/* ---------- Íconos (trazos estilo Lucide, decorativos) ---------- */
const ICONOS = {
  marca: ['M12 2v4', 'M12 18v4', 'M4.9 4.9l2.8 2.8', 'M16.3 16.3l2.8 2.8', 'M2 12h4', 'M18 12h4', 'M4.9 19.1l2.8-2.8', 'M16.3 7.7l2.8-2.8', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  laser: ['M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z'],
  ventas: ['M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z', 'M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8', 'M12 17.5v-11'],
  stock: ['m7.5 4.27 9 5.15', 'M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z', 'm3.3 7 8.7 5 8.7-5', 'M12 22V12'],
  caja: ['M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1', 'M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4'],
  ajustes: ['M21 4h-7', 'M10 4H3', 'M21 12h-9', 'M8 12H3', 'M21 20h-5', 'M12 20H3', 'M14 2v4', 'M8 10v4', 'M16 18v4'],
  buscar: ['M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', 'm21 21-4.3-4.3'],
  mas: ['M5 12h14', 'M12 5v14'],
  basura: ['M3 6h18', 'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6', 'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2'],
  cerrar: ['M18 6 6 18', 'm6 6 12 12'],
  descargar: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
  lapiz: ['M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z'],
};

export function icono(nombre, clase = '') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  if (clase) svg.setAttribute('class', clase);
  for (const d of ICONOS[nombre] ?? []) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', d);
    svg.append(p);
  }
  return svg;
}

/* ---------- Formatos ---------- */
const fmtSoles = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 });
const fmtNumero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });

export const soles = (n) => fmtSoles.format(Number(n) || 0);
export const numero = (n) => fmtNumero.format(Number(n) || 0);
export const pad2 = (n) => String(n).padStart(2, '0');

/** 194203 → "3236:43" */
export function fmtHM(minutos) {
  if (minutos === null || minutos === undefined || Number.isNaN(minutos)) return '—';
  const m = Math.round(Number(minutos));
  return `${Math.floor(m / 60)}:${pad2(m % 60)}`;
}

/** 156 → "2 h 36 min" */
export function fmtDuracion(minutos) {
  const m = Math.round(Number(minutos) || 0);
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

/** Convierte texto a número aceptando coma decimal. Vacío → NaN. */
export function num(valor) {
  const v = String(valor ?? '').trim().replace(',', '.');
  return v === '' ? NaN : Number(v);
}

export const ETIQUETA_METODO = {
  efectivo: 'Efectivo', yape: 'Yape', plin: 'Plin', transferencia: 'Transferencia', tarjeta: 'Tarjeta',
};
export const METODOS = Object.keys(ETIQUETA_METODO);

/* ---------- Fechas (zona del negocio) ---------- */
const fmtISO = new Intl.DateTimeFormat('en-CA', { timeZone: ZONA_HORARIA, year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtLarga = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const fmtCorta = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'UTC' });
const fmtHora = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: ZONA_HORARIA });

export const hoyISO = () => fmtISO.format(new Date());
export function sumarDias(iso, dias) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}
export const fechaLarga = (iso) => fmtLarga.format(new Date(`${iso}T00:00:00Z`));
export const fechaCorta = (iso) => fmtCorta.format(new Date(`${iso}T00:00:00Z`));
export const hora = (ts) => fmtHora.format(new Date(ts));

/* ---------- Texto ---------- */
export const normalizar = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

export function nombreProducto(p) {
  return [p.material, p.espesor].filter(Boolean).join(' ');
}

/* ---------- Errores de Supabase en lenguaje claro ---------- */
export function mensajeError(error) {
  if (!error) return '';
  const msg = String(error.message ?? error);
  const code = error.code ?? '';
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(msg))
    return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
  if (/invalid login credentials/i.test(msg)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(msg)) return 'Tu correo aún no está confirmado. Pide al administrador que lo confirme en Supabase.';
  if (/should be different from the old password|same_password/i.test(msg)) return 'La nueva contraseña debe ser distinta de la actual.';
  if (/password should be at least|weak_password/i.test(msg)) return 'La contraseña es muy corta o muy simple. Usa al menos 6 caracteres.';
  if (/reauthentication|reauthenticate/i.test(msg)) return 'Por seguridad, sal y vuelve a ingresar antes de cambiar la contraseña.';
  if (code === '42501' || /row-level security|permission denied/i.test(msg))
    return 'No tienes permiso para hacer esto. Si crees que es un error, avisa al administrador.';
  if (code === '23505') return 'Ya existe un registro igual. Revisa que no esté repetido.';
  if (code === '23503') return 'No se puede borrar porque tiene movimientos registrados. Desactívalo en su lugar.';
  if (code === '23514') return 'Algún dato no es válido (por ejemplo, un número negativo o una lectura final menor que la inicial).';
  if (code === 'P0001') return msg;
  if (/jwt|session/i.test(msg)) return 'Tu sesión venció. Vuelve a ingresar.';
  return `No se pudo completar: ${msg}`;
}

/* ---------- Avisos (toasts) ---------- */
let contenedorAvisos;
export function avisar(texto, tipo = 'ok') {
  if (!contenedorAvisos) {
    contenedorAvisos = el('div', { class: 'avisos', role: 'status', 'aria-live': 'polite' });
    document.body.append(contenedorAvisos);
  }
  const t = el('div', { class: `toast toast--${tipo}` }, el('span', { text: texto, style: 'flex: 1' }));
  if (tipo === 'error') {
    t.append(el('button', { class: 'toast__cerrar', type: 'button', 'aria-label': 'Cerrar aviso', onclick: () => t.remove() }, icono('cerrar')));
  }
  contenedorAvisos.append(t);
  setTimeout(() => t.remove(), tipo === 'error' ? 12000 : 4000);
}
export const avisarError = (error) => avisar(mensajeError(error), 'error');

/* ---------- Botón ocupado ---------- */
export function ocupado(boton, activo, texto = 'Guardando…') {
  if (activo) {
    boton.dataset.textoOriginal ??= boton.textContent;
    boton.disabled = true;
    boton.setAttribute('aria-busy', 'true');
    boton.textContent = texto;
  } else {
    boton.disabled = false;
    boton.removeAttribute('aria-busy');
    if (boton.dataset.textoOriginal) boton.textContent = boton.dataset.textoOriginal;
    delete boton.dataset.textoOriginal;
  }
}

/* ---------- Confirmación (acciones destructivas) ---------- */
export function confirmar({ titulo, mensaje, aceptar = 'Sí, continuar', cancelar = 'Cancelar' }) {
  return new Promise((resolver) => {
    const dlg = el('dialog', { class: 'dialogo', 'aria-labelledby': 'confirmar-titulo' },
      el('form', { method: 'dialog' },
        el('h2', { id: 'confirmar-titulo', text: titulo }),
        mensaje ? el('p', { class: 'suave', text: mensaje }) : null,
        el('div', { class: 'dialogo__pie' },
          el('button', { class: 'btn btn--secundario', value: 'no', text: cancelar }),
          el('button', { class: 'btn btn--peligro', value: 'si', text: aceptar }),
        ),
      ),
    );
    dlg.addEventListener('close', () => { resolver(dlg.returnValue === 'si'); dlg.remove(); });
    document.body.append(dlg);
    dlg.showModal();
  });
}

/* ---------- Estado en la URL ---------- */
export const leerParam = (clave) => new URLSearchParams(location.search).get(clave);
export function escribirParams(cambios) {
  const p = new URLSearchParams(location.search);
  for (const [k, v] of Object.entries(cambios)) {
    if (v === null || v === undefined || v === '' || v === false) p.delete(k);
    else p.set(k, v);
  }
  const qs = p.toString();
  history.replaceState(null, '', qs ? `?${qs}` : location.pathname);
}

/* ---------- CSV ---------- */
export function descargarCSV(nombreArchivo, filas) {
  const celda = (v) => {
    let s = v === null || v === undefined ? '' : String(v);
    // Evita que Excel ejecute fórmulas escritas en un campo (=, +, -, @).
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[";\n,]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // Separador ";" y BOM para que Excel en español lo abra bien.
  const texto = '﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([texto], { type: 'text/csv;charset=utf-8' }));
  const a = el('a', { href: url, download: nombreArchivo });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Segmentos de radio accesibles (métodos de pago, entera/media). */
export function segmentos({ nombre, opciones, valor, chicos = false, alCambiar }) {
  return el('div', { class: `segmentos${chicos ? ' segmentos--chicos' : ''}` },
    opciones.map(([v, texto]) =>
      el('label', {},
        el('input', { type: 'radio', name: nombre, value: v, checked: v === valor, onchange: () => alCambiar?.(v) }),
        texto,
      ),
    ),
  );
}
