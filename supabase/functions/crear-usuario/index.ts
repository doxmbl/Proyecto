// Edge Function: crea un usuario (correo + contraseña) desde Ajustes. Solo para administradores activos.
// La clave service_role la pone Supabase en el entorno de la función: nunca llega al navegador.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { validarNuevoUsuario, MENSAJES } from './validar.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const responder = (estado: number, cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder(405, { error: 'Método no permitido.' });

  // 1. ¿Quién llama? Debe ser un admin activo.
  const token = /^bearer\s+(.+)$/i.exec(req.headers.get('Authorization') ?? '')?.[1];
  if (!token) return responder(401, { error: MENSAJES.sinSesion });
  const { data: quien, error: errQuien } = await admin.auth.getUser(token);
  if (errQuien || !quien?.user) return responder(401, { error: MENSAJES.sinSesion });
  const { data: perfil, error: errPerfil } = await admin
    .from('perfiles').select('rol, activo').eq('id', quien.user.id).maybeSingle();
  if (errPerfil) return responder(500, { error: MENSAJES.falla });
  if (!perfil || perfil.rol !== 'admin' || !perfil.activo) return responder(403, { error: MENSAJES.soloAdmin });

  // 2. Datos del nuevo usuario.
  let cuerpo: unknown;
  try { cuerpo = await req.json(); } catch { return responder(400, { error: 'Faltan los datos del usuario.' }); }
  const { datos, error } = validarNuevoUsuario(cuerpo);
  if (error || !datos) return responder(400, { error: error ?? 'Faltan los datos del usuario.' });

  // 3. Crear la cuenta ya confirmada. El trigger de 0001 crea su perfil como vendedor.
  const { data: creado, error: errCrear } = await admin.auth.admin.createUser({
    email: datos.email,
    password: datos.password,
    email_confirm: true,
    user_metadata: { nombre: datos.nombre },
  });
  if (errCrear || !creado?.user) {
    const codigo = (errCrear as { code?: string } | null)?.code ?? '';
    if (codigo === 'email_exists' || codigo === 'user_already_exists' || /already/i.test(errCrear?.message ?? '')) {
      return responder(409, { error: MENSAJES.correoExiste });
    }
    if (codigo === 'weak_password') return responder(400, { error: MENSAJES.claveDebil });
    console.error('createUser', errCrear);
    return responder(500, { error: MENSAJES.falla });
  }

  // 4. Nombre y rol definitivos. Si falla, se borra la cuenta para no dejarla a medias.
  const { data: nuevo, error: errAct } = await admin
    .from('perfiles').update({ nombre: datos.nombre, rol: datos.rol })
    .eq('id', creado.user.id).select('id, nombre, email, rol, activo').single();
  if (errAct) {
    console.error('perfil', errAct);
    await admin.auth.admin.deleteUser(creado.user.id);
    return responder(500, { error: MENSAJES.falla });
  }
  return responder(201, { usuario: nuevo });
});
