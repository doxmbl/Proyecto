-- Simula lo mínimo de Supabase (roles y auth) para probar las migraciones en un Postgres local.
-- Crear antes los roles: create role anon nologin; create role authenticated nologin;
-- (si ya existen, no hace falta: este archivo no los crea).
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
-- Como en Supabase: lee el GUC antiguo (request.jwt.claim.sub) o las claims JSON que pone PostgREST (request.jwt.claims).
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
