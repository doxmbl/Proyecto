// Configuración pública del proyecto de Supabase.
// Supabase → Project Settings → API: copia la "Project URL" y la clave "anon public".
// La anon key es pública (la seguridad la dan las políticas RLS).
// NUNCA pongas aquí la clave service_role.
export const SUPABASE_URL = 'https://dmvclyinmzwqgtboicds.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImRtdmNseWlubXp3cWd0Ym9pY2RzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MDkwNTUsImV4cCI6MjExMjQ4NTA1NX0.dV7p22lt8P74ExSGPp6u1C3BsFMtk5s51sQ2RB4_KYs';

// Zona horaria del negocio (define qué es "hoy").
export const ZONA_HORARIA = 'America/Lima';
