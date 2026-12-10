// Único lugar donde se crea el cliente de Supabase.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

export const configurado =
  !SUPABASE_URL.includes('TU-PROYECTO') && !SUPABASE_ANON_KEY.includes('TU-ANON');

export const supabase = createClient(
  configurado ? SUPABASE_URL : 'https://sin-configurar.supabase.co',
  configurado ? SUPABASE_ANON_KEY : 'sin-configurar',
  { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
);
