// npm run test:db
// Crea una base local nueva (stub de Supabase + migraciones + semilla), ejecuta pruebas.sql y compara la
// salida con pruebas.esperado.txt. Los ERROR esperados (RLS, validaciones) forman parte de esa salida.
//   node supabase/tests/correr.mjs               → compara (sale con código 1 si hay diferencias)
//   node supabase/tests/correr.mjs --actualizar  → reescribe pruebas.esperado.txt (revisa el diff antes de subirlo)
import { closeSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONEXION, recrearBase } from '../../tests/e2e/base-datos.mjs';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.PRUEBAS_DB ?? 'pruebas_sql';
const esperadoRuta = path.join(aqui, 'pruebas.esperado.txt');

const archivos = recrearBase(BASE);
console.log(`Base "${BASE}" creada con: ${archivos.map((a) => path.basename(a)).join(', ')}`);

// psql con stdout y stderr en el mismo archivo para conservar el orden de los ERROR.
const tmp = mkdtempSync(path.join(os.tmpdir(), 'pruebas-sql-'));
const salidaRuta = path.join(tmp, 'salida.txt');
const fd = openSync(salidaRuta, 'w');
const r = spawnSync('psql', ['-X', '-h', CONEXION.host, '-p', String(CONEXION.port), '-U', CONEXION.user, '-d', BASE,
  '-f', path.join(aqui, 'pruebas.sql')], { stdio: ['ignore', fd, fd], env: { ...process.env, PGOPTIONS: '-c client_min_messages=warning' } });
closeSync(fd);
const cruda = readFileSync(salidaRuta, 'utf8');
rmSync(tmp, { recursive: true, force: true });
if (r.status !== 0) {
  console.error(cruda);
  console.error(`psql terminó con código ${r.status}`);
  process.exit(1);
}

// Quita el prefijo "psql:archivo:línea:" para que editar pruebas.sql no cambie todas las líneas.
const salida = cruda.replace(/^psql:[^\n]*?:\d+: /gm, '');
const errores = salida.split('\n').filter((l) => l.startsWith('ERROR:'));

if (process.argv.includes('--actualizar') || !existsSync(esperadoRuta)) {
  writeFileSync(esperadoRuta, salida);
  console.log(`pruebas.esperado.txt actualizado (${errores.length} ERROR esperados). Revisa el diff antes de subirlo.`);
  process.exit(0);
}

const esperado = readFileSync(esperadoRuta, 'utf8');
if (salida === esperado) {
  console.log(`✔ pruebas.sql: la salida coincide con pruebas.esperado.txt (${errores.length} ERROR esperados).`);
  process.exit(0);
}

console.error('✖ pruebas.sql: la salida NO coincide con pruebas.esperado.txt');
const a = esperado.split('\n'), b = salida.split('\n');
for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
  if (a[i] !== b[i]) {
    console.error(`  primera diferencia en la línea ${i + 1}:`);
    for (let j = Math.max(0, i - 3); j < Math.min(Math.max(a.length, b.length), i + 6); j += 1) {
      if (a[j] === b[j]) console.error(`    ${a[j] ?? ''}`);
      else {
        if (a[j] !== undefined) console.error(`  - ${a[j]}`);
        if (b[j] !== undefined) console.error(`  + ${b[j]}`);
      }
    }
    break;
  }
}
console.error('Si el cambio es correcto, ejecuta: node supabase/tests/correr.mjs --actualizar');
process.exit(1);
