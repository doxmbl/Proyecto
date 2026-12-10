// Cliente de Supabase reducido: solo Auth, base de datos (PostgREST) y Edge Functions, sin Realtime ni Storage.
// Imita createClient() de @supabase/supabase-js 2.x: mismas URLs, mismas cabeceras (apikey + Bearer) y la misma
// clave de sesión en localStorage (sb-<proyecto>-auth-token), así que una sesión abierta sigue sirviendo.
// Se empaqueta en js/vendor/supabase.js con `npm run vendor` (scripts/vendor-supabase.mjs).
import { AuthClient } from '@supabase/auth-js';
import { PostgrestClient } from '@supabase/postgrest-js';
import { FunctionsClient } from '@supabase/functions-js';

const INFO = { 'X-Client-Info': `supabase-js-web/${__VERSION__}` };

export function createClient(supabaseUrl, supabaseKey, { auth: opcionesAuth = {} } = {}) {
  if (!supabaseKey) throw new Error('supabaseKey is required.');
  const base = new URL(supabaseUrl.endsWith('/') ? supabaseUrl : `${supabaseUrl}/`);
  const auth = new AuthClient({
    url: new URL('auth/v1', base).href,
    headers: { Authorization: `Bearer ${supabaseKey}`, apikey: supabaseKey, ...INFO },
    storageKey: `sb-${base.hostname.split('.')[0]}-auth-token`,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: 'implicit',
    ...opcionesAuth,
  });

  // Como fetchWithAuth de supabase-js: el token de la sesión (o la anon key) va en Authorization.
  const fetchConSesion = async (input, init) => {
    const { data } = await auth.getSession();
    const headers = new Headers(init?.headers);
    if (!headers.has('apikey')) headers.set('apikey', supabaseKey);
    if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${data.session?.access_token ?? supabaseKey}`);
    return fetch(input, { ...init, headers });
  };

  const rest = new PostgrestClient(new URL('rest/v1', base).href, { headers: INFO, schema: 'public', fetch: fetchConSesion });
  const functions = new FunctionsClient(new URL('functions/v1', base).href, { headers: INFO, customFetch: fetchConSesion });

  return {
    auth,
    functions,
    from: (relacion) => rest.from(relacion),
    rpc: (funcion, args = {}, opciones = {}) => rest.rpc(funcion, args, opciones),
  };
}
