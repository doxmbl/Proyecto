// Crea desde cero una base de datos local de pruebas con el mismo esquema que Supabase:
// stub de Supabase (auth.users, auth.uid(), permisos) → migraciones en orden → semilla.
// Conexión por defecto: clúster local en /tmp/pgtest:54329 (se puede cambiar con PGHOST, PGPORT, PGUSER).
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export const CONEXION = {
  host: process.env.PGHOST ?? '/tmp/pgtest',
  port: Number(process.env.PGPORT ?? 54329),
  user: process.env.PGUSER ?? 'postgres',
};

const PSQL = ['psql', '/usr/lib/postgresql/16/bin/psql'].find((p) => p === 'psql'
  ? spawnSync('psql', ['--version']).status === 0
  : existsSync(p));

/** Ejecuta psql y devuelve { status, salida }. Lanza error si ON_ERROR_STOP corta la ejecución. */
export function psql(baseDatos, args, { detenerEnError = true } = {}) {
  if (!PSQL) throw new Error('No se encontró psql (instala postgresql-client).');
  const r = spawnSync(PSQL, [
    '-X', '-h', CONEXION.host, '-p', String(CONEXION.port), '-U', CONEXION.user, '-d', baseDatos,
    '-v', `ON_ERROR_STOP=${detenerEnError ? 1 : 0}`, ...args,
  ], { encoding: 'utf8', env: { ...process.env, PGOPTIONS: '-c client_min_messages=warning' } });
  const salida = (r.stdout ?? '') + (r.stderr ?? '');
  if (detenerEnError && r.status !== 0) {
    throw new Error(`psql falló (${args.join(' ')}):\n${salida}`);
  }
  return { status: r.status, salida, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

const archivosSQL = (carpeta) => readdirSync(path.join(RAIZ, carpeta))
  .filter((f) => f.endsWith('.sql')).sort().map((f) => path.join(carpeta, f));

/** Borra y crea la base `nombre` y aplica stub + migraciones (+ semilla si se pide). */
export function recrearBase(nombre, { semilla = true } = {}) {
  if (!/^[a-z_][a-z0-9_]*$/.test(nombre) || ['postgres', 't', 'template0', 'template1'].includes(nombre)) {
    throw new Error(`Nombre de base no permitido: ${nombre}`);
  }
  psql('postgres', ['-q', '-c', `drop database if exists ${nombre} with (force)`, '-c', `create database ${nombre}`]);
  const archivos = [
    'supabase/tests/stub_supabase.sql',
    ...archivosSQL('supabase/migrations'),
    ...(semilla ? archivosSQL('supabase/seed') : []),
  ];
  for (const archivo of archivos) psql(nombre, ['-q', '-f', path.join(RAIZ, archivo)]);
  return archivos;
}

/**
 * Columnas extra que necesita el Auth falso (solo en la base de pruebas, NO en las migraciones):
 * contraseña con hash y fecha de creación, como en el auth.users real de Supabase.
 */
export function prepararAuthFalso(nombre) {
  psql(nombre, ['-q', '-c', `
    alter table auth.users
      add column if not exists encrypted_password text,
      add column if not exists created_at timestamptz not null default now(),
      add column if not exists updated_at timestamptz not null default now();`]);
}

export function hashClave(clave) {
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(clave, sal, 32);
  return `scrypt$${sal.toString('hex')}$${hash.toString('hex')}`;
}

export function claveCorrecta(clave, guardada) {
  const [tipo, salHex, hashHex] = String(guardada ?? '').split('$');
  if (tipo !== 'scrypt' || !salHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = crypto.scryptSync(String(clave ?? ''), Buffer.from(salHex, 'hex'), esperado.length);
  return crypto.timingSafeEqual(esperado, calculado);
}

/** Crea usuarios en auth.users (el trigger crea su perfil; el primero queda como admin). */
export async function crearUsuarios(nombre, usuarios) {
  const cliente = new pg.Client({ ...CONEXION, database: nombre });
  await cliente.connect();
  try {
    const creados = [];
    for (const u of usuarios) {
      const { rows } = await cliente.query(
        `insert into auth.users (email, raw_user_meta_data, encrypted_password)
         values ($1, jsonb_build_object('nombre', $2::text), $3) returning id`,
        [u.email, u.nombre, hashClave(u.clave)],
      );
      creados.push({ ...u, id: rows[0].id });
    }
    return creados;
  } finally {
    await cliente.end();
  }
}

/** Consulta directa como superusuario (para verificar el estado de la base en las pruebas). */
export async function consultar(nombre, sql, params = []) {
  const cliente = new pg.Client({ ...CONEXION, database: nombre });
  await cliente.connect();
  try {
    return (await cliente.query(sql, params)).rows;
  } finally {
    await cliente.end();
  }
}
