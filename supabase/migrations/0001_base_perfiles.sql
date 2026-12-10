-- 0001 · Base: tipos, perfiles de usuario, roles y utilidades
-- Ejecutar en Supabase → SQL Editor, en orden (0001, 0002, ...).

-- Tipos -------------------------------------------------------------------
create type public.rol_usuario as enum ('admin', 'vendedor');
create type public.metodo_pago as enum ('efectivo', 'yape', 'plin', 'transferencia', 'tarjeta');

-- Fecha de negocio en hora de Perú ------------------------------------------
create or replace function public.hoy_lima()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'America/Lima')::date $$;

-- Perfiles ----------------------------------------------------------------
create table public.perfiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  nombre     text not null check (length(trim(nombre)) between 1 and 80),
  email      text,
  rol        public.rol_usuario not null default 'vendedor',
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);

alter table public.perfiles enable row level security;

-- ¿El usuario actual es admin activo? (security definer para evitar recursión de RLS)
create or replace function public.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and rol = 'admin' and activo
  )
$$;

-- ¿El usuario actual tiene un perfil activo?
create or replace function public.es_usuario_activo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and activo)
$$;

-- Al crear un usuario en Authentication se crea su perfil.
-- El primer usuario del sistema queda como admin.
create or replace function public.crear_perfil_nuevo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, email, nombre, rol)
  values (
    new.id,
    new.email,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), split_part(new.email, '@', 1), 'Usuario'),
    case when exists (select 1 from public.perfiles where rol = 'admin')
         then 'vendedor'::public.rol_usuario
         else 'admin'::public.rol_usuario end
  );
  return new;
end;
$$;

create trigger al_crear_usuario
  after insert on auth.users
  for each row execute function public.crear_perfil_nuevo_usuario();

-- Políticas: perfiles
create policy "perfiles: leer (usuarios activos)"
  on public.perfiles for select to authenticated
  using (public.es_usuario_activo());

create policy "perfiles: editar (admin)"
  on public.perfiles for update to authenticated
  using (public.es_admin())
  with check (public.es_admin());

-- Nadie inserta ni borra perfiles desde el cliente: los crea el trigger y se borran con el usuario.

revoke all on function public.es_admin() from public, anon;
revoke all on function public.es_usuario_activo() from public, anon;
grant execute on function public.es_admin() to authenticated;
grant execute on function public.es_usuario_activo() to authenticated;

-- Siempre debe quedar al menos un admin activo.
create or replace function public.proteger_ultimo_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.rol = 'admin' and old.activo
     and (new.rol <> 'admin' or not new.activo)
     and not exists (
       select 1 from public.perfiles
       where rol = 'admin' and activo and id <> old.id
     ) then
    raise exception 'Debe quedar al menos un administrador activo.';
  end if;
  return new;
end;
$$;

create trigger proteger_ultimo_admin
  before update on public.perfiles
  for each row execute function public.proteger_ultimo_admin();
