// Ventas de materiales: anotar rápido como en el cuaderno y ver las ventas del día.
import { supabase } from './supabase.js';
import { iniciarPagina, paginaLista } from './layout.js';
import {
  el, llenar, icono, soles, numero, num, hoyISO, fechaLarga, hora, avisar, avisarError, mensajeError,
  ocupado, confirmar, segmentos, ETIQUETA_METODO, METODOS,
} from './ui.js';
import { cargarProductos, productosGuardados, buscarProductos, interpretarConsulta, nombreLargo } from './productos.js';

const { esAdmin, session } = await iniciarPagina('ventas');
const uid = session.user.id;

let hoy = hoyISO();
const $id = (id) => document.getElementById(id);
const buscar = $id('buscar');
const resultados = $id('resultados');
const listaLineas = $id('lineas');
const errorVenta = $id('error-venta');

// El catálogo de la última visita sirve para buscar al instante; se actualiza en segundo plano.
let productos = productosGuardados(uid) ?? [];
let productosCargados = productos.length > 0;
let lineas = [];   // { clave, producto, concepto, presentacion, cantidad, precio, precioManual, nodos }
let metodo = 'efectivo';
let siguienteClave = 1;

$id('fecha-hoy').textContent = `Hoy, ${fechaLarga(hoy)}`;
llenar($id('metodos'), segmentos({
  nombre: 'metodo', valor: metodo,
  opciones: METODOS.map((m) => [m, ETIQUETA_METODO[m]]),
  alCambiar: (v) => { metodo = v; },
}));

/* ---------- Buscador ---------- */
function mostrarResultados() {
  const texto = buscar.value.trim();
  const estado = $id('estado-busqueda');
  if (!texto) { llenar(resultados); estado.textContent = ''; return; }
  if (!productosCargados) {
    llenar(resultados, el('li', { class: 'cargando', text: 'Cargando productos…' }));
    return;
  }
  const { cantidad, presentacion, consulta } = interpretarConsulta(texto);
  const encontrados = buscarProductos(productos.filter((p) => p.activo), consulta, 8);
  estado.textContent = encontrados.length
    ? `${encontrados.length} ${encontrados.length === 1 ? 'producto' : 'productos'}. Enter agrega el primero.`
    : 'Sin resultados.';
  if (!encontrados.length) {
    llenar(resultados, el('li', { class: 'vacio' },
      el('span', { text: `No hay productos que coincidan con «${consulta}».` }),
      el('button', { class: 'btn btn--secundario btn--chico', type: 'button', onclick: () => agregarOtro(consulta, cantidad) }, 'Agregar como otro concepto'),
    ));
    return;
  }
  const prefijo = presentacion === 'media' ? (cantidad > 1 ? `${cantidad} medias · ` : 'Media · ') : cantidad > 1 ? `${cantidad} × ` : '';
  llenar(resultados, encontrados.map((p, i) => {
    const precio = presentacion === 'media' ? p.precio_media : p.precio_venta;
    return el('li', {},
      el('button', {
        type: 'button', class: i === 0 ? 'sugerido' : '', tabindex: -1,
        onclick: () => agregarProducto(p, cantidad, presentacion),
        onkeydown: navegarResultados,
      },
        el('span', { class: 'r-nombre' },
          el('strong', { text: prefijo + nombreLargo(p) }),
          el('span', { text: `Stock: ${numero(p.stock)}${presentacion === 'media' ? ' · precio de media plancha' : ''}` })),
        el('span', { class: 'r-precio', text: precio === null ? 'Sin precio' : soles(precio) }),
      ));
  }));
}

function navegarResultados(e) {
  const botones = [...resultados.querySelectorAll('button')];
  const i = botones.indexOf(e.currentTarget);
  if (e.key === 'ArrowDown') { e.preventDefault(); botones[i + 1]?.focus(); }
  if (e.key === 'ArrowUp') { e.preventDefault(); (i > 0 ? botones[i - 1] : buscar).focus(); }
  if (e.key === 'Escape') { buscar.focus(); }
}

buscar.addEventListener('input', mostrarResultados);
buscar.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    resultados.querySelector('button')?.click();
  } else if (e.key === 'ArrowDown') {
    e.preventDefault();
    resultados.querySelector('button')?.focus();
  } else if (e.key === 'Escape') {
    buscar.value = '';
    mostrarResultados();
  }
});

/* ---------- Líneas de la venta ---------- */
function precioPorDefecto(p, presentacion) {
  const v = presentacion === 'media' ? p.precio_media : p.precio_venta;
  return v === null ? NaN : Number(v);
}

function agregarProducto(p, cantidad = 1, presentacion = 'entera') {
  const existente = lineas.find((l) => l.producto?.id === p.id && l.presentacion === presentacion && !l.precioManual);
  if (existente) {
    existente.cantidad += cantidad;
    existente.nodos.cantidad.value = existente.cantidad;
    actualizarLinea(existente);
  } else {
    const linea = {
      clave: siguienteClave++, producto: p, concepto: nombreLargo(p),
      presentacion, cantidad, precio: precioPorDefecto(p, presentacion), precioManual: false,
    };
    lineas.push(linea);
    listaLineas.append(dibujarLinea(linea));
    actualizarLinea(linea);
  }
  buscar.value = '';
  mostrarResultados();
  buscar.focus();
  errorVenta.textContent = '';
}

function agregarOtro(textoInicial = '', cantidad = 1) {
  const linea = {
    clave: siguienteClave++, producto: null, concepto: textoInicial,
    presentacion: 'unidad', cantidad, precio: NaN, precioManual: true,
  };
  lineas.push(linea);
  const nodo = dibujarLinea(linea);
  listaLineas.append(nodo);
  actualizarLinea(linea);
  buscar.value = '';
  mostrarResultados();
  (textoInicial ? linea.nodos.precio : linea.nodos.concepto).focus();
}
$id('btn-otro').addEventListener('click', () => agregarOtro());

function dibujarLinea(l) {
  const id = `l${l.clave}`;
  const nodos = {};
  nodos.cantidad = el('input', {
    class: 'entrada entrada--chica entrada--num linea__cant', id: `${id}-cant`, inputmode: 'numeric',
    value: l.cantidad, autocomplete: 'off',
    oninput: () => { l.cantidad = num(nodos.cantidad.value); actualizarLinea(l); },
  });
  nodos.precio = el('input', {
    class: 'entrada entrada--chica entrada--num linea__precio', id: `${id}-precio`, inputmode: 'decimal',
    value: Number.isNaN(l.precio) ? '' : l.precio.toFixed(2), placeholder: '0.00', autocomplete: 'off',
    oninput: () => { l.precio = num(nodos.precio.value); l.precioManual = true; actualizarLinea(l); },
  });
  nodos.subtotal = el('span', { class: 'linea__subtotal', 'aria-live': 'off' });

  const nombre = l.producto
    ? el('span', { class: 'linea__nombre', text: l.concepto })
    : el('div', { class: 'campo' },
        el('label', { for: `${id}-concepto`, class: 'sr-only', text: 'Descripción del concepto' }),
        nodos.concepto = el('input', {
          class: 'entrada entrada--chica', id: `${id}-concepto`, value: l.concepto, maxlength: 120,
          placeholder: 'Descripción (corte, servicio…)', autocomplete: 'off',
          oninput: () => { l.concepto = nodos.concepto.value; nodos.quitar.setAttribute('aria-label', `Quitar ${l.concepto || 'línea'}`); },
        }));
  const deQue = () => el('span', { class: 'sr-only', text: ` de ${l.concepto || 'otro concepto'}` });
  nodos.quitar = el('button', {
    class: 'btn-icono linea__quitar', type: 'button', 'aria-label': `Quitar ${l.concepto || 'línea'}`, title: 'Quitar',
    onclick: () => quitarLinea(l, li),
  }, icono('cerrar'));

  const li = el('li', { class: 'linea' },
    nombre,
    el('div', { class: 'linea__controles' },
      el('div', { class: 'campo' }, el('label', { for: `${id}-cant` }, 'Cant.', deQue()), nodos.cantidad),
      l.producto
        ? el('fieldset', {},
            el('legend', {}, 'Plancha', deQue()),
            segmentos({
              nombre: `${id}-pres`, valor: l.presentacion, chicos: true,
              opciones: [['entera', 'Entera'], ['media', 'Media']],
              alCambiar: (v) => {
                l.presentacion = v;
                if (!l.precioManual) {
                  l.precio = precioPorDefecto(l.producto, v);
                  nodos.precio.value = Number.isNaN(l.precio) ? '' : l.precio.toFixed(2);
                }
                actualizarLinea(l);
              },
            }))
        : null,
      el('div', { class: 'campo' }, el('label', { for: `${id}-precio` }, 'Precio c/u (S/)', deQue()), nodos.precio),
      nodos.subtotal,
    ),
    nodos.quitar,
  );
  l.nodos = nodos;
  return li;
}

function quitarLinea(l, li) {
  lineas = lineas.filter((x) => x !== l);
  li.remove();
  actualizarTotal();
  buscar.focus();
}

function actualizarLinea(l) {
  const valido = l.cantidad > 0 && l.precio >= 0;
  l.nodos.subtotal.textContent = valido ? soles(l.cantidad * l.precio) : '—';
  actualizarTotal();
}

function totalVenta() {
  return lineas.reduce((t, l) => t + (l.cantidad > 0 && l.precio >= 0 ? Math.round(l.cantidad * l.precio * 100) / 100 : 0), 0);
}

function actualizarTotal() {
  const total = totalVenta();
  $id('total').textContent = soles(total);
  $id('pagado').placeholder = lineas.length ? `Total ${soles(total)}` : 'Total';
  if (!lineas.length) {
    llenar(listaLineas, el('li', { class: 'vacio', id: 'lineas-vacio' },
      el('span', { class: 'mano', text: 'Busca un material para empezar' })));
  } else {
    $id('lineas-vacio')?.remove();
  }
}

/* ---------- Guardar ---------- */
$id('form-venta').addEventListener('submit', async (e) => {
  e.preventDefault();
  errorVenta.textContent = '';
  if (!lineas.length) {
    errorVenta.textContent = 'Agrega al menos un producto a la venta.';
    buscar.focus();
    return;
  }
  for (const l of lineas) {
    if (!l.producto && !l.concepto.trim()) {
      errorVenta.textContent = 'Escribe la descripción del «otro concepto».';
      l.nodos.concepto.focus();
      return;
    }
    if (!(l.cantidad > 0)) {
      errorVenta.textContent = `Revisa la cantidad de «${l.concepto}»: debe ser mayor que 0.`;
      l.nodos.cantidad.focus();
      return;
    }
    if (!(l.precio >= 0)) {
      errorVenta.textContent = `Escribe el precio de «${l.concepto}».`;
      l.nodos.precio.focus();
      return;
    }
  }
  const pagadoTxt = $id('pagado').value.trim();
  const pagado = num(pagadoTxt);
  if (pagadoTxt && !(pagado >= 0)) {
    errorVenta.textContent = 'Revisa el monto pagado: escribe solo números (por ejemplo 20.50).';
    $id('pagado').focus();
    return;
  }
  if (pagadoTxt && pagado > totalVenta()) {
    errorVenta.textContent = `El monto pagado no puede ser mayor que el total (${soles(totalVenta())}). Si te dieron un billete más grande, deja el campo vacío: el vuelto no se registra.`;
    $id('pagado').focus();
    return;
  }

  const items = lineas.map((l) => l.producto
    ? { producto_id: l.producto.id, presentacion: l.presentacion, cantidad: l.cantidad, precio_unitario: l.precio }
    : { concepto: l.concepto.trim(), cantidad: l.cantidad, precio_unitario: l.precio });

  const boton = $id('btn-guardar');
  ocupado(boton, true);
  const { error } = await supabase.rpc('registrar_venta', {
    p_items: items,
    p_metodo_pago: metodo,
    p_monto_pagado: pagadoTxt ? pagado : null,
    p_cliente: $id('cliente').value.trim() || null,
  });
  ocupado(boton, false);
  if (error) { errorVenta.textContent = mensajeError(error); return; }

  avisar(`Venta guardada · ${soles(totalVenta())}`);
  lineas = [];
  listaLineas.replaceChildren();
  $id('form-venta').reset();
  metodo = 'efectivo';
  document.querySelector('input[name="metodo"][value="efectivo"]').checked = true;
  actualizarTotal();
  buscar.focus();
  cargarVentasHoy();
  recargarProductos();
});

/* ---------- Ventas de hoy ---------- */
function cantidadTexto(i) {
  const n = Number(i.cantidad);
  if (i.presentacion === 'media') return n === 1 ? '½ ' : `${numero(n)} medias `;
  if (i.presentacion === 'unidad') return n === 1 ? '' : `${numero(n)} × `;
  return `${numero(n)} `;
}

async function cargarVentasHoy() {
  const lista = $id('ventas-hoy');
  const { data, error } = await supabase
    .from('ventas')
    .select('id, total, monto_pagado, metodo_pago, cliente, anulada, creado_en, vendedor:perfiles(nombre), venta_items(concepto, presentacion, cantidad, subtotal)')
    .eq('fecha', hoy)
    .order('creado_en', { ascending: false });
  if (error) {
    llenar(lista, el('li', {}, el('div', { class: 'aviso aviso--error', role: 'alert' }, mensajeError(error))));
    return;
  }
  const validas = data.filter((v) => !v.anulada && v.venta_items.length);
  const total = validas.reduce((t, v) => t + Number(v.total), 0);
  $id('titulo-hoy').textContent = esAdmin ? 'Ventas de hoy' : 'Tus ventas de hoy';
  $id('total-hoy').textContent = soles(total);

  if (!data.length) {
    llenar(lista, el('li', { class: 'vacio' }, el('span', { class: 'mano', text: 'Aún no hay ventas hoy' })));
    return;
  }
  llenar(lista, data.filter((v) => v.venta_items.length).map((v) => {
    const resumen = v.venta_items.map((i) => cantidadTexto(i) + i.concepto).join(', ');
    const debe = v.monto_pagado !== null && Number(v.monto_pagado) < Number(v.total)
      ? el('span', { class: 'insignia insignia--ambar', text: `Debe ${soles(v.total - v.monto_pagado)}` }) : null;
    const detalle = [hora(v.creado_en), esAdmin ? v.vendedor?.nombre : null, v.cliente, ETIQUETA_METODO[v.metodo_pago]]
      .filter(Boolean).join(' · ');
    return el('li', { class: v.anulada ? 'anulada' : '' },
      el('div', { class: 'lista__principal' },
        el('span', { class: 'lista__titulo' }, resumen,
          v.anulada ? [' ', el('span', { class: 'insignia insignia--gris', text: 'Anulada' })] : null),
        el('span', { class: 'lista__detalle' }, detalle, debe ? [' ', debe] : null),
      ),
      el('span', { class: 'lista__monto', text: soles(v.total) }),
      esAdmin && !v.anulada
        ? el('button', { class: 'btn-icono', type: 'button', 'aria-label': `Anular venta de ${soles(v.total)} (${resumen})`, title: 'Anular', onclick: () => anular(v, resumen) }, icono('basura'))
        : null,
    );
  }));
}

async function anular(v, resumen) {
  const ok = await confirmar({
    titulo: '¿Anular esta venta?',
    mensaje: `${resumen} · ${soles(v.total)}. El stock se devuelve y deja de contar en la caja.`,
    aceptar: 'Sí, anular',
  });
  if (!ok) return;
  const { error } = await supabase.from('ventas').update({ anulada: true }).eq('id', v.id);
  if (error) return avisarError(error);
  avisar('Venta anulada.');
  cargarVentasHoy();
  recargarProductos();
}

async function recargarProductos() {
  try {
    productos = await cargarProductos(uid);
    productosCargados = true;
    mostrarResultados();
  } catch (error) {
    avisarError(error);
  }
}

// Enter dentro de una línea no guarda la venta: vuelve al buscador.
$id('form-venta').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.target === buscar || e.target.type === 'submit' || e.target.tagName === 'BUTTON') return;
  e.preventDefault();
  buscar.focus();
});

// Avisar si se intenta salir con una venta sin guardar.
window.addEventListener('beforeunload', (e) => {
  if (lineas.length) { e.preventDefault(); e.returnValue = ''; }
});

// Si la página queda abierta hasta el día siguiente, pasar al nuevo día.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible' || hoyISO() === hoy) return;
  hoy = hoyISO();
  $id('fecha-hoy').textContent = `Hoy, ${fechaLarga(hoy)}`;
  cargarVentasHoy();
});

actualizarTotal();
try {
  await Promise.all([recargarProductos(), cargarVentasHoy()]);
} finally {
  paginaLista();
}
