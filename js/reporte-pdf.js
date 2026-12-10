// Reportes en PDF de Caja: cierre, láser por máquina, ventas de materiales y gastos, juntos o en archivos separados.
// Se carga con import() solo cuando alguien pide un PDF. Usa los mismos datos que se ven en Caja (y las mismas
// reglas: RLS hace que cada vendedor reciba solo sus registros).
import { DocumentoPDF, descargarPDF } from './pdf.js';
import { ZONA_HORARIA } from './config.js';
import { soles, numero, fechaCorta, fmtHM, fmtDuracion, ETIQUETA_METODO, METODOS } from './ui.js';

const PRESENTACION = { entera: ['entera', 'enteras'], media: ['media', 'medias'], unidad: ['u.', 'u.'] };
const cantidadTexto = (cant, pres) => {
  const [uno, varios] = PRESENTACION[pres] ?? ['', ''];
  return `${numero(cant)} ${Number(cant) === 1 ? uno : varios}`.trim();
};
const fmt2 = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero2 = (n) => fmt2.format(Number(n) || 0);
// Hora corta de 24 h («14:05»): en la tabla no cabe «2:05 p. m.».
const fmtHora = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA_HORARIA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const hora = (ts) => fmtHora.format(new Date(ts));
const suma = (filas, campo) => filas.reduce((t, f) => t + Number(f[campo] ?? 0), 0);
const nombreArchivo = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'maquina';

/**
 * Arma los documentos pedidos.
 * @param o.secciones   { cierre, laser, ventas, gastos } (booleanos)
 * @param o.maquinaId   id de una máquina o '' para todas
 * @param o.separado    true: un archivo por sección (y uno por máquina); false: todo en un archivo
 * @param o.contexto    { desde, hasta, textoRango, alcance, perfil, esAdmin, datos, filtrar, calcularCierre, traerTodo, supabase, maquinas }
 * @returns [{ nombre, doc }]
 */
export async function armarReportes({ secciones, maquinaId, separado, contexto }) {
  const c = contexto;
  const multiDia = c.desde !== c.hasta;
  const rango = multiDia ? `${c.desde}_${c.hasta}` : c.desde;
  const generado = new Intl.DateTimeFormat('es-PE', { timeZone: ZONA_HORARIA, dateStyle: 'short', timeStyle: 'short' }).format(new Date());
  const pie = `Generado el ${generado} por ${c.perfil.nombre}`;
  const subtitulo = `${c.textoRango} · ${c.alcance}`;
  const nuevo = (titulo) => new DocumentoPDF({ titulo, subtitulo, pie });

  // Datos que no están ya en pantalla (cada sesión y cada venta).
  const maquinasElegidas = c.maquinas.filter((m) => !maquinaId || String(m.id) === String(maquinaId));
  const [sesiones, ventas] = await Promise.all([
    secciones.laser ? c.traerTodo(() => {
      let q = c.supabase.from('sesiones_laser')
        .select('fecha, creado_en, lectura_inicial_min, lectura_final_min, minutos, tarifa_minuto, monto, monto_pagado, metodo_pago, cliente, vendedor_id, maquina_id, vendedor:perfiles(nombre)')
        .gte('fecha', c.desde).lte('fecha', c.hasta).eq('anulada', false);
      if (maquinaId) q = q.eq('maquina_id', maquinaId);
      return q.order('fecha').order('creado_en');
    }).then((f) => c.filtrar(f)) : [],
    secciones.ventas ? c.traerTodo(() => c.supabase.from('ventas')
      .select('id, fecha, creado_en, metodo_pago, monto_pagado, total, cliente, vendedor_id, vendedor:perfiles(nombre), venta_items(concepto, presentacion, cantidad, precio_unitario, subtotal)')
      .gte('fecha', c.desde).lte('fecha', c.hasta).eq('anulada', false)
      .order('fecha').order('creado_en')).then((f) => c.filtrar(f)) : [],
  ]);

  const docs = [];
  let unico = null;
  const documento = (titulo, nombre) => {
    if (!separado) {
      if (!unico) { unico = { nombre: `reporte_${rango}.pdf`, doc: nuevo('Reporte del taller'), partes: [] }; docs.push(unico); }
      unico.partes.push(nombre);
      return unico.doc;
    }
    const d = { nombre: `${nombre}_${rango}.pdf`, doc: nuevo(titulo) };
    docs.push(d);
    return d.doc;
  };

  if (secciones.cierre) seccionCierre(documento('Cierre de caja', 'cierre'), c, multiDia);
  if (secciones.laser) {
    if (!separado && !maquinaId) resumenMaquinas(documento('Láser por máquina', 'laser'), c, multiDia);
    for (const m of maquinasElegidas) {
      const propias = sesiones.filter((s) => s.maquina_id === m.id);
      // Con «todas las máquinas» se omiten las que no trabajaron en el rango.
      if (!propias.length && !maquinaId) continue;
      seccionMaquina(documento(`Láser · ${m.nombre}`, `laser_${nombreArchivo(m.nombre)}`), m, propias, c, multiDia);
    }
    // Por separado no hay tabla resumen: si ninguna máquina trabajó, el archivo de láser lo dice.
    if (separado && !maquinaId && !sesiones.length) {
      const d = documento('Láser por máquina', 'laser');
      d.seccion('Láser por máquina');
      d.parrafo('No hubo sesiones láser en este rango.');
    }
  }
  if (secciones.ventas) seccionVentas(documento('Ventas de materiales', 'ventas'), ventas, c, multiDia);
  if (secciones.gastos) seccionGastos(documento('Gastos', 'gastos'), c.filtrar(c.datos.gastos, 'creado_por'), c, multiDia);

  // Un solo archivo con una sola parte: que el nombre diga qué es.
  if (unico && new Set(unico.partes.map((p) => p.split('_')[0])).size === 1) {
    const partes = [...new Set(unico.partes)];
    unico.nombre = `${partes.length === 1 ? partes[0] : partes[0].split('_')[0]}_${rango}.pdf`;
  }
  return docs.map(({ nombre, doc }) => ({ nombre, doc }));
}

/** Descarga los documentos uno tras otro (los navegadores bloquean varias descargas simultáneas). */
export async function descargar(docs) {
  for (const [i, d] of docs.entries()) {
    if (i) await new Promise((r) => setTimeout(r, 450));
    descargarPDF(d.nombre, d.doc);
  }
}

/* ---------- Cierre de caja ---------- */
function seccionCierre(doc, c, multiDia) {
  const ingresos = c.filtrar(c.datos.ingresos);
  const gastos = c.filtrar(c.datos.gastos, 'creado_por');
  const cierre = c.calcularCierre(ingresos, gastos);
  const otros = METODOS.filter((m) => m !== 'efectivo').reduce((t, m) => t + cierre.pagadoPor[m], 0);

  doc.seccion('Cierre de caja', multiDia ? 'Suma de todos los días del rango' : '');
  doc.cifras([
    { etiqueta: 'Láser', valor: soles(cierre.laser), nota: cierre.minutos ? `${fmtDuracion(cierre.minutos)} cobrados` : '' },
    { etiqueta: 'Materiales', valor: soles(cierre.materiales) },
    { etiqueta: 'Yape y otros', valor: soles(otros) },
    { etiqueta: 'Gastos', valor: soles(cierre.gastosTotal) },
  ]);
  const filas = [
    { etiqueta: 'Láser', valor: numero2(cierre.laser) },
    { etiqueta: 'Materiales', valor: numero2(cierre.materiales) },
    { etiqueta: 'Total', valor: numero2(cierre.total), tipo: 'total' },
  ];
  for (const m of METODOS) {
    if (m !== 'efectivo' && cierre.pagadoPor[m] > 0) filas.push({ etiqueta: `- ${ETIQUETA_METODO[m]}`, valor: numero2(cierre.pagadoPor[m]), tipo: 'resta' });
  }
  if (cierre.porCobrar > 0) filas.push({ etiqueta: '- Por cobrar', valor: numero2(cierre.porCobrar), tipo: 'resta' });
  if (cierre.gastosPor.efectivo > 0) filas.push({ etiqueta: '- Gastos en efectivo', valor: numero2(cierre.gastosPor.efectivo), tipo: 'resta' });
  filas.push({ etiqueta: 'Efectivo en caja', valor: `S/ ${numero2(cierre.efectivo)}`, tipo: 'final' });
  doc.resumen(filas);

  // Por persona (como la tabla de Caja).
  const porPersona = new Map();
  for (const f of ingresos) {
    if (!porPersona.has(f.vendedor_id)) porPersona.set(f.vendedor_id, { nombre: f.vendedor, filas: [] });
    porPersona.get(f.vendedor_id).filas.push(f);
  }
  for (const g of gastos) if (!porPersona.has(g.creado_por)) porPersona.set(g.creado_por, { nombre: g.perfil?.nombre ?? '-', filas: [] });
  if (!porPersona.size) return;
  const totales = [];
  const filasPersona = [...porPersona.entries()]
    .sort((a, b) => a[1].nombre.localeCompare(b[1].nombre, 'es'))
    .map(([id, p]) => {
      const t = c.calcularCierre(p.filas, gastos.filter((g) => g.creado_por === id));
      totales.push(t);
      return [p.nombre, soles(t.laser), soles(t.materiales), soles(t.total), soles(t.pagadoPor.efectivo),
        soles(METODOS.filter((m) => m !== 'efectivo').reduce((s, m) => s + t.pagadoPor[m], 0)), soles(t.porCobrar), soles(t.gastosTotal)];
    });
  if (totales.length > 1) {
    const t = (f) => soles(totales.reduce((s, x) => s + f(x), 0));
    filasPersona.push({ tipo: 'total', celdas: ['Total', t((x) => x.laser), t((x) => x.materiales), t((x) => x.total), t((x) => x.pagadoPor.efectivo),
      t((x) => METODOS.filter((m) => m !== 'efectivo').reduce((s, m) => s + x.pagadoPor[m], 0)), t((x) => x.porCobrar), t((x) => x.gastosTotal)] });
  }
  doc.seccion(c.esAdmin ? 'Por persona' : 'Tu resumen');
  const der = (titulo) => ({ titulo, alinear: 'der' });
  doc.tabla({
    columnas: [{ titulo: 'Persona', ancho: 1.6 }, der('Láser'), der('Materiales'), der('Total'), der('Efectivo'), der('Yape y otros'), der('Por cobrar'), der('Gastos')],
    filas: filasPersona,
  });
}

/* ---------- Láser ---------- */
const textoPerdido = (minutos, meta) => (meta == null ? 'No se mide' : `${fmtDuracion(minutos)} (meta ${meta} min)`);

function resumenMaquinas(doc, c, multiDia) {
  doc.seccion('Láser por máquina', 'Tiempo perdido = huecos del contador entre sesiones');
  const filas = c.datos.laser.map((m) => [
    ...(multiDia ? [fechaCorta(m.fecha)] : []), m.maquina, String(m.sesiones),
    `${fmtHM(m.primera_lectura)} a ${fmtHM(m.ultima_lectura)}`, fmtDuracion(m.minutos_cobrados),
    textoPerdido(m.minutos_perdidos, m.meta_perdida_min), ...(c.esAdmin ? [soles(m.monto)] : []),
  ]);
  if (c.esAdmin && filas.length > 1) {
    filas.push({ tipo: 'total', celdas: [...(multiDia ? [''] : []), 'Total', String(suma(c.datos.laser, 'sesiones')), '',
      fmtDuracion(suma(c.datos.laser, 'minutos_cobrados')), '', soles(suma(c.datos.laser, 'monto'))] });
  }
  doc.tabla({
    columnas: [
      ...(multiDia ? [{ titulo: 'Fecha', ancho: 0.8 }] : []), { titulo: 'Máquina', ancho: 1.3 }, { titulo: 'Sesiones', alinear: 'der', ancho: 0.8 },
      { titulo: 'Contador', ancho: 1.7 }, { titulo: 'Cobrado', alinear: 'der' }, { titulo: 'Perdido', ancho: 1.5 },
      ...(c.esAdmin ? [{ titulo: 'Monto', alinear: 'der' }] : []),
    ],
    filas,
    vacio: 'No hubo sesiones láser en este rango.',
  });
}

function seccionMaquina(doc, m, sesiones, c, multiDia) {
  const tarifa = `Tarifa ${soles(m.tarifa_minuto)}/min`;
  const meta = m.meta_perdida_min == null ? 'tiempo perdido: no se mide' : `meta de tiempo perdido: ${m.meta_perdida_min} min/día`;
  doc.seccion(m.activa === false ? `${m.nombre} (desactivada)` : m.nombre, `${tarifa} · ${meta}`);

  const dias = c.datos.laser.filter((r) => r.maquina_id === m.id);
  if (dias.length === 1 && !multiDia) {
    const d = dias[0];
    doc.cifras([
      { etiqueta: 'Sesiones', valor: String(d.sesiones) },
      { etiqueta: 'Contador', valor: `${fmtHM(d.primera_lectura)} a ${fmtHM(d.ultima_lectura)}`, nota: `${fmtDuracion(d.minutos_contador)} en total` },
      { etiqueta: 'Tiempo cobrado', valor: fmtDuracion(d.minutos_cobrados) },
      d.meta_perdida_min == null
        ? { etiqueta: 'Tiempo perdido', valor: 'No se mide' }
        : { etiqueta: 'Tiempo perdido', valor: fmtDuracion(d.minutos_perdidos), nota: `Meta: ${d.meta_perdida_min} min`, tono: d.minutos_perdidos > d.meta_perdida_min ? 'rojo' : 'verde' },
    ]);
  } else if (dias.length) {
    doc.tabla({
      columnas: [{ titulo: 'Día', ancho: 0.9 }, { titulo: 'Sesiones', alinear: 'der', ancho: 0.8 }, { titulo: 'Contador', ancho: 1.8 },
        { titulo: 'Cobrado', alinear: 'der' }, { titulo: 'Perdido', ancho: 1.5 }, ...(c.esAdmin ? [{ titulo: 'Monto', alinear: 'der' }] : [])],
      filas: dias.map((d) => [fechaCorta(d.fecha), String(d.sesiones), `${fmtHM(d.primera_lectura)} a ${fmtHM(d.ultima_lectura)}`,
        fmtDuracion(d.minutos_cobrados), textoPerdido(d.minutos_perdidos, d.meta_perdida_min), ...(c.esAdmin ? [soles(d.monto)] : [])]),
    });
  }

  const conPersona = c.esAdmin;
  const filas = sesiones.map((s) => {
    const debe = Math.round((Number(s.monto) - Number(s.monto_pagado)) * 100) / 100;
    return [
      ...(multiDia ? [fechaCorta(s.fecha)] : []), hora(s.creado_en), ...(conPersona ? [s.vendedor?.nombre ?? ''] : []), s.cliente ?? '',
      `${fmtHM(s.lectura_inicial_min)} a ${fmtHM(s.lectura_final_min)}`, String(s.minutos),
      `${ETIQUETA_METODO[s.metodo_pago] ?? s.metodo_pago}${debe > 0 ? ` · debe ${numero2(debe)}` : ''}`, soles(s.monto),
    ];
  });
  if (sesiones.length) {
    const vacias = (multiDia ? 1 : 0) + (conPersona ? 1 : 0);
    filas.push({ tipo: 'total', celdas: ['Total', ...Array(vacias + 2).fill(''), String(suma(sesiones, 'minutos')), '', soles(suma(sesiones, 'monto'))] });
  }
  doc.tabla({
    columnas: [
      ...(multiDia ? [{ titulo: 'Fecha', ancho: 0.75 }] : []), { titulo: 'Hora', ancho: 0.75 }, ...(conPersona ? [{ titulo: 'Persona', ancho: 1.3 }] : []),
      { titulo: 'Cliente', ancho: 1.3 }, { titulo: 'Lecturas', ancho: 1.7 }, { titulo: 'Min', alinear: 'der', ancho: 0.6 },
      { titulo: 'Pago', ancho: 1.4 }, { titulo: 'Monto', alinear: 'der', ancho: 1 },
    ],
    filas,
    vacio: 'Sin sesiones en este rango.',
  });
}

/* ---------- Ventas de materiales ---------- */
function seccionVentas(doc, ventas, c, multiDia) {
  doc.seccion('Ventas de materiales', `${ventas.length} ${ventas.length === 1 ? 'venta' : 'ventas'}`);
  const conPersona = c.esAdmin;
  const filas = [];
  for (const v of ventas) {
    const debe = v.monto_pagado == null ? 0 : Math.round((Number(v.total) - Number(v.monto_pagado)) * 100) / 100;
    v.venta_items.forEach((i, n) => {
      const primera = n === 0;
      filas.push([
        ...(multiDia ? [primera ? fechaCorta(v.fecha) : ''] : []), primera ? hora(v.creado_en) : '',
        ...(conPersona ? [primera ? v.vendedor?.nombre ?? '' : ''] : []), primera ? v.cliente ?? '' : '',
        i.concepto, cantidadTexto(i.cantidad, i.presentacion), soles(i.precio_unitario), soles(i.subtotal),
        primera ? `${ETIQUETA_METODO[v.metodo_pago] ?? v.metodo_pago}${debe > 0 ? ` · debe ${numero2(debe)}` : ''}` : '',
      ]);
    });
  }
  if (ventas.length) {
    const vacias = (multiDia ? 1 : 0) + (conPersona ? 1 : 0) + 4;
    filas.push({ tipo: 'total', celdas: ['Total', ...Array(vacias).fill(''), soles(suma(ventas, 'total')), ''] });
  }
  doc.tabla({
    columnas: [
      ...(multiDia ? [{ titulo: 'Fecha', ancho: 0.7 }] : []), { titulo: 'Hora', ancho: 0.7 }, ...(conPersona ? [{ titulo: 'Persona', ancho: 1.1 }] : []),
      { titulo: 'Cliente', ancho: 1 }, { titulo: 'Producto', ancho: 2.2 }, { titulo: 'Cantidad', ancho: 0.9 },
      { titulo: 'P. unit.', alinear: 'der', ancho: 0.9 }, { titulo: 'Subtotal', alinear: 'der', ancho: 0.95 }, { titulo: 'Pago', ancho: 1.2 },
    ],
    filas,
    vacio: 'No se vendieron materiales en este rango.',
  });
  if (!ventas.length) return;

  // Resumen por producto (enteras, medias y otros).
  const productos = new Map();
  for (const f of c.filtrar(c.datos.productos)) {
    const clave = `${f.producto_id ?? 'x'}|${f.concepto}`;
    if (!productos.has(clave)) productos.set(clave, { concepto: f.concepto, entera: 0, media: 0, unidad: 0, total: 0 });
    const p = productos.get(clave);
    p[f.presentacion] += Number(f.cantidad);
    p.total += Number(f.total);
  }
  const lista = [...productos.values()].sort((a, b) => b.total - a.total);
  if (lista.length) {
    doc.seccion('Resumen por producto');
    const n = (x) => (x ? numero(x) : '-');
    doc.tabla({
      columnas: [{ titulo: 'Producto', ancho: 3 }, { titulo: 'Enteras', alinear: 'der' }, { titulo: 'Medias', alinear: 'der' },
        { titulo: 'Otros', alinear: 'der' }, { titulo: 'Total', alinear: 'der', ancho: 1.2 }],
      filas: [...lista.map((p) => [p.concepto, n(p.entera), n(p.media), n(p.unidad), soles(p.total)]),
        ...(lista.length > 1 ? [{ tipo: 'total', celdas: ['Total', '', '', '', soles(lista.reduce((t, p) => t + p.total, 0))] }] : [])],
    });
  }

  // Cómo se cobró.
  const cobrado = METODOS.map((m) => [m, ventas.filter((v) => v.metodo_pago === m).reduce((t, v) => t + Number(v.monto_pagado ?? v.total), 0)]).filter(([, x]) => x > 0);
  const porCobrar = Math.max(0, Math.round((suma(ventas, 'total') - cobrado.reduce((t, [, x]) => t + x, 0)) * 100) / 100);
  doc.seccion('Cobrado por método');
  doc.resumen([
    ...cobrado.map(([m, x]) => ({ etiqueta: ETIQUETA_METODO[m], valor: numero2(x) })),
    ...(porCobrar > 0 ? [{ etiqueta: 'Por cobrar', valor: numero2(porCobrar), tipo: 'resta' }] : []),
    { etiqueta: 'Total vendido', valor: `S/ ${numero2(suma(ventas, 'total'))}`, tipo: 'final' },
  ]);
}

/* ---------- Gastos ---------- */
function seccionGastos(doc, gastos, c, multiDia) {
  doc.seccion('Gastos');
  const conPersona = c.esAdmin;
  const filas = gastos.map((g) => [
    ...(multiDia ? [fechaCorta(g.fecha)] : []), hora(g.creado_en), ...(conPersona ? [g.perfil?.nombre ?? ''] : []),
    g.concepto, ETIQUETA_METODO[g.metodo_pago] ?? g.metodo_pago, soles(g.monto),
  ]);
  if (gastos.length) {
    filas.push({ tipo: 'total', celdas: ['Total', ...Array((multiDia ? 1 : 0) + (conPersona ? 1 : 0) + 2).fill(''), soles(suma(gastos, 'monto'))] });
  }
  doc.tabla({
    columnas: [
      ...(multiDia ? [{ titulo: 'Fecha', ancho: 0.7 }] : []), { titulo: 'Hora', ancho: 0.7 }, ...(conPersona ? [{ titulo: 'Persona', ancho: 1.2 }] : []),
      { titulo: 'Concepto', ancho: 3 }, { titulo: 'Pagado con', ancho: 1.1 }, { titulo: 'Monto', alinear: 'der', ancho: 1 },
    ],
    filas,
    vacio: 'Sin gastos en este rango.',
  });
}
