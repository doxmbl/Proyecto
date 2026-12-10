// Servidor de pruebas: UN solo servidor HTTP que
//   1) sirve el sitio estático desde la raíz del repositorio,
//   2) emula Supabase Auth (/auth/v1) con JWT HS256 reales,
//   3) emula PostgREST (/rest/v1) sobre un Postgres local, ejecutando cada petición en su propia
//      transacción con el rol (anon/authenticated) y las claims del JWT, para que las políticas RLS,
//      los triggers y las funciones REALES de supabase/migrations se ejerciten de verdad.
// Solo cubre el subconjunto de PostgREST que usa el frontend (ver README de pruebas en el informe).
//
// Uso manual:  node tests/e2e/servidor.mjs --preparar [--puerto 8787]
import http from 'node:http';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import path from 'node:path';
import { readFile, stat } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import pg from 'pg';
import { RAIZ, CONEXION, claveCorrecta, hashClave } from './base-datos.mjs';
import { validarNuevoUsuario, MENSAJES } from '../../supabase/functions/crear-usuario/validar.js';

/* ====================================================================================
 * JWT HS256
 * ==================================================================================== */
export function firmarJWT(payload, secreto) {
  const cabecera = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const cuerpo = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const firma = crypto.createHmac('sha256', secreto).update(`${cabecera}.${cuerpo}`).digest('base64url');
  return `${cabecera}.${cuerpo}.${firma}`;
}

class ErrorJWT extends Error {
  constructor(message, vencido = false) { super(message); this.vencido = vencido; }
}

export function verificarJWT(token, secreto) {
  const partes = String(token ?? '').split('.');
  if (partes.length !== 3) throw new ErrorJWT('Expected 3 parts in JWT; got ' + partes.length);
  const [c, b, f] = partes;
  let cabecera, payload;
  try {
    cabecera = JSON.parse(Buffer.from(c, 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(b, 'base64url').toString('utf8'));
  } catch {
    throw new ErrorJWT('JWT cannot be decoded');
  }
  if (cabecera.alg !== 'HS256') throw new ErrorJWT('Wrong or unsupported encoding algorithm');
  const esperado = crypto.createHmac('sha256', secreto).update(`${c}.${b}`).digest();
  const recibido = Buffer.from(f, 'base64url');
  if (recibido.length !== esperado.length || !crypto.timingSafeEqual(recibido, esperado)) {
    throw new ErrorJWT('JWSError JWSInvalidSignature');
  }
  if (typeof payload.exp === 'number' && payload.exp < Date.now() / 1000) throw new ErrorJWT('JWT expired', true);
  return payload;
}

/* ====================================================================================
 * Utilidades HTTP
 * ==================================================================================== */
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

class ErrorHTTP extends Error {
  constructor(estado, cuerpo, cabeceras = {}) {
    super(cuerpo?.message ?? cuerpo?.msg ?? `HTTP ${estado}`);
    this.estado = estado;
    this.cuerpo = cuerpo;
    this.cabeceras = cabeceras;
  }
}

const errorPgrst = (estado, code, message, details = null, hint = null) =>
  new ErrorHTTP(estado, { code, details, hint, message });

function responder(res, estado, cuerpo, cabeceras = {}) {
  const texto = cuerpo === undefined || cuerpo === null ? '' : typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo);
  res.writeHead(estado, {
    'Cache-Control': 'no-store',
    ...(texto ? { 'Content-Type': 'application/json; charset=utf-8' } : {}),
    ...cabeceras,
  });
  res.end(texto);
}

async function leerCuerpo(req, limite = 1_000_000) {
  const trozos = [];
  let total = 0;
  for await (const t of req) {
    total += t.length;
    if (total > limite) throw errorPgrst(413, 'PGRST000', 'Cuerpo demasiado grande');
    trozos.push(t);
  }
  return Buffer.concat(trozos).toString('utf8');
}

async function leerJSON(req, { vacio = undefined } = {}) {
  const texto = await leerCuerpo(req);
  if (!texto.trim()) return vacio;
  try {
    return JSON.parse(texto);
  } catch {
    throw errorPgrst(400, 'PGRST102', 'Empty or invalid json');
  }
}

/** Identificador SQL entre comillas dobles (seguro ante cualquier nombre). */
const q = (nombre) => `"${String(nombre).replace(/"/g, '""')}"`;

/* ====================================================================================
 * Esquema (introspección de pg_catalog)
 * ==================================================================================== */
async function leerEsquema(pool) {
  const tablas = new Map();
  const { rows: rel } = await pool.query(`
    select c.oid::int as oid, c.relname as nombre
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'p', 'f')`);
  for (const r of rel) tablas.set(r.nombre, { oid: r.oid, nombre: r.nombre, columnas: [] });
  const porOid = new Map([...tablas.values()].map((t) => [t.oid, t]));

  const { rows: cols } = await pool.query(`
    select a.attrelid::int as oid, a.attname as nombre, format_type(a.atttypid, a.atttypmod) as tipo
      from pg_attribute a
     where a.attrelid = any($1::oid[]) and a.attnum > 0 and not a.attisdropped
     order by a.attrelid, a.attnum`, [[...porOid.keys()]]);
  for (const c of cols) porOid.get(c.oid)?.columnas.push({ nombre: c.nombre, tipo: c.tipo });

  const { rows: fks } = await pool.query(`
    select con.conname as nombre, con.conrelid::int as origen, con.confrelid::int as destino,
           array(select a.attname from unnest(con.conkey) with ordinality k(n, i)
                   join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.n order by k.i)::text[] as columnas,
           array(select a.attname from unnest(con.confkey) with ordinality k(n, i)
                   join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k.n order by k.i)::text[] as referidas
      from pg_constraint con
     where con.contype = 'f' and con.connamespace = 'public'::regnamespace`);
  const relaciones = fks
    .filter((f) => porOid.has(f.origen) && porOid.has(f.destino))
    .map((f) => ({ ...f, origen: porOid.get(f.origen).nombre, destino: porOid.get(f.destino).nombre }));

  const funciones = new Map();
  const { rows: fns } = await pool.query(`
    select p.proname as nombre, p.proretset as conjunto, p.pronargs as nargs, p.pronargdefaults as ndefectos,
           p.prorettype::regtype::text as retorno, t.typtype as tipo_retorno, t.typrelid::int as relid_retorno,
           coalesce(p.proargnames, '{}') as argnombres, coalesce(p.proargmodes::text[], '{}') as argmodos,
           array(select x::regtype::text from unnest(p.proargtypes) x) as argtipos,
           array(select x::regtype::text from unnest(coalesce(p.proallargtypes, p.proargtypes::oid[])) x) as todostipos
      from pg_proc p join pg_type t on t.oid = p.prorettype
     where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'
       and p.prorettype <> 'trigger'::regtype`);
  for (const f of fns) {
    const modos = f.argmodos.length ? f.argmodos : f.argtipos.map(() => 'i');
    const entradas = [];
    const salidas = [];
    modos.forEach((m, i) => {
      const arg = { nombre: f.argnombres[i] ?? '', tipo: f.todostipos[i] };
      if (m === 'i' || m === 'b' || m === 'v') entradas.push(arg);
      if (m === 'o' || m === 'b' || m === 't') salidas.push(arg);
    });
    entradas.forEach((a, i) => { a.tieneDefecto = i >= f.nargs - f.ndefectos; });
    let columnas = salidas.map((s) => ({ nombre: s.nombre, tipo: s.tipo }));
    if (!columnas.length && f.tipo_retorno === 'c') columnas = porOid.get(f.relid_retorno)?.columnas ?? [];
    const esRelacion = f.conjunto || f.tipo_retorno === 'c' || columnas.length > 0;
    if (!funciones.has(f.nombre)) funciones.set(f.nombre, []);
    funciones.get(f.nombre).push({
      nombre: f.nombre, entradas, columnas, esRelacion, conjunto: f.conjunto, retorno: f.retorno,
    });
  }
  return { tablas, relaciones, funciones };
}

/* ====================================================================================
 * Parser de select=, filtros, order
 * ==================================================================================== */
function parsearSeleccion(texto) {
  const s = String(texto ?? '*').replace(/\s+(?=(?:[^"]*"[^"]*")*[^"]*$)/g, '') || '*';
  let i = 0;
  const fallo = () => errorPgrst(400, 'PGRST100', `"failed to parse select parameter (${s})" (line 1, column ${i + 1})`,
    `unexpected "${s[i] ?? 'end of input'}"`);
  const ident = () => {
    if (s[i] === '"') {
      const fin = s.indexOf('"', i + 1);
      if (fin < 0) throw fallo();
      const v = s.slice(i + 1, fin);
      i = fin + 1;
      return v;
    }
    const m = /^[^,():!"]+/.exec(s.slice(i));
    if (!m) throw fallo();
    i += m[0].length;
    return m[0];
  };
  const item = () => {
    if (s[i] === '*') { i += 1; return { tipo: 'todo' }; }
    if (s.startsWith('...', i)) throw errorPgrst(400, 'PGRST100', 'El emulador no soporta "..." (spread) en select');
    let nombre = ident();
    let alias = null;
    if (s[i] === ':' && s[i + 1] !== ':') { i += 1; alias = nombre; nombre = ident(); }
    const pistas = [];
    while (s[i] === '!') { i += 1; pistas.push(ident()); }
    if (s[i] === '(') {
      i += 1;
      const interior = s[i] === ')' ? [] : lista();
      if (s[i] !== ')') throw fallo();
      i += 1;
      return { tipo: 'embed', relacion: nombre, alias, pistas, interior };
    }
    if (pistas.length) throw fallo();
    let cast = null;
    if (s[i] === ':' && s[i + 1] === ':') { i += 2; cast = ident(); }
    return { tipo: 'col', nombre, alias, cast };
  };
  const lista = () => {
    const items = [item()];
    while (s[i] === ',') { i += 1; items.push(item()); }
    return items;
  };
  const resultado = lista();
  if (i !== s.length) throw fallo();
  return resultado;
}

/** Divide por comas de primer nivel (respeta paréntesis y comillas dobles). */
function dividirNivelSuperior(texto) {
  const partes = [];
  let nivel = 0, comillas = false, actual = '';
  for (let i = 0; i < texto.length; i += 1) {
    const ch = texto[i];
    if (ch === '"' && texto[i - 1] !== '\\') comillas = !comillas;
    if (!comillas) {
      if (ch === '(') nivel += 1;
      if (ch === ')') nivel -= 1;
      if (ch === ',' && nivel === 0) { partes.push(actual); actual = ''; continue; }
    }
    actual += ch;
  }
  if (actual !== '' || partes.length) partes.push(actual);
  return partes;
}

const sinComillas = (v) => (v.length >= 2 && v.startsWith('"') && v.endsWith('"') ? v.slice(1, -1).replace(/\\"/g, '"') : v);

const OPERADORES = {
  eq: '=', neq: '<>', gt: '>', gte: '>=', lt: '<', lte: '<=',
  like: 'like', ilike: 'ilike', match: '~', imatch: '~*',
};

/** "eq.5", "not.in.(1,2)", "is.null" → { negar, op, valor } */
function parsearOperacion(texto) {
  let t = texto;
  let negar = false;
  if (t.startsWith('not.')) { negar = true; t = t.slice(4); }
  const p = t.indexOf('.');
  if (p < 0) throw errorPgrst(400, 'PGRST100', `"failed to parse filter (${texto})"`);
  const op = t.slice(0, p);
  const valor = t.slice(p + 1);
  if (!(op in OPERADORES) && op !== 'in' && op !== 'is') {
    throw errorPgrst(400, 'PGRST100', `"failed to parse filter (${texto})"`, `El emulador no soporta el operador "${op}"`);
  }
  return { negar, op, valor };
}

/** Árbol lógico de or=(...)/and=(...) */
function parsearLogica(interior) {
  return dividirNivelSuperior(interior).map((parte) => {
    const m = /^(not\.)?(and|or)\((.*)\)$/s.exec(parte);
    if (m) return { tipo: m[2], negar: Boolean(m[1]), hijos: parsearLogica(m[3]) };
    const p = parte.indexOf('.');
    if (p < 0) throw errorPgrst(400, 'PGRST100', `"failed to parse logic tree (${interior})"`);
    return { tipo: 'cond', columna: parte.slice(0, p), ...parsearOperacion(parte.slice(p + 1)) };
  });
}

function parsearOrden(texto) {
  return dividirNivelSuperior(texto).filter(Boolean).map((item) => {
    const partes = item.split('.');
    const columna = partes.shift();
    let dir = 'asc', nulos = null;
    for (const p of partes) {
      if (p === 'asc' || p === 'desc') dir = p;
      else if (p === 'nullsfirst' || p === 'nullslast') nulos = p;
      else throw errorPgrst(400, 'PGRST100', `"failed to parse order (${texto})"`);
    }
    if (!columna || columna.includes('(')) throw errorPgrst(400, 'PGRST100', `"failed to parse order (${texto})"`, 'El emulador no ordena por columnas de recursos incrustados');
    return { columna, dir, nulos };
  });
}

const PARAMS_RESERVADOS = new Set(['select', 'columns', 'on_conflict']);

/** Agrupa los parámetros de la URL por ruta de recurso incrustado ('' = raíz). */
function parsearParametros(searchParams, omitir = new Set()) {
  const nodos = new Map();
  const nodo = (ruta) => {
    const clave = ruta.join('.');
    if (!nodos.has(clave)) nodos.set(clave, { condiciones: [], orden: null, limite: null, offset: null });
    return nodos.get(clave);
  };
  for (const [clave, valor] of searchParams) {
    if (PARAMS_RESERVADOS.has(clave) || omitir.has(clave)) continue;
    const partes = clave.split('.');
    const ultimo = partes.at(-1);
    if (ultimo === 'order') nodo(partes.slice(0, -1)).orden = parsearOrden(valor);
    else if (ultimo === 'limit' || ultimo === 'offset') {
      if (!/^\d+$/.test(valor)) throw errorPgrst(400, 'PGRST100', `"failed to parse ${ultimo} (${valor})"`);
      nodo(partes.slice(0, -1))[ultimo === 'limit' ? 'limite' : 'offset'] = Number(valor);
    } else if (ultimo === 'or' || ultimo === 'and') {
      const negar = partes.at(-2) === 'not';
      const ruta = partes.slice(0, negar ? -2 : -1);
      const m = /^\((.*)\)$/s.exec(valor);
      if (!m) throw errorPgrst(400, 'PGRST100', `"failed to parse logic tree (${valor})"`);
      nodo(ruta).condiciones.push({ tipo: ultimo, negar, hijos: parsearLogica(m[1]) });
    } else {
      nodo(partes.slice(0, -1)).condiciones.push({ tipo: 'cond', columna: ultimo, ...parsearOperacion(valor) });
    }
  }
  if (!nodos.has('')) nodo([]);
  return nodos;
}

/* ====================================================================================
 * Constructor de SQL
 * ==================================================================================== */
class Consulta {
  constructor(esquema) {
    this.esquema = esquema;
    this.params = [];
    this.n = 0;
  }

  param(valor) {
    this.params.push(valor);
    return `$${this.params.length}`;
  }

  alias() {
    this.n += 1;
    return `pgrst_${this.n}`;
  }

  columna(meta, alias, nombre) {
    if (!meta.columnas.some((c) => c.nombre === nombre)) {
      throw errorPgrst(400, '42703', `column ${meta.nombre}.${nombre} does not exist`);
    }
    return `${q(alias)}.${q(nombre)}`;
  }

  condicion(meta, alias, c) {
    if (c.tipo === 'and' || c.tipo === 'or') {
      const partes = c.hijos.map((h) => this.condicion(meta, alias, h));
      const sql = `(${partes.join(c.tipo === 'and' ? ' and ' : ' or ')})`;
      return c.negar ? `not ${sql}` : sql;
    }
    const col = this.columna(meta, alias, c.columna);
    let sql;
    if (c.op === 'is') {
      const v = c.valor.toLowerCase();
      const mapa = { null: 'is null', not_null: 'is not null', true: 'is true', false: 'is false', unknown: 'is unknown' };
      if (!(v in mapa)) throw errorPgrst(400, 'PGRST100', `"failed to parse filter (is.${c.valor})"`);
      sql = `${col} ${mapa[v]}`;
    } else if (c.op === 'in') {
      const m = /^\((.*)\)$/s.exec(c.valor);
      if (!m) throw errorPgrst(400, 'PGRST100', `"failed to parse filter (in.${c.valor})"`);
      const lista = m[1] === '' ? [] : dividirNivelSuperior(m[1]).map(sinComillas);
      sql = `${col} = any(${this.param(lista)})`;
    } else {
      let valor = c.valor;
      if (c.op === 'like' || c.op === 'ilike') valor = valor.replace(/\*/g, '%');
      sql = `${col} ${OPERADORES[c.op]} ${this.param(sinComillas(valor))}`;
    }
    return c.negar ? `not (${sql})` : sql;
  }

  orden(meta, alias, orden) {
    if (!orden?.length) return '';
    return ` order by ${orden.map((o) => `${this.columna(meta, alias, o.columna)} ${o.dir}${o.nulos ? ` ${o.nulos === 'nullsfirst' ? 'nulls first' : 'nulls last'}` : ''}`).join(', ')}`;
  }

  /** Busca la relación entre `meta` y el recurso incrustado (muchos-a-uno u uno-a-muchos). */
  relacion(meta, embed) {
    const destino = this.esquema.tablas.get(embed.relacion);
    const pistas = embed.pistas.filter((p) => p !== 'inner' && p !== 'left');
    let candidatos = [];
    if (destino) {
      for (const r of this.esquema.relaciones) {
        if (r.origen === meta.nombre && r.destino === destino.nombre) candidatos.push({ tipo: 'm2o', r, destino });
        if (r.destino === meta.nombre && r.origen === destino.nombre) {
          if (!(r.origen === r.destino && candidatos.some((c) => c.r === r))) candidatos.push({ tipo: 'o2m', r, destino });
        }
      }
    }
    if (pistas.length) {
      const pista = pistas[0];
      candidatos = candidatos.filter(({ r }) => r.nombre === pista || (r.columnas.length === 1 && (r.columnas[0] === pista || r.referidas[0] === pista)));
    }
    if (!candidatos.length) {
      throw errorPgrst(400, 'PGRST200',
        `Could not find a relationship between '${meta.nombre}' and '${embed.relacion}' in the schema cache`,
        `Searched for a foreign key relationship between '${meta.nombre}' and '${embed.relacion}' in the schema 'public', but no matches were found.`);
    }
    if (candidatos.length > 1) {
      throw errorPgrst(300, 'PGRST201',
        `Could not embed because more than one relationship was found for '${meta.nombre}' and '${embed.relacion}'`,
        candidatos.map(({ r, tipo }) => ({ relationship: `${r.nombre} using ${r.origen}(${r.columnas}) and ${r.destino}(${r.referidas})`, cardinality: tipo === 'm2o' ? 'many-to-one' : 'one-to-many' })),
        `Try changing '${embed.relacion}' to one of the following: ${candidatos.map(({ r }) => `'${embed.relacion}!${r.nombre}'`).join(', ')}.`);
    }
    return candidatos[0];
  }

  /**
   * SELECT de un recurso: columnas (con recursos incrustados como subconsultas JSON), filtros, orden, límite.
   * `desde` es la expresión FROM (tabla, CTE o llamada a función).
   */
  select({ meta, desde, alias, seleccion, nodos, ruta = [], extra = [], conFiltros = true, conPaginado = true, paginado = {} }) {
    const opciones = nodos.get(ruta.join('.')) ?? { condiciones: [], orden: null, limite: null, offset: null };
    const columnas = [];
    const donde = [...extra];
    for (const it of seleccion) {
      if (it.tipo === 'todo') {
        for (const c of meta.columnas) columnas.push(`${q(alias)}.${q(c.nombre)}`);
      } else if (it.tipo === 'col') {
        let expr = this.columna(meta, alias, it.nombre);
        if (it.cast) {
          if (!/^[a-z_][a-z0-9_ ]*(\[\])?$/i.test(it.cast)) throw errorPgrst(400, 'PGRST100', `Tipo no permitido: ${it.cast}`);
          expr += `::${it.cast}`;
        }
        columnas.push(`${expr} as ${q(it.alias ?? it.nombre)}`);
      } else {
        const { tipo, r, destino } = this.relacion(meta, it);
        const a2 = this.alias();
        const union = tipo === 'm2o'
          ? r.columnas.map((c, i) => `${q(a2)}.${q(r.referidas[i])} = ${q(alias)}.${q(c)}`)
          : r.columnas.map((c, i) => `${q(a2)}.${q(c)} = ${q(alias)}.${q(r.referidas[i])}`);
        const nombre = it.alias ?? it.relacion;
        const sub = this.select({
          meta: destino, desde: `public.${q(destino.nombre)}`, alias: a2, seleccion: it.interior,
          nodos, ruta: [...ruta, nombre], extra: union,
        });
        const j = `${a2}_j`;
        const expr = tipo === 'm2o'
          ? `(select row_to_json(${q(j)}) from (${sub}) ${q(j)} limit 1)`
          : `(select coalesce(json_agg(${q(j)}), '[]'::json) from (${sub}) ${q(j)})`;
        columnas.push(`${expr} as ${q(nombre)}`);
        if (it.pistas.includes('inner')) {
          donde.push(tipo === 'm2o' ? `${expr} is not null` : `json_array_length(${expr}) > 0`);
        }
      }
    }
    if (conFiltros) for (const c of opciones.condiciones) donde.push(this.condicion(meta, alias, c));
    let sql = `select ${columnas.join(', ')} from ${desde} as ${q(alias)}`;
    if (donde.length) sql += ` where ${donde.join(' and ')}`;
    if (conPaginado) {
      sql += this.orden(meta, alias, opciones.orden);
      const limite = paginado.limite ?? opciones.limite;
      const offset = paginado.offset ?? opciones.offset;
      if (limite !== null && limite !== undefined) sql += ` limit ${Number(limite)}`;
      if (offset) sql += ` offset ${Number(offset)}`;
    }
    return sql;
  }

  where(meta, alias, nodos) {
    const opciones = nodos.get('') ?? { condiciones: [] };
    const donde = opciones.condiciones.map((c) => this.condicion(meta, alias, c));
    return donde.length ? ` where ${donde.join(' and ')}` : '';
  }
}

/** Envuelve un SELECT para obtener el número de filas, el arreglo JSON y el primer objeto. */
const comoJSON = (sql) =>
  `select count(*)::int as n, coalesce(json_agg(_r), '[]'::json)::text as cuerpo, (json_agg(_r) -> 0)::text as objeto from (${sql}) _r`;

/* ====================================================================================
 * Errores de Postgres → respuestas tipo PostgREST
 * ==================================================================================== */
function estadoDeErrorPg(code, rol) {
  if (!code) return 500;
  if (code === '42501') return rol === 'anon' ? 401 : 403;
  if (code === '23503' || code === '23505') return 409;
  if (code === '25006') return 405;
  if (code === 'P0001') return 400;
  if (code === '42883' || code === '42P01') return 404;
  if (code === '42P17') return 500;
  if (/^(08|53)/.test(code)) return 503;
  if (/^54/.test(code)) return 413;
  if (/^(28|0L|0P)/.test(code)) return 403;
  if (/^(09|25|2D|38|39|3B|40|55|57|58|F0|HV|XX|P0)/.test(code)) return 500;
  return 400;
}

/* ====================================================================================
 * Servidor
 * ==================================================================================== */
const ROLES = new Set(['anon', 'authenticated']);
const DURACION_TOKEN = 3600;

export async function iniciarServidor({
  baseDatos = 'e2e',
  puerto = 0,
  host = '127.0.0.1',
  secreto = crypto.randomBytes(32).toString('hex'),
  configLocal = true,
  log = process.env.E2E_LOG === '1',
  raiz = RAIZ,
  // 'no-store' (pruebas) o 'cloudflare': ETag + 304 y Cache-Control de _headers, como Cloudflare Pages.
  cacheEstatico = 'no-store',
  // Milisegundos de espera antes de responder a /auth, /rest y /functions (simula la distancia a Supabase).
  latenciaApi = 0,
} = {}) {
  const pool = new pg.Pool({ ...CONEXION, database: baseDatos, max: 8, options: '-c TimeZone=UTC' });
  let esquema = await leerEsquema(pool);
  const refrescos = new Map(); // refresh_token → { usuario, sesion }
  const registro = [];
  let base = '';

  const claveAnon = firmarJWT({ iss: 'supabase', ref: 'e2e-local', role: 'anon', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 10 * 365 * 86400 }, secreto);

  /* ---------- Auth ---------- */
  const iso = (d) => (d ? new Date(d).toISOString() : null);
  function usuarioJSON(u) {
    return {
      id: u.id,
      aud: 'authenticated',
      role: 'authenticated',
      email: u.email,
      email_confirmed_at: iso(u.created_at),
      phone: '',
      confirmed_at: iso(u.created_at),
      last_sign_in_at: new Date().toISOString(),
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: u.raw_user_meta_data ?? {},
      identities: [],
      created_at: iso(u.created_at),
      updated_at: iso(u.updated_at ?? u.created_at),
      is_anonymous: false,
    };
  }

  function crearSesion(u, sesion = crypto.randomUUID()) {
    const ahora = Math.floor(Date.now() / 1000);
    const expira = ahora + DURACION_TOKEN;
    const user = usuarioJSON(u);
    const access_token = firmarJWT({
      aud: 'authenticated', exp: expira, iat: ahora, iss: `${base}/auth/v1`, sub: u.id, email: u.email, phone: '',
      app_metadata: user.app_metadata, user_metadata: user.user_metadata, role: 'authenticated', aal: 'aal1',
      amr: [{ method: 'password', timestamp: ahora }], session_id: sesion, is_anonymous: false,
    }, secreto);
    const refresh_token = crypto.randomBytes(24).toString('base64url');
    refrescos.set(refresh_token, { usuario: u.id, sesion });
    return { access_token, token_type: 'bearer', expires_in: DURACION_TOKEN, expires_at: expira, refresh_token, user };
  }

  const errorAuth = (estado, code, msg, extra = {}) =>
    new ErrorHTTP(estado, { code, error_code: code, msg, message: msg, ...extra });

  async function buscarUsuario(campo, valor) {
    const sql = campo === 'email'
      ? 'select * from auth.users where lower(email) = lower($1)'
      : 'select * from auth.users where id = $1';
    const { rows } = await pool.query(sql, [valor]);
    return rows[0] ?? null;
  }

  function claimsDe(req, { requerido = false } = {}) {
    const auth = req.headers.authorization ?? '';
    const token = /^bearer\s+(.+)$/i.exec(auth)?.[1] ?? req.headers.apikey;
    if (!token) {
      if (requerido) throw errorAuth(401, 'no_authorization', 'This endpoint requires a Bearer token');
      return null;
    }
    return verificarJWT(token, secreto);
  }

  async function usuarioDelToken(req) {
    let claims;
    try {
      claims = claimsDe(req, { requerido: true });
    } catch (e) {
      if (e instanceof ErrorJWT) throw errorAuth(403, 'bad_jwt', `invalid JWT: unable to parse or verify signature, ${e.message}`);
      throw e;
    }
    if (!claims?.sub) throw errorAuth(403, 'bad_jwt', 'invalid claim: missing sub claim');
    const u = await buscarUsuario('id', claims.sub);
    if (!u) throw errorAuth(403, 'user_not_found', 'User from sub claim in JWT does not exist');
    return { u, claims };
  }

  async function manejarAuth(req, res, url) {
    // Como Kong en Supabase: sin apikey válida no se entra.
    try {
      verificarJWT(req.headers.apikey, secreto);
    } catch {
      throw new ErrorHTTP(401, { message: 'Invalid API key', hint: 'Double check your Supabase `anon` or `service_role` API key.' });
    }
    const ruta = url.pathname.slice('/auth/v1'.length);
    if (ruta === '/token' && req.method === 'POST') {
      const tipo = url.searchParams.get('grant_type');
      const cuerpo = (await leerJSON(req, { vacio: {} })) ?? {};
      if (tipo === 'password') {
        const u = cuerpo.email ? await buscarUsuario('email', String(cuerpo.email).trim()) : null;
        if (!u || !claveCorrecta(cuerpo.password, u.encrypted_password)) {
          throw new ErrorHTTP(400, {
            error: 'invalid_grant', error_description: 'Invalid login credentials',
            msg: 'Invalid login credentials', code: 'invalid_credentials', error_code: 'invalid_credentials',
          });
        }
        return responder(res, 200, crearSesion(u));
      }
      if (tipo === 'refresh_token') {
        const dato = refrescos.get(cuerpo.refresh_token);
        if (!dato) throw errorAuth(400, 'refresh_token_not_found', 'Invalid Refresh Token: Refresh Token Not Found');
        refrescos.delete(cuerpo.refresh_token);
        const u = await buscarUsuario('id', dato.usuario);
        if (!u) throw errorAuth(400, 'user_not_found', 'User not found');
        return responder(res, 200, crearSesion(u, dato.sesion));
      }
      throw errorAuth(400, 'validation_failed', 'Unsupported grant type');
    }
    if (ruta === '/user' && req.method === 'GET') {
      const { u } = await usuarioDelToken(req);
      return responder(res, 200, usuarioJSON(u));
    }
    if (ruta === '/user' && req.method === 'PUT') {
      const { u } = await usuarioDelToken(req);
      const cuerpo = (await leerJSON(req, { vacio: {} })) ?? {};
      if (cuerpo.password !== undefined) {
        const clave = String(cuerpo.password);
        if (clave.length < 6) {
          throw errorAuth(422, 'weak_password', 'Password should be at least 6 characters.', { weak_password: { reasons: ['length'] } });
        }
        if (claveCorrecta(clave, u.encrypted_password)) {
          throw errorAuth(422, 'same_password', 'New password should be different from the old password.');
        }
        await pool.query('update auth.users set encrypted_password = $2, updated_at = now() where id = $1', [u.id, hashClave(clave)]);
      }
      if (cuerpo.data && typeof cuerpo.data === 'object') {
        await pool.query('update auth.users set raw_user_meta_data = coalesce(raw_user_meta_data, \'{}\') || $2::jsonb, updated_at = now() where id = $1', [u.id, JSON.stringify(cuerpo.data)]);
      }
      if (cuerpo.email !== undefined && cuerpo.email !== u.email) {
        throw errorAuth(422, 'validation_failed', 'El emulador no permite cambiar el correo.');
      }
      return responder(res, 200, usuarioJSON(await buscarUsuario('id', u.id)));
    }
    if (ruta === '/logout' && req.method === 'POST') {
      const { claims } = await usuarioDelToken(req);
      const alcance = url.searchParams.get('scope') ?? 'global';
      for (const [token, dato] of refrescos) {
        if (dato.usuario !== claims.sub) continue;
        const misma = dato.sesion === claims.session_id;
        if (alcance === 'global' || (alcance === 'local' && misma) || (alcance === 'others' && !misma)) refrescos.delete(token);
      }
      return responder(res, 204);
    }
    throw errorAuth(404, 'not_found', `El emulador de Auth no implementa ${req.method} /auth/v1${ruta}`);
  }

  /* ---------- PostgREST ---------- */
  async function enTransaccion(rol, claims, req, fn) {
    const cliente = await pool.connect();
    try {
      await cliente.query('begin');
      await cliente.query(`set local role ${q(rol)}`);
      await cliente.query(
        "select set_config('request.jwt.claims', $1, true), set_config('request.method', $2, true), set_config('request.path', $3, true)",
        [JSON.stringify(claims), req.method, new URL(req.url, 'http://x').pathname],
      );
      const r = await fn(cliente);
      await cliente.query(r?.deshacer ? 'rollback' : 'commit');
      return r;
    } catch (e) {
      await cliente.query('rollback').catch(() => {});
      throw e;
    } finally {
      cliente.release();
    }
  }

  function preferencias(req) {
    const p = {};
    for (const parte of String(req.headers.prefer ?? '').split(',')) {
      const [k, v] = parte.trim().split('=');
      if (k) p[k] = v ?? true;
    }
    return p;
  }

  function rango(req) {
    const m = /^(\d+)-(\d*)$/.exec(String(req.headers.range ?? '').trim());
    if (!m || req.method !== 'GET') return {};
    const desde = Number(m[1]);
    return { offset: desde, limite: m[2] === '' ? null : Number(m[2]) - desde + 1 };
  }

  /** Respuesta final para GET / mutaciones con representación. */
  function respuestaFilas(res, req, fila, { estado = 200, total = null, offset = 0 } = {}) {
    const objeto = /application\/vnd\.pgrst\.object\+json/.test(req.headers.accept ?? '');
    const cabeceras = {
      'Content-Range': fila.n ? `${offset}-${offset + fila.n - 1}/${total ?? '*'}` : `*/${total ?? '*'}`,
    };
    if (objeto) {
      if (fila.n !== 1) {
        return { error: errorPgrst(406, 'PGRST116', 'Cannot coerce the result to a single JSON object', `The result contains ${fila.n} rows`) };
      }
      return { enviar: () => responder(res, estado, fila.objeto, { ...cabeceras, 'Content-Type': 'application/vnd.pgrst.object+json; charset=utf-8' }) };
    }
    return { cabeceras, enviar: () => responder(res, estado, fila.cuerpo, cabeceras) };
  }

  async function manejarRest(req, res, url) {
    let claims;
    try {
      claims = claimsDe(req) ?? { role: 'anon' };
    } catch (e) {
      if (e instanceof ErrorJWT) {
        throw errorPgrst(401, e.vencido ? 'PGRST303' : 'PGRST301', e.vencido ? 'JWT expired' : e.message, null, null);
      }
      throw e;
    }
    const rol = claims.role ?? 'anon';
    if (!ROLES.has(rol)) throw errorPgrst(401, 'PGRST301', `El emulador no acepta el rol "${rol}"`);

    const ruta = decodeURIComponent(url.pathname.slice('/rest/v1'.length)).replace(/^\/+/, '');
    const prefer = preferencias(req);
    if (prefer.resolution || url.searchParams.has('on_conflict')) {
      throw errorPgrst(400, 'PGRST100', 'El emulador no implementa upsert (Prefer: resolution / on_conflict)');
    }
    const representacion = prefer.return === 'representation';
    const seleccion = parsearSeleccion(url.searchParams.get('select') ?? '*');
    const consulta = new Consulta(esquema);

    /* RPC */
    if (ruta.startsWith('rpc/')) {
      const nombre = ruta.slice(4);
      let args = {};
      const omitir = new Set();
      const candidatas = esquema.funciones.get(nombre) ?? [];
      if (req.method === 'POST') {
        args = (await leerJSON(req, { vacio: {} })) ?? {};
        if (typeof args !== 'object' || Array.isArray(args)) throw errorPgrst(400, 'PGRST102', 'Los argumentos de la función deben ser un objeto JSON');
      } else if (req.method === 'GET' || req.method === 'HEAD') {
        const nombresEntrada = new Set(candidatas.flatMap((f) => f.entradas.map((a) => a.nombre)));
        for (const [k, v] of url.searchParams) if (nombresEntrada.has(k)) { args[k] = v; omitir.add(k); }
      } else {
        throw errorPgrst(405, 'PGRST101', 'Only GET or POST requests are allowed for RPC');
      }
      const claves = Object.keys(args);
      const fn = candidatas.find((f) =>
        claves.every((k) => f.entradas.some((a) => a.nombre === k))
        && f.entradas.every((a) => a.tieneDefecto || claves.includes(a.nombre)));
      if (!fn) {
        throw errorPgrst(404, 'PGRST202',
          `Could not find the function public.${nombre}${claves.length ? `(${claves.sort().join(', ')})` : ' without parameters'} in the schema cache`,
          `Searched for the function public.${nombre} with parameter${claves.length === 1 ? '' : 's'} ${claves.sort().join(', ') || '(none)'}, but no matches were found in the schema cache.`);
      }
      const llamada = `public.${q(fn.nombre)}(${claves.map((k) => {
        const arg = fn.entradas.find((a) => a.nombre === k);
        const v = args[k];
        const valor = v === null || v === undefined ? null
          : /^jsonb?$/.test(arg.tipo) ? JSON.stringify(v)
            : Array.isArray(v) && arg.tipo.endsWith('[]') ? v
              : typeof v === 'object' ? JSON.stringify(v) : String(v);
        return `${q(k)} := ${consulta.param(valor)}::${arg.tipo}`;
      }).join(', ')})`;
      const nodos = parsearParametros(url.searchParams, omitir);
      const r = await enTransaccion(rol, claims, req, async (cliente) => {
        if (!fn.esRelacion) {
          if (fn.retorno === 'void') {
            await cliente.query(`select ${llamada}`, consulta.params);
            return { enviar: () => responder(res, 204) };
          }
          const { rows } = await cliente.query(`select to_json(${llamada})::text as cuerpo`, consulta.params);
          return { enviar: () => responder(res, 200, rows[0].cuerpo ?? 'null') };
        }
        const meta = { nombre: fn.nombre, columnas: fn.columnas };
        const sql = consulta.select({ meta, desde: llamada, alias: fn.nombre, seleccion, nodos, paginado: rango(req) });
        const { rows } = await cliente.query(comoJSON(sql), consulta.params);
        const salida = respuestaFilas(res, req, rows[0], { offset: rango(req).offset ?? 0 });
        return salida.error ? { ...salida, deshacer: true } : salida;
      });
      if (r.error) throw r.error;
      return r.enviar();
    }

    /* Tablas */
    const meta = esquema.tablas.get(ruta);
    if (!meta || ruta.includes('/')) {
      throw errorPgrst(404, 'PGRST205', `Could not find the table 'public.${ruta}' in the schema cache`);
    }
    const nodos = parsearParametros(url.searchParams);
    const tabla = `public.${q(meta.nombre)}`;
    const alias = meta.nombre;

    if (req.method === 'GET' || req.method === 'HEAD') {
      const pag = rango(req);
      const r = await enTransaccion(rol, claims, req, async (cliente) => {
        const sql = consulta.select({ meta, desde: tabla, alias, seleccion, nodos, paginado: pag });
        const { rows } = await cliente.query(comoJSON(sql), consulta.params);
        let total = null;
        if (prefer.count) {
          const c2 = new Consulta(esquema);
          const where = c2.where(meta, alias, nodos);
          total = (await cliente.query(`select count(*)::int as n from ${tabla} as ${q(alias)}${where}`, c2.params)).rows[0].n;
        }
        const salida = respuestaFilas(res, req, rows[0], { total, offset: pag.offset ?? nodos.get('').offset ?? 0 });
        // HEAD: mismas cabeceras (Content-Range con el total, como PostgREST) y sin cuerpo.
        if (req.method === 'HEAD' && salida.enviar) return { enviar: () => responder(res, 200, null, salida.cabeceras) };
        return salida;
      });
      if (r.error) throw r.error;
      return r.enviar();
    }

    if (req.method === 'POST' || req.method === 'PATCH') {
      const cuerpo = await leerJSON(req);
      const esArreglo = Array.isArray(cuerpo);
      if (cuerpo === undefined || cuerpo === null || typeof cuerpo !== 'object' || (req.method === 'PATCH' && esArreglo)) {
        throw errorPgrst(400, 'PGRST102', 'Empty or invalid json');
      }
      const filas = esArreglo ? cuerpo : [cuerpo];
      let columnas = url.searchParams.get('columns')?.split(',').map((c) => sinComillas(c.trim())).filter(Boolean)
        ?? [...new Set(filas.flatMap((f) => Object.keys(f ?? {})))];
      for (const c of columnas) {
        if (!meta.columnas.some((x) => x.nombre === c)) {
          throw errorPgrst(400, 'PGRST204', `Could not find the '${c}' column of '${meta.nombre}' in the schema cache`);
        }
      }
      if (req.method === 'POST' && esArreglo && !filas.length) {
        return responder(res, 201, representacion ? '[]' : null);
      }
      const datos = consulta.param(JSON.stringify(cuerpo));
      let mutacion;
      if (req.method === 'POST') {
        const origen = esArreglo
          ? `json_populate_recordset(null::${tabla}, ${datos}::json)`
          : `json_populate_record(null::${tabla}, ${datos}::json)`;
        mutacion = columnas.length
          ? `insert into ${tabla} as ${q(alias)} (${columnas.map(q).join(', ')}) select ${columnas.map(q).join(', ')} from ${origen} as _b`
          : `insert into ${tabla} as ${q(alias)} default values`;
      } else {
        if (!columnas.length) return responder(res, representacion ? 200 : 204, representacion ? '[]' : null);
        mutacion = `update ${tabla} as ${q(alias)} set ${columnas.map((c) => `${q(c)} = _b.${q(c)}`).join(', ')}`
          + ` from json_populate_record(null::${tabla}, ${datos}::json) as _b${consulta.where(meta, alias, nodos)}`;
      }
      const estadoOk = req.method === 'POST' ? 201 : 200;
      const r = await enTransaccion(rol, claims, req, (cliente) => ejecutarMutacion(cliente, consulta, mutacion, { meta, alias, seleccion, nodos, representacion, estadoOk, res, req }));
      if (r.error) throw r.error;
      return r.enviar();
    }

    if (req.method === 'DELETE') {
      const mutacion = `delete from ${tabla} as ${q(alias)}${consulta.where(meta, alias, nodos)}`;
      const r = await enTransaccion(rol, claims, req, (cliente) => ejecutarMutacion(cliente, consulta, mutacion, { meta, alias, seleccion, nodos, representacion, estadoOk: 200, res, req }));
      if (r.error) throw r.error;
      return r.enviar();
    }

    throw errorPgrst(405, 'PGRST117', `Unsupported HTTP method: ${req.method}`);
  }

  async function ejecutarMutacion(cliente, consulta, mutacion, { meta, alias, seleccion, nodos, representacion, estadoOk, res, req }) {
    const objeto = /application\/vnd\.pgrst\.object\+json/.test(req.headers.accept ?? '');
    if (!representacion) {
      const r = await cliente.query(mutacion, consulta.params);
      if (objeto && r.rowCount !== 1) {
        return { deshacer: true, error: errorPgrst(406, 'PGRST116', 'Cannot coerce the result to a single JSON object', `The result contains ${r.rowCount} rows`) };
      }
      return { enviar: () => responder(res, estadoOk === 201 ? 201 : 204) };
    }
    const sql = consulta.select({ meta, desde: 'pgrst_source', alias, seleccion, nodos, conFiltros: false, conPaginado: false });
    const { rows } = await cliente.query(`with pgrst_source as (${mutacion} returning ${q(alias)}.*) ${comoJSON(sql)}`, consulta.params);
    const salida = respuestaFilas(res, req, rows[0], { estado: estadoOk });
    return salida.error ? { ...salida, deshacer: true } : salida;
  }

  /* ---------- Estático ---------- */
  const raizReal = path.resolve(raiz);
  // Reglas de _headers (solo Cache-Control), en orden: «/*» o «/carpeta/*» o una ruta exacta.
  let reglasCache = [];
  if (cacheEstatico === 'cloudflare') {
    try {
      const texto = await readFile(path.join(raizReal, '_headers'), 'utf8');
      let patron = null;
      for (const linea of texto.split(/\r?\n/)) {
        if (/^\S/.test(linea)) patron = linea.trim();
        else if (patron && /^\s+cache-control:/i.test(linea)) reglasCache.push([patron, linea.split(':').slice(1).join(':').trim()]);
      }
    } catch { /* sin _headers */ }
  }
  const coincide = (patron, ruta) => (patron.endsWith('*') ? ruta.startsWith(patron.slice(0, -1)) : ruta === patron);
  const cacheDe = (ruta) => reglasCache.filter(([p]) => coincide(p, ruta)).map(([, v]) => v).pop() ?? 'public, max-age=0, must-revalidate';
  async function servirEstatico(req, res, url) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return responder(res, 405, { message: 'Method Not Allowed' });
    let ruta;
    try {
      ruta = decodeURIComponent(url.pathname);
    } catch {
      return responder(res, 400, { message: 'Bad Request' });
    }
    if (configLocal && ruta === '/js/config.js') {
      res.writeHead(200, { 'Content-Type': TIPOS['.js'], 'Cache-Control': 'no-store' });
      return res.end(configJS({ url: base, claveAnon }));
    }
    const partes = ruta.split('/').filter(Boolean);
    if (partes.some((p) => p.startsWith('.') || p === 'node_modules')) return responder(res, 404, { message: 'Not Found' });
    let archivo = path.resolve(raizReal, ...partes);
    if (archivo !== raizReal && !archivo.startsWith(raizReal + path.sep)) return responder(res, 404, { message: 'Not Found' });
    try {
      let info = await stat(archivo);
      if (info.isDirectory()) {
        archivo = path.join(archivo, 'index.html');
        info = await stat(archivo);
      }
      const contenido = await readFile(archivo);
      const tipo = TIPOS[path.extname(archivo).toLowerCase()] ?? 'application/octet-stream';
      if (cacheEstatico === 'cloudflare') {
        const etag = `"${crypto.createHash('sha1').update(contenido).digest('hex').slice(0, 20)}"`;
        const cabeceras = { ETag: etag, 'Cache-Control': cacheDe(ruta) };
        if (req.headers['if-none-match'] === etag) { res.writeHead(304, cabeceras); return res.end(); }
        // Como Cloudflare: texto comprimido (gzip aquí; Cloudflare usa brotli, que comprime un poco más).
        const comprimir = /^(text\/|application\/json)/.test(tipo) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
        const cuerpo = comprimir ? zlib.gzipSync(contenido, { level: 6 }) : contenido;
        res.writeHead(200, {
          'Content-Type': tipo, 'Content-Length': cuerpo.length, ...cabeceras,
          ...(comprimir ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
        });
        return res.end(req.method === 'HEAD' ? undefined : cuerpo);
      }
      res.writeHead(200, {
        'Content-Type': tipo,
        'Content-Length': contenido.length,
        'Cache-Control': 'no-store',
      });
      return res.end(req.method === 'HEAD' ? undefined : contenido);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('No encontrado');
    }
  }

  /* ---------- Edge Functions (imita supabase/functions/crear-usuario/index.ts) ---------- */
  async function manejarFunciones(req, res, url) {
    const cors = { 'Access-Control-Allow-Origin': '*' };
    const nombre = url.pathname.slice('/functions/v1/'.length);
    if (nombre !== 'crear-usuario') return responder(res, 404, { code: 'NOT_FOUND', message: 'Requested function was not found' }, cors);
    if (req.method !== 'POST') return responder(res, 405, { error: 'Método no permitido.' }, cors);
    // Como el gateway con verify_jwt: sin un JWT válido no llega a la función.
    let claims;
    try { claims = claimsDe(req, { requerido: true }); } catch { return responder(res, 401, { code: 401, message: 'Invalid JWT' }, cors); }
    if (!claims?.sub) return responder(res, 401, { error: MENSAJES.sinSesion }, cors);
    const { rows: [quien] } = await pool.query('select rol, activo from public.perfiles where id = $1', [claims.sub]);
    if (!quien || quien.rol !== 'admin' || !quien.activo) return responder(res, 403, { error: MENSAJES.soloAdmin }, cors);
    let cuerpo;
    try { cuerpo = JSON.parse(await leerCuerpo(req)); } catch { return responder(res, 400, { error: 'Faltan los datos del usuario.' }, cors); }
    const { datos, error } = validarNuevoUsuario(cuerpo);
    if (error) return responder(res, 400, { error }, cors);
    if (await buscarUsuario('email', datos.email)) return responder(res, 409, { error: MENSAJES.correoExiste }, cors);
    const cliente = await pool.connect();
    try {
      await cliente.query('begin');
      const { rows: [u] } = await cliente.query(
        `insert into auth.users (email, raw_user_meta_data, encrypted_password)
         values ($1, jsonb_build_object('nombre', $2::text), $3) returning id`,
        [datos.email, datos.nombre, hashClave(datos.password)]);
      const { rows: [usuario] } = await cliente.query(
        `update public.perfiles set nombre = $2, rol = $3::public.rol_usuario where id = $1
         returning id, nombre, email, rol, activo`, [u.id, datos.nombre, datos.rol]);
      await cliente.query('commit');
      return responder(res, 201, { usuario }, cors);
    } catch (e) {
      await cliente.query('rollback');
      throw e;
    } finally {
      cliente.release();
    }
  }

  /* ---------- Enrutador ---------- */
  const servidor = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const inicio = Date.now();
    res.on('finish', () => {
      const entrada = { metodo: req.method, ruta: url.pathname + url.search, estado: res.statusCode, ms: Date.now() - inicio };
      registro.push(entrada);
      if (log || res.statusCode >= 500) console.error(`[servidor] ${entrada.metodo} ${entrada.ruta} → ${entrada.estado} (${entrada.ms} ms)`);
    });
    try {
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': req.headers['access-control-request-headers'] ?? '*',
          'Access-Control-Max-Age': '600',
        });
        return res.end();
      }
      if (latenciaApi && /^\/(auth|rest|functions)\/v1\//.test(url.pathname)) {
        await new Promise((ok) => setTimeout(ok, latenciaApi));
      }
      if (url.pathname.startsWith('/auth/v1/')) {
        res.setHeader('x-supabase-api-version', '2024-01-01');
        return await manejarAuth(req, res, url);
      }
      if (url.pathname.startsWith('/rest/v1/')) return await manejarRest(req, res, url);
      if (url.pathname.startsWith('/functions/v1/')) return await manejarFunciones(req, res, url);
      return await servirEstatico(req, res, url);
    } catch (e) {
      if (res.headersSent) { res.end(); return; }
      if (e instanceof ErrorHTTP) return responder(res, e.estado, e.cuerpo, e.cabeceras);
      if (e && typeof e.code === 'string' && e.severity) {
        let rol = 'anon';
        try { rol = claimsDe(req)?.role ?? 'anon'; } catch { /* sin token válido */ }
        return responder(res, estadoDeErrorPg(e.code, rol), {
          code: e.code, details: e.detail ?? null, hint: e.hint ?? null, message: e.message,
        });
      }
      console.error('[servidor] error inesperado', e);
      return responder(res, 500, { code: 'PGRST000', details: null, hint: null, message: String(e?.message ?? e) });
    }
  });

  await new Promise((resolver) => servidor.listen(puerto, host, resolver));
  base = `http://${host}:${servidor.address().port}`;

  return {
    url: base,
    claveAnon,
    secreto,
    registro,
    configJS: () => configJS({ url: base, claveAnon }),
    recargarEsquema: async () => { esquema = await leerEsquema(pool); },
    cerrar: async () => {
      servidor.closeAllConnections?.();
      await new Promise((resolver) => servidor.close(resolver));
      await pool.end();
    },
  };
}

/** js/config.js apuntando al servidor local (lo que las pruebas inyectan en el navegador). */
export function configJS({ url, claveAnon }) {
  return `// Generado por tests/e2e/servidor.mjs: Supabase local de pruebas.
export const SUPABASE_URL = ${JSON.stringify(url)};
export const SUPABASE_ANON_KEY = ${JSON.stringify(claveAnon)};
export const ZONA_HORARIA = 'America/Lima';
`;
}

/* ====================================================================================
 * Uso manual desde la terminal
 * ==================================================================================== */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const valor = (nombre, defecto) => {
    const i = args.indexOf(nombre);
    return i >= 0 ? args[i + 1] : defecto;
  };
  const baseDatos = valor('--base', 'e2e_manual');
  const { recrearBase, prepararAuthFalso, crearUsuarios } = await import('./base-datos.mjs');
  const { USUARIOS } = await import('./usuarios.mjs');
  if (args.includes('--preparar')) {
    recrearBase(baseDatos);
    prepararAuthFalso(baseDatos);
    await crearUsuarios(baseDatos, USUARIOS);
  }
  const srv = await iniciarServidor({ baseDatos, puerto: Number(valor('--puerto', 8787)), log: true });
  console.log(`Servidor de pruebas en ${srv.url}  (base "${baseDatos}")`);
  for (const u of USUARIOS) console.log(`  ${u.nombre.padEnd(6)} ${u.email}  /  ${u.clave}`);
  const salir = async () => { await srv.cerrar(); process.exit(0); };
  process.on('SIGINT', salir);
  process.on('SIGTERM', salir);
}

