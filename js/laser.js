// Horas láser: calculadora por máquina, guardar sesiones y ver los huecos del día.
import { supabase } from './supabase.js';
import { iniciarPagina, paginaLista } from './layout.js';
import { datosGuardados, guardarDatos } from './cache.js';
import {
  el, llenar, icono, soles, fmtHM, fmtDuracion, pad2, num, hoyISO, fechaLarga, hora,
  avisar, avisarError, mensajeError, ocupado, confirmar, leerParam, escribirParams,
  segmentos, ETIQUETA_METODO, METODOS,
} from './ui.js';

const { esAdmin, session } = await iniciarPagina('laser');
const uid = session.user.id;

let hoy = hoyISO();
const $id = (id) => document.getElementById(id);
const form = $id('form-sesion');
const campos = ['ih', 'im', 'fh', 'fm'].map($id);
const [ih, im, fh, fm] = campos;
const errorSesion = $id('error-sesion');
const resta = $id('resta');

let maquinas = [];
let maquinasFrescas = false; // las pestañas guardadas se ven al instante, pero se usan cuando llegan las del servidor
let maquina = null;
let adelantado = null; // sesiones del día pedidas junto con las máquinas, no después
let metodo = 'efectivo';
let calculo = null;
let guardando = false;
let anuncio;

$id('fecha-hoy').textContent = `Hoy, ${fechaLarga(hoy)}`;
llenar($id('metodos'), segmentos({
  nombre: 'metodo', valor: metodo,
  opciones: METODOS.map((m) => [m, ETIQUETA_METODO[m]]),
  alCambiar: (v) => { metodo = v; },
}));

/* ---------- Máquinas ---------- */
const pedirDia = (idMaquina) => supabase.rpc('linea_tiempo_maquina', { p_maquina: idMaquina, p_fecha: hoy });

async function cargarMaquinas() {
  const guardadas = datosGuardados(uid, 'maquinas');
  const pedida = Number(leerParam('m')) || guardadas?.[0]?.id;
  if (pedida) adelantado = { id: pedida, fecha: hoy, respuesta: pedirDia(pedida) };
  if (guardadas?.length) {
    maquinas = guardadas;
    dibujarPestanas(pedida);
  }
  const { data, error } = await supabase
    .from('maquinas').select('*').eq('activa', true)
    .order('orden').order('nombre');
  $id('espera-maquina').hidden = true;
  if (error) {
    llenar($id('pestanas'), el('div', { class: 'aviso aviso--error', role: 'alert' }, mensajeError(error)));
    return;
  }
  maquinas = data;
  maquinasFrescas = true;
  guardarDatos(uid, 'maquinas', data.map(({ id, nombre, tarifa_minuto, orden }) => ({ id, nombre, tarifa_minuto, orden })));
  dibujarPestanas();
  if (!maquinas.length) {
    mostrarSinMaquinas();
    return;
  }
  return seleccionar(maquinas.find((m) => m.id === pedida) ?? maquinas[0]);
}

function dibujarPestanas(idActual = maquina?.id) {
  const nav = $id('pestanas');
  llenar(nav,
    maquinas.map((m) => el('a', {
      href: `?m=${m.id}`,
      'aria-current': idActual === m.id ? 'page' : null,
      onclick: (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        if (!guardando && maquinasFrescas) seleccionar(m);
      },
    }, m.nombre, el('small', { text: `${soles(m.tarifa_minuto)}/min` }))),
    esAdmin ? el('button', { type: 'button', onclick: abrirNuevaMaquina }, '+ Máquina') : null,
  );
  nav.hidden = !maquinas.length && !esAdmin;
}

function mostrarSinMaquinas() {
  $id('zona-sesion').hidden = true;
  $id('zona-dia').hidden = true;
  const caja = $id('sin-maquinas');
  caja.hidden = false;
  llenar(caja, el('div', { class: 'tarjeta vacio' },
    el('p', { class: 'mano', text: 'Todavía no hay máquinas' }),
    esAdmin
      ? [el('p', { text: 'Agrega la primera máquina con su tarifa por minuto.' }),
         el('button', { class: 'btn btn--primario', type: 'button', onclick: abrirNuevaMaquina }, icono('mas'), 'Agregar máquina')]
      : el('p', { text: 'Pide al administrador que agregue las máquinas del taller.' }),
  ));
}

function seleccionar(m) {
  maquina = m;
  escribirParams({ m: m.id });
  dibujarPestanas();
  $id('sin-maquinas').hidden = true;
  $id('zona-sesion').hidden = false;
  $id('zona-dia').hidden = false;
  $id('titulo-maquina').textContent = `Nueva sesión · ${m.nombre}`;
  $id('tarifa').textContent = `${soles(m.tarifa_minuto)} por minuto`;
  $id('titulo-dia').textContent = `Hoy en ${m.nombre}`;
  $id('pdf-dia').href = `caja.html?pdf=laser&maquina=${encodeURIComponent(m.id)}`;
  $id('pdf-dia').setAttribute('aria-label', `Descargar el PDF de hoy de ${m.nombre}`);
  limpiarFormulario(m.ultima_lectura_min);
  return cargarDia();
}

/* ---------- Calculadora ---------- */
function limpiarFormulario(lecturaInicial) {
  form.reset();
  metodo = 'efectivo';
  form.querySelector('input[name="metodo"][value="efectivo"]').checked = true;
  if (lecturaInicial !== null && lecturaInicial !== undefined) {
    ih.value = Math.floor(lecturaInicial / 60);
    im.value = pad2(lecturaInicial % 60);
    $id('ayuda-inicial').textContent = `Se completó con la última lectura registrada (${fmtHM(lecturaInicial)}).`;
  } else {
    $id('ayuda-inicial').textContent = 'Primera sesión de esta máquina: escribe la lectura del contador.';
  }
  campos.forEach((c) => c.removeAttribute('aria-invalid'));
  errorSesion.textContent = '';
  calcular();
}

function calcular(mostrarErrores = false) {
  calculo = null;
  errorSesion.textContent = '';
  campos.forEach((c) => c.removeAttribute('aria-invalid'));
  const vIH = num(ih.value), vIM = num(im.value || 0), vFH = num(fh.value), vFM = num(fm.value || 0);
  const tarifa = Number(maquina?.tarifa_minuto ?? 0);

  if (Number.isNaN(vIH) || Number.isNaN(vFH)) return dibujarResta(null);

  let problema = '';
  let malos = [];
  const valores = [[ih, vIH], [im, vIM], [fh, vFH], [fm, vFM]];
  malos = valores.filter(([, v]) => Number.isNaN(v) || v < 0 || !Number.isInteger(v)).map(([c]) => c);
  if (malos.length) problema = 'Usa solo números enteros en las lecturas.';
  else if (vIM > 59 || vFM > 59) {
    problema = 'Los minutos van de 0 a 59.';
    malos = [vIM > 59 ? im : null, vFM > 59 ? fm : null].filter(Boolean);
  } else if (vFH * 60 + vFM < vIH * 60 + vIM) {
    problema = 'La lectura final debe ser mayor que la inicial.';
    malos = [fh, fm];
  }
  if (problema) {
    if (mostrarErrores) {
      errorSesion.textContent = problema;
      malos.forEach((c) => c.setAttribute('aria-invalid', 'true'));
    }
    return dibujarResta(null);
  }

  const presta = vFM < vIM;
  const H = presta ? vFH - 1 : vFH;
  const M = presta ? vFM + 60 : vFM;
  const dh = H - vIH, dm = M - vIM;
  const minutos = dh * 60 + dm;
  calculo = {
    inicial: vIH * 60 + vIM, final: vFH * 60 + vFM, minutos,
    monto: Math.round(minutos * tarifa * 100) / 100,
    presta, H, M, dh, dm, vIH, vIM, vFH, vFM,
  };
  $id('pagado').placeholder = `Total ${soles(calculo.monto)}`;
  dibujarResta(calculo);
  // Anunciar el resultado a lectores de pantalla cuando se deja de escribir.
  clearTimeout(anuncio);
  anuncio = setTimeout(() => {
    if (calculo) $id('anuncio-resta').textContent = `${calculo.minutos} minutos, ${soles(calculo.monto)}`;
  }, 900);
}

function dibujarResta(c) {
  if (!c) {
    $id('pagado').placeholder = 'Total';
    llenar(resta, el('p', { class: 'resta__vacia', text: 'Escribe las dos lecturas' }));
    return;
  }
  llenar(resta,
    el('div', { class: 'resta__ops' },
      c.presta ? el('span', { class: 'resta__presta', text: `presta 1 h → ${c.H}:${pad2(c.M)}` }) : null,
      el('span', { text: `${c.vFH}:${pad2(c.vFM)}` }),
      el('span', { text: `− ${c.vIH}:${pad2(c.vIM)}` }),
      el('span', { class: 'resta__res', text: `${c.dh}:${pad2(c.dm)}` }),
    ),
    el('p', { class: 'resta__monto', text: soles(c.monto) }),
    el('p', { class: 'resta__min', text: `${fmtDuracion(c.minutos)} = ${c.minutos} minutos × ${soles(maquina.tarifa_minuto)}` }),
  );
}

campos.forEach((c) => {
  c.addEventListener('input', () => calcular(false));
  c.addEventListener('change', () => calcular(true));
});
$id('pagado').addEventListener('input', () => $id('pagado').removeAttribute('aria-invalid'));
// Al completar las horas de la lectura final, pasar a los minutos.
fh.addEventListener('keydown', (e) => { if (e.key === ':' ) { e.preventDefault(); fm.focus(); } });
ih.addEventListener('keydown', (e) => { if (e.key === ':' ) { e.preventDefault(); im.focus(); } });

/* ---------- Guardar ---------- */
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (guardando) return;
  calcular(true);
  if (!calculo) {
    if (!errorSesion.textContent) errorSesion.textContent = 'Escribe la lectura inicial y la final.';
    (form.querySelector('[aria-invalid="true"]') ?? (ih.value ? fh : ih)).focus();
    return;
  }
  const pagadoTxt = $id('pagado').value;
  const pagado = num(pagadoTxt);
  if (pagadoTxt.trim() && (Number.isNaN(pagado) || pagado < 0)) {
    errorSesion.textContent = 'Revisa el monto pagado: escribe solo números (por ejemplo 20.50).';
    $id('pagado').setAttribute('aria-invalid', 'true');
    $id('pagado').focus();
    return;
  }
  if (pagadoTxt.trim() && pagado > calculo.monto) {
    errorSesion.textContent = `El monto pagado no puede ser mayor que el total (${soles(calculo.monto)}). Si te dieron un billete más grande, deja el campo vacío: el vuelto no se registra.`;
    $id('pagado').setAttribute('aria-invalid', 'true');
    $id('pagado').focus();
    return;
  }

  const m = maquina;
  const c = calculo;
  const boton = $id('btn-guardar');
  guardando = true;
  $id('pestanas').inert = true;
  ocupado(boton, true);
  const { data, error } = await supabase.from('sesiones_laser').insert({
    maquina_id: m.id,
    lectura_inicial_min: c.inicial,
    lectura_final_min: c.final,
    metodo_pago: metodo,
    monto_pagado: pagadoTxt.trim() ? pagado : null,
    cliente: $id('cliente').value.trim() || null,
  }).select('minutos, monto').single();
  ocupado(boton, false);
  guardando = false;
  $id('pestanas').inert = false;

  if (error) {
    errorSesion.textContent = mensajeError(error);
    return;
  }
  avisar(`Sesión guardada: ${data.minutos} min · ${soles(data.monto)}`);
  m.ultima_lectura_min = Math.max(m.ultima_lectura_min ?? 0, c.final);
  limpiarFormulario(c.final);
  fh.focus();
  cargarDia();
});

/* ---------- Sesiones del día ---------- */
async function cargarDia() {
  const lista = $id('lista-sesiones');
  const idMaquina = maquina.id;
  llenar(lista, el('li', { class: 'cargando', text: 'Cargando sesiones…' }));
  const listo = adelantado?.id === idMaquina && adelantado.fecha === hoy ? adelantado.respuesta : pedirDia(idMaquina);
  adelantado = null;
  const { data, error } = await listo;
  if (idMaquina !== maquina.id) return; // cambió de pestaña mientras cargaba
  if (error) {
    llenar(lista, el('li', {}, el('div', { class: 'aviso aviso--error', role: 'alert' }, mensajeError(error))));
    llenar($id('kpis'));
    return;
  }

  const validas = data.filter((s) => !s.anulada);
  const cobrados = validas.reduce((t, s) => t + s.minutos, 0);
  const contador = validas.length
    ? Math.max(...validas.map((s) => s.lectura_final_min)) - Math.min(...validas.map((s) => s.lectura_inicial_min))
    : 0;
  const perdidos = Math.max(0, contador - cobrados);
  const meta = maquina.meta_perdida_min; // null: esta máquina no mide el tiempo perdido
  const mide = meta != null;
  const montoVisible = validas.reduce((t, s) => t + Number(s.monto ?? 0), 0);

  llenar($id('kpis'),
    kpi('Sesiones', String(validas.length)),
    kpi('Tiempo cobrado', fmtDuracion(cobrados), `${cobrados} min`),
    mide ? kpi('Tiempo perdido', fmtDuracion(perdidos), `Meta: ${meta} min`, perdidos > meta ? 'malo' : perdidos > 0 ? '' : 'bueno') : null,
    kpi(esAdmin ? 'Cobrado hoy' : 'Tus cobros', soles(montoVisible), null, 'bueno'),
  );
  $id('nota-dia').textContent = validas.length
    ? `Contador del día: ${fmtHM(Math.min(...validas.map((s) => s.lectura_inicial_min)))} → ${fmtHM(Math.max(...validas.map((s) => s.lectura_final_min)))}`
    : '';

  if (!data.length) {
    llenar(lista, el('li', { class: 'vacio' }, el('span', { class: 'mano', text: 'Aún no hay sesiones hoy' })));
    return;
  }

  const filas = [];
  let anterior = null;
  for (const s of data) {
    if (!s.anulada && anterior) {
      const hueco = s.lectura_inicial_min - anterior.lectura_final_min;
      // Si no se mide el tiempo perdido solo se avisa cuando las lecturas se cruzan (error de digitación).
      if (hueco < 0 || (hueco > 0 && mide)) {
        filas.push(el('li', { class: `hueco${hueco < 0 || hueco > meta ? ' hueco--malo' : ''}` },
          hueco < 0
            ? `Las lecturas se cruzan por ${-hueco} min: revisa esta sesión`
            : `Hueco de ${fmtDuracion(hueco)} (preparación, cuentas, pruebas)`));
      }
    }
    filas.push(filaSesion(s));
    if (!s.anulada) anterior = s;
  }
  llenar(lista, filas);
}

function kpi(etiqueta, valor, nota = null, tono = '') {
  return el('div', { class: `kpi${tono ? ` kpi--${tono}` : ''}` },
    el('span', { class: 'kpi__etiqueta', text: etiqueta }),
    el('span', { class: 'kpi__valor', text: valor }),
    nota ? el('span', { class: 'kpi__nota', text: nota }) : null,
  );
}

function filaSesion(s) {
  const rango = `${fmtHM(s.lectura_inicial_min)} → ${fmtHM(s.lectura_final_min)}`;
  const detalle = [s.vendedor, hora(s.creado_en), s.cliente, s.metodo_pago ? ETIQUETA_METODO[s.metodo_pago] : null]
    .filter(Boolean).join(' · ');
  const debe = s.monto !== null && Number(s.monto_pagado) < Number(s.monto)
    ? el('span', { class: 'insignia insignia--ambar', text: `Debe ${soles(s.monto - s.monto_pagado)}` }) : null;
  return el('li', { class: s.anulada ? 'anulada' : '' },
    el('div', { class: 'lista__principal' },
      el('span', { class: 'lista__titulo' }, `${rango} · ${fmtDuracion(s.minutos)}`,
        s.anulada ? [' ', el('span', { class: 'insignia insignia--gris', text: 'Anulada' })] : null),
      el('span', { class: 'lista__detalle' }, detalle, debe ? [' ', debe] : null),
    ),
    el('span', { class: 'lista__monto', text: s.monto === null ? '' : soles(s.monto) }),
    esAdmin && !s.anulada
      ? el('button', { class: 'btn-icono', type: 'button', 'aria-label': `Anular sesión ${rango}`, title: 'Anular', onclick: () => anular(s, rango) }, icono('basura'))
      : null,
  );
}

async function anular(s, rango) {
  const ok = await confirmar({
    titulo: '¿Anular esta sesión?',
    mensaje: `${rango} · ${fmtDuracion(s.minutos)} · ${soles(s.monto)}. Dejará de contar en la caja y en los reportes.`,
    aceptar: 'Sí, anular',
  });
  if (!ok) return;
  const { error } = await supabase.from('sesiones_laser').update({ anulada: true }).eq('id', s.id);
  if (error) return avisarError(error);
  avisar('Sesión anulada.');
  cargarDia();
}

/* ---------- Nueva máquina (admin) ---------- */
const dlgMaquina = $id('dlg-maquina');
const formMaquina = $id('form-maquina');
dlgMaquina.querySelector('[data-cerrar]').addEventListener('click', () => dlgMaquina.close());
formMaquina.medir.addEventListener('change', () => {
  formMaquina.meta.disabled = !formMaquina.medir.checked;
  if (formMaquina.medir.checked) formMaquina.meta.focus();
});

function abrirNuevaMaquina() {
  formMaquina.reset();
  formMaquina.meta.disabled = false;
  $id('error-maquina').textContent = '';
  dlgMaquina.showModal();
  $id('maq-nombre').focus();
}

formMaquina.addEventListener('submit', async (e) => {
  e.preventDefault();
  const nombre = formMaquina.nombre.value.trim();
  const tarifa = num(formMaquina.tarifa.value);
  const medir = formMaquina.medir.checked;
  const meta = medir ? num(formMaquina.meta.value) : null;
  const err = $id('error-maquina');
  if (!nombre) { err.textContent = 'Escribe el nombre de la máquina.'; formMaquina.nombre.focus(); return; }
  if (Number.isNaN(tarifa) || tarifa < 0) { err.textContent = 'La tarifa debe ser un número, por ejemplo 1.00.'; formMaquina.tarifa.focus(); return; }
  if (medir && (!Number.isInteger(meta) || meta < 0)) { err.textContent = 'La meta debe ser un número entero de minutos.'; formMaquina.meta.focus(); return; }
  const boton = $id('btn-maquina');
  ocupado(boton, true);
  const { data, error } = await supabase.from('maquinas')
    .insert({ nombre, tarifa_minuto: tarifa, meta_perdida_min: meta, orden: maquinas.length })
    .select().single();
  ocupado(boton, false);
  if (error) { err.textContent = mensajeError(error); return; }
  dlgMaquina.close();
  avisar(`Máquina «${data.nombre}» agregada.`);
  maquinas.push(data);
  seleccionar(data);
});

// Si la página queda abierta hasta el día siguiente, pasar al nuevo día.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || hoyISO() === hoy) return;
  hoy = hoyISO();
  $id('fecha-hoy').textContent = `Hoy, ${fechaLarga(hoy)}`;
  if (maquina) cargarDia();
});

try {
  await cargarMaquinas();
} finally {
  paginaLista();
}
