// Stock: catálogo con buscador, compras, ajustes y productos (estas tres solo admin).
import { supabase } from './supabase.js';
import { iniciarPagina, paginaLista } from './layout.js';
import {
  el, llenar, soles, numero, num, hoyISO, fechaCorta, avisar, mensajeError, ocupado,
  leerParam, escribirParams, segmentos, ETIQUETA_METODO, METODOS, normalizar,
} from './ui.js';
import { cargarProductos, productosGuardados, buscarProductos, nombreLargo } from './productos.js';

const { esAdmin, session } = await iniciarPagina('stock');
const uid = session.user.id;
const $id = (id) => document.getElementById(id);

let productos = [];
const q = $id('q');
const filtroMaterial = $id('material');
const filtroBajo = $id('bajo');

q.value = leerParam('q') ?? '';
filtroBajo.checked = leerParam('bajo') === '1';

const esBajo = (p) => Number(p.stock) < 0 || (Number(p.stock_minimo) > 0 && Number(p.stock) <= Number(p.stock_minimo));

/* ---------- Catálogo ---------- */
function dibujarCabecera() {
  const cols = ['Producto', 'Medida', 'Entera', 'Media', 'Stock'];
  const clases = ['', '', 'num', 'num', 'num'];
  if (esAdmin) { cols.push('Costo prom.', 'Margen', ''); clases.push('num', 'num', 'acciones'); }
  llenar($id('cabecera'), cols.map((c, i) => el('th', { scope: 'col', class: clases[i] }, c || el('span', { class: 'sr-only', text: 'Acciones' }))));
}

function insigniaStock(p) {
  const s = Number(p.stock);
  if (s < 0) return el('span', { class: 'insignia insignia--rojo', title: 'Se vendió más de lo comprado: registra la compra o un conteo' }, `${numero(s)} · faltan compras`);
  if (esBajo(p)) return el('span', { class: 'insignia insignia--ambar' }, `${numero(s)} · poco`);
  return numero(s);
}

function dibujarTabla() {
  const visibles = productos.filter((p) => esAdmin || p.activo);
  let lista = buscarProductos(visibles, q.value);
  if (filtroMaterial.value) lista = lista.filter((p) => p.material === filtroMaterial.value);
  if (filtroBajo.checked) lista = lista.filter(esBajo);

  const bajos = visibles.filter((p) => p.activo && esBajo(p)).length;
  $id('resumen-stock').textContent = `${visibles.length} ${visibles.length === 1 ? 'producto' : 'productos'}${bajos ? ` · ${bajos} con poco stock` : ''}`;
  $id('conteo').textContent = lista.length === visibles.length ? '' : `Mostrando ${lista.length} de ${visibles.length}`;

  if (!lista.length) {
    llenar($id('filas'), el('tr', {}, el('td', { colspan: esAdmin ? 8 : 5, class: 'vacio' },
      el('span', { class: 'mano', text: 'No hay productos con ese filtro' }),
      el('button', { class: 'btn btn--secundario btn--chico', type: 'button', onclick: limpiarFiltros, text: 'Quitar filtros' }))));
    return;
  }

  llenar($id('filas'), lista.map((p) => {
    const costo = p.costo_promedio === null ? null : Number(p.costo_promedio);
    const margen = costo !== null && p.precio_venta ? Number(p.precio_venta) - costo : null;
    return el('tr', {},
      el('td', { class: 'principal' }, [p.material, p.espesor].filter(Boolean).join(' '),
        !p.activo ? [' ', el('span', { class: 'insignia insignia--gris', text: 'No disponible' })] : null),
      el('td', { 'data-etiqueta': 'Medida:' }, p.medida || '—'),
      el('td', { class: 'num', 'data-etiqueta': 'Entera:' }, p.precio_venta === null ? 'Sin precio' : soles(p.precio_venta)),
      el('td', { class: `num${p.precio_media === null ? ' tenue' : ''}`, 'data-etiqueta': 'Media:' }, p.precio_media === null ? '—' : soles(p.precio_media)),
      el('td', { class: `num${Number(p.stock) === 0 && !esBajo(p) ? ' tenue' : ''}`, 'data-etiqueta': 'Stock:' }, insigniaStock(p)),
      esAdmin ? [
        el('td', { class: `num${costo === null ? ' tenue' : ''}`, 'data-etiqueta': 'Costo:' }, costo === null ? '—' : soles(costo)),
        el('td', { class: `num${margen === null ? ' tenue' : ''}`, 'data-etiqueta': 'Margen:' }, margen === null ? '—'
          : `${soles(margen)} (${Math.round((margen / Number(p.precio_venta)) * 100)}%)`),
        el('td', { class: 'acciones' },
          el('button', { class: 'btn btn--secundario btn--chico', type: 'button', onclick: () => abrirCompra(p.id), 'aria-label': `Registrar compra de ${nombreLargo(p)}` }, 'Compra'),
          ' ',
          el('button', { class: 'btn btn--fantasma btn--chico', type: 'button', onclick: () => abrirProducto(p.id), 'aria-label': `Editar ${nombreLargo(p)}` }, 'Editar')),
      ] : null,
    );
  }));
}

function limpiarFiltros() {
  q.value = '';
  filtroMaterial.value = '';
  filtroBajo.checked = false;
  sincronizarURL();
  dibujarTabla();
  q.focus();
}

function sincronizarURL() {
  escribirParams({ q: q.value.trim(), material: filtroMaterial.value, bajo: filtroBajo.checked ? '1' : '' });
}

q.addEventListener('input', () => { sincronizarURL(); dibujarTabla(); });
filtroMaterial.addEventListener('change', () => { sincronizarURL(); dibujarTabla(); });
filtroBajo.addEventListener('change', () => { sincronizarURL(); dibujarTabla(); });

function materiales() {
  return [...new Set(productos.map((p) => p.material))].sort((a, b) => normalizar(a).localeCompare(normalizar(b)));
}

function llenarSelectores() {
  const actual = filtroMaterial.value || leerParam('material') || '';
  llenar(filtroMaterial, el('option', { value: '', text: 'Todos' }), materiales().map((m) => el('option', { value: m, text: m })));
  filtroMaterial.value = materiales().includes(actual) ? actual : '';
  llenar($id('lista-materiales'), materiales().map((m) => el('option', { value: m })));
  for (const id of ['compra-producto', 'ajuste-producto']) {
    llenar($id(id), el('option', { value: '', text: 'Elige un producto…' }),
      materiales().map((m) => el('optgroup', { label: m },
        productos.filter((p) => p.material === m).map((p) => el('option', { value: p.id, text: nombreLargo(p) + (p.activo ? '' : ' (no disponible)') })))));
  }
}

async function recargar({ conCompras = true } = {}) {
  try {
    productos = await cargarProductos(uid);
  } catch (error) {
    llenar($id('filas'), el('tr', {}, el('td', { colspan: 8 }, el('div', { class: 'aviso aviso--error', role: 'alert' }, mensajeError(error)))));
    return;
  }
  llenarSelectores();
  dibujarTabla();
  if (esAdmin && conCompras) return cargarCompras();
}

/* ---------- Compras recientes (admin) ---------- */
async function cargarCompras() {
  const { data, error } = await supabase.from('compras')
    .select('id, fecha, cantidad, costo_unitario, total, proveedor, metodo_pago, producto:productos(material, espesor, medida)')
    .order('fecha', { ascending: false }).order('creado_en', { ascending: false }).limit(20);
  const cuerpo = $id('compras');
  if (error) { llenar(cuerpo, el('tr', {}, el('td', { colspan: 6 }, mensajeError(error)))); return; }
  if (!data.length) {
    llenar(cuerpo, el('tr', {}, el('td', { colspan: 6, class: 'vacio' }, 'Aún no registras compras. Usa «Registrar compra» cuando llegue material.')));
    return;
  }
  llenar(cuerpo, data.map((c) => el('tr', {},
    el('td', { 'data-etiqueta': 'Fecha:' }, fechaCorta(c.fecha)),
    el('td', { class: 'principal' }, nombreLargo(c.producto)),
    el('td', { class: 'num', 'data-etiqueta': 'Cant.:' }, numero(c.cantidad)),
    el('td', { class: 'num', 'data-etiqueta': 'Costo c/u:' }, soles(c.costo_unitario)),
    el('td', { class: 'num', 'data-etiqueta': 'Total:' }, soles(c.total)),
    el('td', {}, [c.proveedor, ETIQUETA_METODO[c.metodo_pago]].filter(Boolean).join(' · ')),
  )));
}

/* ---------- Diálogos ---------- */
for (const dlg of document.querySelectorAll('dialog')) {
  dlg.querySelector('[data-cerrar]')?.addEventListener('click', () => dlg.close());
}

// Compra
const formCompra = $id('form-compra');
llenar($id('compra-metodo'), METODOS.map((m) => el('option', { value: m, text: ETIQUETA_METODO[m] })));
function abrirCompra(idProducto = '') {
  formCompra.reset();
  formCompra.producto.value = idProducto;
  formCompra.fecha.value = hoyISO();
  $id('error-compra').textContent = '';
  $id('compra-total').textContent = '';
  $id('dlg-compra').showModal();
  (idProducto ? formCompra.cantidad : formCompra.producto).focus();
}
formCompra.addEventListener('input', () => {
  const t = num(formCompra.cantidad.value) * num(formCompra.costo.value);
  $id('compra-total').textContent = t > 0 ? `Total de la compra: ${soles(t)}` : '';
});
formCompra.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $id('error-compra');
  const cantidad = num(formCompra.cantidad.value);
  const costo = num(formCompra.costo.value);
  if (!formCompra.producto.value) { err.textContent = 'Elige el producto que compraste.'; formCompra.producto.focus(); return; }
  if (!formCompra.fecha.value) { err.textContent = 'Indica la fecha de compra.'; formCompra.fecha.focus(); return; }
  if (!(cantidad > 0)) { err.textContent = 'La cantidad debe ser mayor que 0.'; formCompra.cantidad.focus(); return; }
  if (!(costo >= 0)) { err.textContent = 'Escribe el precio de compra por plancha (por ejemplo 9.00).'; formCompra.costo.focus(); return; }
  const boton = $id('btn-guardar-compra');
  ocupado(boton, true);
  const { error } = await supabase.from('compras').insert({
    producto_id: Number(formCompra.producto.value), fecha: formCompra.fecha.value,
    cantidad, costo_unitario: costo, metodo_pago: formCompra.metodo.value,
    proveedor: formCompra.proveedor.value.trim() || null,
  });
  ocupado(boton, false);
  if (error) { err.textContent = mensajeError(error); return; }
  $id('dlg-compra').close();
  avisar(`Compra registrada: ${numero(cantidad)} ${cantidad === 1 ? 'plancha' : 'planchas'} · ${soles(cantidad * costo)}`);
  recargar();
});

// Ajuste
const formAjuste = $id('form-ajuste');
let motivo = 'conteo';
function textosAjuste() {
  const p = productos.find((x) => x.id === Number(formAjuste.producto.value));
  $id('ajuste-cantidad-etiqueta').textContent = motivo === 'conteo' ? 'Planchas que contaste' : 'Planchas que salen';
  $id('ajuste-ayuda').textContent = p
    ? `Stock en el sistema: ${numero(p.stock)}.${motivo === 'conteo' ? ' Se ajusta a lo que contaste.' : ' Puedes usar 0.5 para media plancha.'}`
    : '';
}
llenar($id('ajuste-motivos'), segmentos({
  nombre: 'motivo', valor: motivo,
  opciones: [['conteo', 'Conteo / stock inicial'], ['uso', 'Uso en trabajo'], ['merma', 'Merma']],
  alCambiar: (v) => { motivo = v; textosAjuste(); },
}));
formAjuste.producto.addEventListener('change', textosAjuste);
function abrirAjuste() {
  formAjuste.reset();
  motivo = 'conteo';
  formAjuste.querySelector('input[value="conteo"]').checked = true;
  $id('error-ajuste').textContent = '';
  textosAjuste();
  $id('dlg-ajuste').showModal();
  formAjuste.producto.focus();
}
formAjuste.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $id('error-ajuste');
  const p = productos.find((x) => x.id === Number(formAjuste.producto.value));
  const valor = num(formAjuste.cantidad.value);
  if (!p) { err.textContent = 'Elige el producto.'; formAjuste.producto.focus(); return; }
  if (Number.isNaN(valor) || valor < 0) { err.textContent = 'Escribe una cantidad válida (0 o más).'; formAjuste.cantidad.focus(); return; }
  const cantidad = motivo === 'conteo' ? Math.round((valor - Number(p.stock)) * 10) / 10 : -valor;
  if (cantidad === 0) { err.textContent = motivo === 'conteo' ? 'El conteo coincide con el sistema: no hay nada que ajustar.' : 'La cantidad debe ser mayor que 0.'; return; }
  const boton = $id('btn-guardar-ajuste');
  ocupado(boton, true);
  const { error } = await supabase.from('ajustes_stock').insert({
    producto_id: p.id, cantidad, motivo, notas: formAjuste.notas.value.trim() || null,
  });
  ocupado(boton, false);
  if (error) { err.textContent = mensajeError(error); return; }
  $id('dlg-ajuste').close();
  avisar(`Stock de ${nombreLargo(p)} ajustado (${cantidad > 0 ? '+' : ''}${numero(cantidad)}).`);
  recargar();
});

// Producto
const formProducto = $id('form-producto');
let editando = null;
async function abrirProducto(id = null) {
  formProducto.reset();
  $id('error-producto').textContent = '';
  editando = null;
  $id('dlg-producto-titulo').textContent = id ? 'Editar producto' : 'Nuevo producto';
  if (id) {
    const { data, error } = await supabase.from('productos').select('*').eq('id', id).single();
    if (error) { avisar(mensajeError(error), 'error'); return; }
    editando = data;
    formProducto.material.value = data.material;
    formProducto.espesor.value = data.espesor;
    formProducto.medida.value = data.medida;
    formProducto.minimo.value = data.stock_minimo;
    formProducto.precio.value = data.precio_venta ?? '';
    formProducto.media.value = data.precio_media ?? '';
    formProducto.activo.checked = data.activo;
  }
  $id('dlg-producto').showModal();
  formProducto.material.focus();
}
formProducto.addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $id('error-producto');
  const material = formProducto.material.value.trim();
  const precioTxt = formProducto.precio.value.trim();
  const mediaTxt = formProducto.media.value.trim();
  const precio = num(precioTxt), media = num(mediaTxt), minimo = num(formProducto.minimo.value || 0);
  if (!material) { err.textContent = 'Escribe el material (por ejemplo Panka).'; formProducto.material.focus(); return; }
  if (precioTxt && !(precio >= 0)) { err.textContent = 'El precio de la plancha entera debe ser un número.'; formProducto.precio.focus(); return; }
  if (mediaTxt && !(media >= 0)) { err.textContent = 'El precio de media plancha debe ser un número.'; formProducto.media.focus(); return; }
  if (!(minimo >= 0)) { err.textContent = 'El stock mínimo debe ser 0 o más.'; formProducto.minimo.focus(); return; }
  const fila = {
    material, espesor: formProducto.espesor.value.trim(), medida: formProducto.medida.value.trim(),
    precio_venta: precioTxt ? precio : null, precio_media: mediaTxt ? media : null,
    stock_minimo: minimo, activo: formProducto.activo.checked,
  };
  const esp = num(fila.espesor);
  fila.espesor_orden = Number.isNaN(esp) ? (editando?.espesor_orden ?? null) : esp;
  const boton = $id('btn-guardar-producto');
  ocupado(boton, true);
  const { error } = editando
    ? await supabase.from('productos').update(fila).eq('id', editando.id)
    : await supabase.from('productos').insert(fila);
  ocupado(boton, false);
  if (error) { err.textContent = mensajeError(error); return; }
  $id('dlg-producto').close();
  avisar(editando ? 'Producto actualizado.' : 'Producto agregado.');
  recargar();
});

if (esAdmin) {
  $id('acciones-admin').hidden = false;
  $id('zona-compras').hidden = false;
  $id('btn-compra').addEventListener('click', () => abrirCompra());
  $id('btn-ajuste').addEventListener('click', abrirAjuste);
  $id('btn-producto').addEventListener('click', () => abrirProducto());
}

dibujarCabecera();
// Lo guardado de la última visita se ve al instante; el servidor lo confirma enseguida.
const guardados = productosGuardados(uid);
if (guardados) {
  productos = guardados;
  llenarSelectores();
  dibujarTabla();
}
try {
  await Promise.all([recargar({ conCompras: false }), esAdmin ? cargarCompras() : null]);
} finally {
  paginaLista();
}
