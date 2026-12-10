// Catálogo de productos y buscador (compartido por Ventas y Stock).
import { supabase } from './supabase.js';
import { normalizar } from './ui.js';
import { datosGuardados, guardarDatos } from './cache.js';

/** Productos con stock calculado (costo solo llega si eres admin). Quedan guardados para la próxima visita. */
export async function cargarProductos(idUsuario) {
  const { data, error } = await supabase.rpc('stock_productos');
  if (error) throw error;
  if (idUsuario) guardarDatos(idUsuario, 'productos', data);
  return preparar(data);
}

/** Catálogo guardado de la última visita (para mostrarlo al instante), o null. */
export function productosGuardados(idUsuario) {
  const data = datosGuardados(idUsuario, 'productos');
  return Array.isArray(data) ? preparar(data) : null;
}

function preparar(data) {
  return data.map((p) => ({
    ...p,
    _material: normalizar(p.material),
    _espesor: normalizar(p.espesor),
    _medida: normalizar(p.medida),
    _texto: normalizar(`${p.material} ${p.espesor} ${p.medida}`),
  }));
}

export const nombreCorto = (p) => [p.material, p.espesor].filter(Boolean).join(' ');
export const nombreLargo = (p) => nombreCorto(p) + (p.medida ? ` · ${p.medida}` : '');

/**
 * Interpreta la forma del cuaderno: "2 panka 1.5", "1/2 liner 1", "media maqueta 2".
 * Devuelve { cantidad, presentacion, consulta }.
 */
export function interpretarConsulta(texto) {
  let t = normalizar(texto);
  let cantidad = 1;
  let presentacion = 'entera';
  const m = t.match(/^(\d{1,3}|1\/2|½|media|medias)\s+(.+)$/);
  if (m) {
    if (['1/2', '½', 'media', 'medias'].includes(m[1])) presentacion = 'media';
    else cantidad = Number(m[1]);
    t = m[2];
    // "2 medias panka 1.5"
    const m2 = t.match(/^(medias?|1\/2)\s+(.+)$/);
    if (m2) { presentacion = 'media'; t = m2[2]; }
  }
  return { cantidad: cantidad || 1, presentacion, consulta: t };
}

/** Busca por palabras (sin tildes ni mayúsculas). El espesor exacto pesa más. */
export function buscarProductos(productos, consulta, limite = Infinity) {
  const palabras = normalizar(consulta).split(' ').filter(Boolean);
  if (!palabras.length) return productos.slice(0, limite);
  const resultado = [];
  for (const p of productos) {
    let puntos = 0;
    let coincide = true;
    for (const w of palabras) {
      if (p._espesor === w) puntos += 3;
      else if (p._material.split(' ').some((parte) => parte.startsWith(w))) puntos += 2;
      else if (p._medida === w) puntos += 2;
      else if (p._texto.includes(w)) puntos += 1;
      else { coincide = false; break; }
    }
    if (coincide) resultado.push({ p, puntos });
  }
  return resultado
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, limite)
    .map((r) => r.p);
}
