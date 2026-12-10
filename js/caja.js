// Caja y reportes: cierre del día como en el cuaderno, gastos, totales por persona y por máquina.
import { supabase } from './supabase.js';
import { iniciarPagina, paginaLista } from './layout.js';
import {
  el, llenar, icono, soles, numero, num, hoyISO, sumarDias, fechaLarga, fechaCorta, hora, fmtHM, fmtDuracion,
  avisar, avisarError, mensajeError, ocupado, confirmar, leerParam, escribirParams, segmentos, descargarCSV,
  ETIQUETA_METODO, METODOS,
} from './ui.js';

const { perfil, esAdmin } = await iniciarPagina('caja');
const $id = (id) => document.getElementById(id);
const hoy = hoyISO();

const desde = $id('desde');
const hasta = $id('hasta');
const persona = $id('persona');
const esFecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v ?? '');
desde.value = esFecha(leerParam('desde')) ? leerParam('desde') : hoy;
hasta.value = esFecha(leerParam('hasta')) ? leerParam('hasta') : desde.value;

let datos = { ingresos: [], productos: [], laser: [], gastos: [] };
let metodoGasto = 'efectivo';
let peticion = 0;

/* ---------- Filtros ---------- */
function rango(tipo) {
  if (tipo === 'hoy') return [hoy, hoy];
  if (tipo === 'ayer') { const a = sumarDias(hoy, -1); return [a, a]; }
  if (tipo === '7') return [sumarDias(hoy, -6), hoy];
  if (tipo === 'mes') return [`${hoy.slice(0, 8)}01`, hoy];
  return [hoy, hoy];
}
document.querySelectorAll('[data-rango]').forEach((b) => b.addEventListener('click', () => {
  [desde.value, hasta.value] = rango(b.dataset.rango);
  cambioFiltros();
}));
desde.addEventListener('change', () => { if (hasta.value < desde.value) hasta.value = desde.value; cambioFiltros(); });
hasta.addEventListener('change', () => { if (desde.value > hasta.value) desde.value = hasta.value; cambioFiltros(); });
persona.addEventListener('change', () => { escribirParams({ persona: persona.value }); dibujar(); });

function marcarRango() {
  document.querySelectorAll('[data-rango]').forEach((b) => {
    const [d, h] = rango(b.dataset.rango);
    b.setAttribute('aria-pressed', String(d === desde.value && h === hasta.value));
  });
}

function cambioFiltros() {
  if (!esFecha(desde.value) || !esFecha(hasta.value)) return;
  escribirParams({ desde: desde.value === hoy ? '' : desde.value, hasta: hasta.value === desde.value ? '' : hasta.value });
  cargar();
}

function textoRango() {
  if (desde.value === hasta.value) return desde.value === hoy ? `Hoy, ${fechaLarga(hoy)}` : fechaLarga(desde.value);
  return `Del ${fechaCorta(desde.value)} al ${fechaCorta(hasta.value)}`;
}

async function cargarPersonas() {
  if (!esAdmin) return;
  const { data, error } = await supabase.from('perfiles').select('id, nombre, activo').order('nombre');
  if (error) return avisarError(error);
  $id('campo-persona').hidden = false;
  llenar(persona, el('option', { value: '', text: 'Todas' }),
    data.map((p) => el('option', { value: p.id, text: p.activo ? p.nombre : `${p.nombre} (inactivo)` })));
  const pedida = leerParam('persona');
  if (data.some((p) => p.id === pedida)) persona.value = pedida;
}

/* ---------- Datos ---------- */
async function cargar() {
  const n = ++peticion;
  marcarRango();
  $id('subtitulo').textContent = textoRango();
  llenar($id('cuaderno'), el('p', { class: 'cargando', text: 'Calculando…' }));
  const args = { p_desde: desde.value, p_hasta: hasta.value };
  const [ingresos, productos, laser, gastos] = await Promise.all([
    supabase.rpc('reporte_ingresos', args),
    supabase.rpc('reporte_productos', args),
    supabase.rpc('resumen_laser', args),
    supabase.from('gastos').select('id, fecha, concepto, monto, metodo_pago, creado_por, creado_en, perfil:perfiles(nombre)')
      .gte('fecha', desde.value).lte('fecha', hasta.value).order('fecha').order('creado_en'),
  ]);
  if (n !== peticion) return; // llegó una consulta más nueva
  const error = ingresos.error || productos.error || laser.error || gastos.error;
  if (error) {
    llenar($id('cuaderno'), el('div', { class: 'aviso aviso--error', role: 'alert' }, mensajeError(error)));
    datos = { ingresos: [], productos: [], laser: [], gastos: [] };
    llenar($id('kpis'));
    ['personas', 'materiales', 'maquinas', 'lista-gastos'].forEach((id) => llenar($id(id)));
    llenar($id('personas-total'));
    return;
  }
  datos = { ingresos: ingresos.data, productos: productos.data, laser: laser.data, gastos: gastos.data };
  dibujar();
}

const filtrar = (filas, campo = 'vendedor_id') => (persona.value ? filas.filter((f) => f[campo] === persona.value) : filas);
const suma = (filas, campo) => filas.reduce((t, f) => t + Number(f[campo] ?? 0), 0);

function dibujar() {
  const nombrePersona = persona.value ? persona.selectedOptions[0]?.textContent : null;
  $id('alcance-cierre').textContent = esAdmin
    ? (nombrePersona ? `Solo ${nombrePersona}` : 'Todo el taller')
    : `Solo tus registros, ${perfil.nombre}`;
  const ingresos = filtrar(datos.ingresos);
  const gastos = filtrar(datos.gastos, 'creado_por');
  dibujarCierre(ingresos, gastos);
  dibujarGastos(gastos);
  dibujarPersonas();
  dibujarMateriales(filtrar(datos.productos));
  dibujarMaquinas();
}

/* ---------- Cierre (cuaderno) ---------- */
function calcularCierre(ingresos, gastos) {
  const ventas = ingresos.filter((f) => f.origen !== 'gasto');
  const laser = suma(ventas.filter((f) => f.origen === 'laser'), 'total');
  const materiales = suma(ventas.filter((f) => f.origen === 'materiales'), 'total');
  const total = laser + materiales;
  const pagadoPor = Object.fromEntries(METODOS.map((m) => [m, suma(ventas.filter((f) => f.metodo_pago === m), 'pagado')]));
  const pagado = Object.values(pagadoPor).reduce((a, b) => a + b, 0);
  const porCobrar = Math.max(0, Math.round((total - pagado) * 100) / 100);
  const gastosPor = Object.fromEntries(METODOS.map((m) => [m, suma(gastos.filter((g) => g.metodo_pago === m), 'monto')]));
  const gastosTotal = Object.values(gastosPor).reduce((a, b) => a + b, 0);
  const efectivo = pagadoPor.efectivo - gastosPor.efectivo;
  const minutos = suma(ventas.filter((f) => f.origen === 'laser'), 'minutos');
  return { laser, materiales, total, pagadoPor, porCobrar, gastosPor, gastosTotal, efectivo, minutos };
}

function dibujarCierre(ingresos, gastos) {
  const c = calcularCierre(ingresos, gastos);
  const fila = (texto, valor, clase = '') =>
    el('div', { class: `cuaderno__fila${clase ? ` cuaderno__fila--${clase}` : ''}` },
      el('span', { text: texto }), el('span', { text: valor }));

  const filas = [
    fila('Láser', numero2(c.laser)),
    fila('Materiales', numero2(c.materiales)),
    fila('Total', numero2(c.total), 'total'),
  ];
  for (const m of METODOS) {
    if (m !== 'efectivo' && c.pagadoPor[m] > 0) filas.push(fila(`− ${ETIQUETA_METODO[m]}`, numero2(c.pagadoPor[m]), 'resta'));
  }
  if (c.porCobrar > 0) filas.push(fila('− Por cobrar', numero2(c.porCobrar), 'resta'));
  if (c.gastosPor.efectivo > 0) filas.push(fila('− Gastos en efectivo', numero2(c.gastosPor.efectivo), 'resta'));
  filas.push(fila('Efectivo en caja', `S/ ${numero2(c.efectivo)}`, 'final'));

  llenar($id('cuaderno'),
    el('div', { class: 'cuaderno', role: 'table', 'aria-label': 'Cierre de caja' }, filas.map((f) => {
      f.setAttribute('role', 'row');
      [...f.children].forEach((s) => s.setAttribute('role', 'cell'));
      return f;
    })),
    c.total === 0 && c.gastosTotal === 0
      ? el('p', { class: 'cuaderno__nota', text: 'Todavía no hay movimientos en este rango.' })
      : null,
  );

  const otros = METODOS.filter((m) => m !== 'efectivo').reduce((t, m) => t + c.pagadoPor[m], 0);
  llenar($id('kpis'),
    kpi('Láser', soles(c.laser), c.minutos ? `${fmtDuracion(c.minutos)} cobrados` : null),
    kpi('Materiales', soles(c.materiales)),
    kpi('Yape y otros', soles(otros)),
    kpi('Gastos', soles(c.gastosTotal)),
  );
}

const fmt2 = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero2 = (n) => fmt2.format(Number(n) || 0);

function kpi(etiqueta, valor, nota = null, tono = '') {
  return el('div', { class: `kpi${tono ? ` kpi--${tono}` : ''}` },
    el('span', { class: 'kpi__etiqueta', text: etiqueta }),
    el('span', { class: 'kpi__valor', text: valor }),
    nota ? el('span', { class: 'kpi__nota', text: nota }) : null);
}

/* ---------- Gastos ---------- */
llenar($id('gasto-metodos'), segmentos({
  nombre: 'metodo-gasto', valor: metodoGasto, chicos: true,
  opciones: METODOS.map((m) => [m, ETIQUETA_METODO[m]]),
  alCambiar: (v) => { metodoGasto = v; },
}));

function dibujarGastos(gastos) {
  const lista = $id('lista-gastos');
  if (!gastos.length) {
    llenar(lista, el('li', { class: 'vacio' }, el('span', { class: 'mano', text: 'Sin gastos en este rango' })));
    return;
  }
  llenar(lista, gastos.map((g) => el('li', {},
    el('div', { class: 'lista__principal' },
      el('span', { class: 'lista__titulo', text: g.concepto }),
      el('span', { class: 'lista__detalle', text: [
        desde.value === hasta.value ? hora(g.creado_en) : fechaCorta(g.fecha),
        esAdmin ? g.perfil?.nombre : null, ETIQUETA_METODO[g.metodo_pago],
      ].filter(Boolean).join(' · ') })),
    el('span', { class: 'lista__monto', text: soles(g.monto) }),
    esAdmin ? el('button', {
      class: 'btn-icono', type: 'button', 'aria-label': `Borrar gasto ${g.concepto}`, title: 'Borrar',
      onclick: () => borrarGasto(g),
    }, icono('basura')) : null,
  )));
}

$id('form-gasto').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const err = $id('error-gasto');
  err.textContent = '';
  const concepto = form.concepto.value.trim();
  const monto = num(form.monto.value);
  if (!concepto) { err.textContent = 'Escribe en qué se gastó (por ejemplo «Bolsa rosa»).'; form.concepto.focus(); return; }
  if (!(monto > 0)) { err.textContent = 'El monto debe ser mayor que 0 (por ejemplo 3.00).'; form.monto.focus(); return; }
  const boton = $id('btn-gasto');
  ocupado(boton, true);
  const { error } = await supabase.from('gastos').insert({ concepto, monto, metodo_pago: metodoGasto });
  ocupado(boton, false);
  if (error) { err.textContent = mensajeError(error); return; }
  avisar(`Gasto agregado: ${concepto} · ${soles(monto)}`);
  form.reset();
  metodoGasto = 'efectivo';
  form.querySelector('input[name="metodo-gasto"][value="efectivo"]').checked = true;
  form.concepto.focus();
  if (hasta.value < hoy || desde.value > hoy) avisar('El gasto quedó con fecha de hoy: cambia el rango para verlo.');
  cargar();
});

async function borrarGasto(g) {
  const ok = await confirmar({
    titulo: '¿Borrar este gasto?',
    mensaje: `${g.concepto} · ${soles(g.monto)}. Esta acción no se puede deshacer.`,
    aceptar: 'Sí, borrar',
  });
  if (!ok) return;
  const { error } = await supabase.from('gastos').delete().eq('id', g.id);
  if (error) return avisarError(error);
  avisar('Gasto borrado.');
  cargar();
}

/* ---------- Por persona ---------- */
function dibujarPersonas() {
  const zona = $id('zona-personas');
  const porPersona = new Map();
  for (const f of filtrar(datos.ingresos)) {
    if (!porPersona.has(f.vendedor_id)) porPersona.set(f.vendedor_id, { nombre: f.vendedor, filas: [] });
    porPersona.get(f.vendedor_id).filas.push(f);
  }
  for (const g of filtrar(datos.gastos, 'creado_por')) {
    if (!porPersona.has(g.creado_por)) porPersona.set(g.creado_por, { nombre: g.perfil?.nombre ?? '—', filas: [] });
  }
  $id('titulo-personas').textContent = esAdmin ? 'Por persona' : 'Tu resumen';
  zona.hidden = false;

  if (!porPersona.size) {
    llenar($id('personas'), el('tr', {}, el('td', { colspan: 8, class: 'vacio', text: 'Sin movimientos en este rango.' })));
    llenar($id('personas-total'));
    return;
  }

  const totales = [];
  const filas = [...porPersona.entries()]
    .sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, 'es'))
    .map(([id, p]) => {
      const gastos = filtrar(datos.gastos, 'creado_por').filter((g) => g.creado_por === id);
      const c = calcularCierre(p.filas, gastos);
      totales.push(c);
      const otros = METODOS.filter((m) => m !== 'efectivo').reduce((t, m) => t + c.pagadoPor[m], 0);
      return el('tr', {},
        el('td', { class: 'principal', text: p.nombre }),
        el('td', { class: 'num', 'data-etiqueta': 'Láser:' }, soles(c.laser), c.minutos ? el('small', { class: 'suave', text: ` · ${c.minutos} min` }) : null),
        el('td', { class: 'num', 'data-etiqueta': 'Materiales:', text: soles(c.materiales) }),
        el('td', { class: 'num', 'data-etiqueta': 'Total:' }, el('strong', { text: soles(c.total) })),
        el('td', { class: 'num', 'data-etiqueta': 'Efectivo:', text: soles(c.pagadoPor.efectivo) }),
        el('td', { class: 'num', 'data-etiqueta': 'Yape y otros:', text: soles(otros) }),
        el('td', { class: 'num', 'data-etiqueta': 'Por cobrar:', text: soles(c.porCobrar) }),
        el('td', { class: 'num', 'data-etiqueta': 'Gastos:', text: soles(c.gastosTotal) }),
      );
    });
  llenar($id('personas'), filas);

  if (totales.length > 1) {
    const t = (campo) => totales.reduce((s, c) => s + (typeof campo === 'function' ? campo(c) : c[campo]), 0);
    llenar($id('personas-total'), el('tr', {},
      el('td', { class: 'principal', text: 'Total' }),
      el('td', { class: 'num', 'data-etiqueta': 'Láser:', text: soles(t('laser')) }),
      el('td', { class: 'num', 'data-etiqueta': 'Materiales:', text: soles(t('materiales')) }),
      el('td', { class: 'num', 'data-etiqueta': 'Total:', text: soles(t('total')) }),
      el('td', { class: 'num', 'data-etiqueta': 'Efectivo:', text: soles(t((c) => c.pagadoPor.efectivo)) }),
      el('td', { class: 'num', 'data-etiqueta': 'Yape y otros:', text: soles(t((c) => METODOS.filter((m) => m !== 'efectivo').reduce((s, m) => s + c.pagadoPor[m], 0))) }),
      el('td', { class: 'num', 'data-etiqueta': 'Por cobrar:', text: soles(t('porCobrar')) }),
      el('td', { class: 'num', 'data-etiqueta': 'Gastos:', text: soles(t('gastosTotal')) }),
    ));
  } else {
    llenar($id('personas-total'));
  }
}

/* ---------- Materiales vendidos ---------- */
function dibujarMateriales(filas) {
  const cuerpo = $id('materiales');
  if (!filas.length) {
    llenar(cuerpo, el('tr', {}, el('td', { colspan: 5, class: 'vacio', text: 'No se vendieron materiales en este rango.' })));
    return;
  }
  // Agrupar por persona y producto (enteras, medias y otros en columnas).
  const grupos = new Map();
  for (const f of filas) {
    if (!grupos.has(f.vendedor_id)) grupos.set(f.vendedor_id, { nombre: f.vendedor, productos: new Map() });
    const clave = `${f.producto_id ?? 'x'}|${f.concepto}`;
    const prods = grupos.get(f.vendedor_id).productos;
    if (!prods.has(clave)) prods.set(clave, { concepto: f.concepto, entera: 0, media: 0, unidad: 0, total: 0 });
    const p = prods.get(clave);
    p[f.presentacion] += Number(f.cantidad);
    p.total += Number(f.total);
  }
  const varias = grupos.size > 1 || esAdmin;
  const salida = [];
  for (const g of [...grupos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))) {
    const prods = [...g.productos.values()].sort((a, b) => b.total - a.total);
    if (varias) {
      salida.push(el('tr', { class: 'grupo' },
        el('td', { colspan: 4, text: g.nombre }),
        el('td', { class: 'num', text: soles(prods.reduce((t, p) => t + p.total, 0)) })));
    }
    for (const p of prods) {
      salida.push(el('tr', {},
        el('td', { class: 'principal', text: p.concepto }),
        el('td', { class: 'num', 'data-etiqueta': 'Enteras:', text: p.entera ? numero(p.entera) : '—' }),
        el('td', { class: 'num', 'data-etiqueta': 'Medias:', text: p.media ? numero(p.media) : '—' }),
        el('td', { class: 'num', 'data-etiqueta': 'Otros:', text: p.unidad ? numero(p.unidad) : '—' }),
        el('td', { class: 'num', 'data-etiqueta': 'Total:', text: soles(p.total) })));
    }
  }
  llenar(cuerpo, salida);
}

/* ---------- Láser por máquina ---------- */
function dibujarMaquinas() {
  const multiDia = desde.value !== hasta.value;
  const cols = [...(multiDia ? ['Fecha'] : []), 'Máquina', 'Sesiones', 'Contador', 'Cobrado', 'Perdido', ...(esAdmin ? ['Monto'] : [])];
  llenar($id('cabecera-maquinas'), cols.map((c, i) => el('th', { scope: 'col', class: i >= cols.indexOf('Sesiones') ? 'num' : '', text: c })));
  const cuerpo = $id('maquinas');
  if (!datos.laser.length) {
    llenar(cuerpo, el('tr', {}, el('td', { colspan: cols.length, class: 'vacio', text: 'No hubo sesiones láser en este rango.' })));
    return;
  }
  llenar(cuerpo, datos.laser.map((m) => {
    const mide = m.meta_perdida_min != null;
    const malo = mide && m.minutos_perdidos > m.meta_perdida_min;
    return el('tr', {},
      multiDia ? el('td', { 'data-etiqueta': 'Fecha:', text: fechaCorta(m.fecha) }) : null,
      el('td', { class: 'principal', text: m.maquina }),
      el('td', { class: 'num', 'data-etiqueta': 'Sesiones:', text: String(m.sesiones) }),
      el('td', { class: 'num', 'data-etiqueta': 'Contador:', text: `${fmtHM(m.primera_lectura)} → ${fmtHM(m.ultima_lectura)}` }),
      el('td', { class: 'num', 'data-etiqueta': 'Cobrado:', text: fmtDuracion(m.minutos_cobrados) }),
      el('td', { class: 'num', 'data-etiqueta': 'Perdido:' }, mide
        ? el('span', { class: `insignia ${malo ? 'insignia--rojo' : m.minutos_perdidos ? 'insignia--ambar' : 'insignia--verde'}`, text: `${fmtDuracion(m.minutos_perdidos)} / meta ${m.meta_perdida_min}` })
        : el('span', { class: 'suave', text: 'No se mide' })),
      esAdmin ? el('td', { class: 'num', 'data-etiqueta': 'Monto:', text: soles(m.monto) }) : null,
    );
  }));
}

/* ---------- Exportar CSV ---------- */
async function traerTodo(consulta) {
  const filas = [];
  for (let desdeFila = 0; ; desdeFila += 1000) {
    const { data, error } = await consulta().range(desdeFila, desdeFila + 999);
    if (error) throw error;
    filas.push(...data);
    if (data.length < 1000) return filas;
  }
}

$id('btn-csv-ventas').addEventListener('click', async (e) => {
  const boton = e.currentTarget;
  ocupado(boton, true, 'Preparando…');
  try {
    const ventas = await traerTodo(() => supabase.from('ventas')
      .select('id, fecha, creado_en, metodo_pago, monto_pagado, total, cliente, vendedor_id, vendedor:perfiles(nombre), venta_items(concepto, presentacion, cantidad, precio_unitario, subtotal)')
      .gte('fecha', desde.value).lte('fecha', hasta.value).eq('anulada', false)
      .order('fecha').order('creado_en'));
    const filas = [['Fecha', 'Hora', 'Venta', 'Persona', 'Cliente', 'Producto', 'Presentación', 'Cantidad', 'Precio c/u', 'Subtotal', 'Método de pago', 'Total venta', 'Pagado']];
    for (const v of filtrar(ventas)) {
      for (const i of v.venta_items) {
        filas.push([v.fecha, hora(v.creado_en), v.id, v.vendedor?.nombre, v.cliente ?? '', i.concepto, i.presentacion,
          i.cantidad, i.precio_unitario, i.subtotal, ETIQUETA_METODO[v.metodo_pago], v.total, v.monto_pagado ?? v.total]);
      }
    }
    descargarCSV(`ventas_${desde.value}_${hasta.value}.csv`, filas);
  } catch (error) {
    avisarError(error);
  } finally {
    ocupado(boton, false);
  }
});

$id('btn-csv-laser').addEventListener('click', async (e) => {
  const boton = e.currentTarget;
  ocupado(boton, true, 'Preparando…');
  try {
    const sesiones = await traerTodo(() => supabase.from('sesiones_laser')
      .select('fecha, creado_en, lectura_inicial_min, lectura_final_min, minutos, tarifa_minuto, monto, monto_pagado, metodo_pago, cliente, vendedor_id, maquina:maquinas(nombre), vendedor:perfiles(nombre)')
      .gte('fecha', desde.value).lte('fecha', hasta.value).eq('anulada', false)
      .order('fecha').order('creado_en'));
    const filas = [['Fecha', 'Hora', 'Máquina', 'Persona', 'Lectura inicial', 'Lectura final', 'Minutos', 'Tarifa', 'Monto', 'Pagado', 'Método de pago', 'Cliente']];
    for (const s of filtrar(sesiones)) {
      filas.push([s.fecha, hora(s.creado_en), s.maquina?.nombre, s.vendedor?.nombre, fmtHM(s.lectura_inicial_min), fmtHM(s.lectura_final_min),
        s.minutos, s.tarifa_minuto, s.monto, s.monto_pagado, ETIQUETA_METODO[s.metodo_pago], s.cliente ?? '']);
    }
    descargarCSV(`laser_${desde.value}_${hasta.value}.csv`, filas);
  } catch (error) {
    avisarError(error);
  } finally {
    ocupado(boton, false);
  }
});

/* ---------- Reporte en PDF ---------- */
const dlgPdf = $id('dlg-pdf');
const formPdf = $id('form-pdf');
let modoPdf = 'junto';
let maquinasPdf = null;
dlgPdf.querySelector('[data-cerrar]').addEventListener('click', () => dlgPdf.close());
llenar($id('pdf-modo'), segmentos({
  nombre: 'modo-pdf', valor: modoPdf, chicos: true,
  opciones: [['junto', 'Todo junto'], ['separado', 'Por separado']],
  alCambiar: (v) => {
    modoPdf = v;
    $id('pdf-modo-ayuda').textContent = v === 'junto'
      ? 'Todo en un solo PDF, una sección después de otra.'
      : 'Un PDF por sección: cierre, uno por cada máquina, ventas y gastos.';
  },
}));
formPdf.laser.addEventListener('change', () => { $id('pdf-maquina').disabled = !formPdf.laser.checked; });

async function abrirPdf({ soloMaquina = null } = {}) {
  $id('error-pdf').textContent = '';
  const nombrePersona = persona.value ? persona.selectedOptions[0]?.textContent : null;
  $id('pdf-alcance').textContent = `${textoRango()} · ${esAdmin ? (nombrePersona ?? 'Todo el taller') : `Solo tus registros, ${perfil.nombre}`}. Cambia las fechas arriba para otro rango.`;
  if (soloMaquina) {
    for (const k of ['cierre', 'ventas', 'gastos']) formPdf[k].checked = false;
    formPdf.laser.checked = true;
  }
  $id('pdf-maquina').disabled = !formPdf.laser.checked;
  dlgPdf.showModal();
  if (!maquinasPdf) {
    const { data, error } = await supabase.from('maquinas').select('id, nombre, tarifa_minuto, meta_perdida_min, activa, orden').order('orden').order('nombre');
    if (error) { $id('error-pdf').textContent = mensajeError(error); return; }
    maquinasPdf = data;
    llenar($id('pdf-maquina'), el('option', { value: '', text: 'Todas las máquinas' }),
      data.map((m) => el('option', { value: m.id, text: m.activa ? m.nombre : `${m.nombre} (desactivada)` })));
  }
  if (soloMaquina && maquinasPdf.some((m) => String(m.id) === String(soloMaquina))) $id('pdf-maquina').value = String(soloMaquina);
}
$id('btn-pdf').addEventListener('click', () => abrirPdf());

formPdf.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $id('error-pdf');
  err.textContent = '';
  const secciones = Object.fromEntries(['cierre', 'laser', 'ventas', 'gastos'].map((k) => [k, formPdf[k].checked]));
  if (!Object.values(secciones).some(Boolean)) { err.textContent = 'Marca al menos una sección para el PDF.'; return; }
  if (!maquinasPdf) { err.textContent = 'Todavía se están cargando las máquinas. Inténtalo en un momento.'; return; }
  const boton = $id('btn-pdf-descargar');
  ocupado(boton, true, 'Preparando…');
  try {
    const { armarReportes, descargar } = await import('./reporte-pdf.js');
    const nombrePersona = persona.value ? persona.selectedOptions[0]?.textContent : null;
    const docs = await armarReportes({
      secciones,
      maquinaId: secciones.laser ? $id('pdf-maquina').value : '',
      separado: modoPdf === 'separado',
      contexto: {
        desde: desde.value, hasta: hasta.value, textoRango: textoRango(),
        alcance: esAdmin ? (nombrePersona ?? 'Todo el taller') : `Solo ${perfil.nombre}`,
        perfil, esAdmin, datos, filtrar, calcularCierre, traerTodo, supabase, maquinas: maquinasPdf,
      },
    });
    await descargar(docs);
    dlgPdf.close();
    avisar(docs.length === 1 ? `PDF listo: ${docs[0].nombre}` : `${docs.length} PDF listos. Si el navegador pregunta, permite varias descargas.`);
  } catch (error) {
    err.textContent = mensajeError(error);
  } finally {
    ocupado(boton, false);
  }
});

// Personas y reportes a la vez; si el enlace traía una persona elegida, se vuelve a dibujar con ese filtro.
try {
  await Promise.all([cargarPersonas(), cargar()]);
  if (persona.value) dibujar();
} finally {
  paginaLista();
}
// Desde Láser: caja.html?pdf=laser&maquina=<id> abre el PDF del día de esa máquina.
if (leerParam('pdf') === 'laser') {
  const id = leerParam('maquina');
  escribirParams({ pdf: null, maquina: null });
  abrirPdf({ soloMaquina: id });
}
