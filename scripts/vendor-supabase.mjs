// Empaqueta el cliente reducido de Supabase en un solo archivo: js/vendor/supabase.js.
// Uso: npm run vendor   (después de cambiar la versión de @supabase/* en package.json)
import { build } from 'esbuild';
import { createRequire } from 'node:module';

const version = createRequire(import.meta.url)('@supabase/auth-js/package.json').version;
await build({
  entryPoints: ['scripts/supabase-ligero.mjs'],
  outfile: 'js/vendor/supabase.js',
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2020',
  minify: true,
  legalComments: 'none',
  define: { __VERSION__: JSON.stringify(version) },
  banner: {
    js: `// Generado por scripts/vendor-supabase.mjs con npm run vendor: NO editar a mano.\n` +
      `// @supabase/auth-js, postgrest-js y functions-js ${version} (licencia MIT, https://github.com/supabase/supabase-js).`,
  },
  logLevel: 'warning',
});
console.log(`js/vendor/supabase.js listo (Supabase ${version})`);
