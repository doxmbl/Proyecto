-- 0002 · Máquinas láser y sesiones (lecturas del contador)

create table public.maquinas (
  id                  bigint generated always as identity primary key,
  nombre              text not null unique check (length(trim(nombre)) between 1 and 40),
  tarifa_minuto       numeric(10,2) not null default 1.00 check (tarifa_minuto >= 0),
  meta_perdida_min    integer not null default 20 check (meta_perdida_min >= 0),
  ultima_lectura_min  integer check (ultima_lectura_min >= 0),
  activa              boolean not null default true,
  orden               integer not null default 0,
  creado_en           timestamptz not null default now()
);

alter table public.maquinas enable row level security;

create policy "maquinas: leer" on public.maquinas for select to authenticated
  using (public.es_usuario_activo());
create policy "maquinas: crear (admin)" on public.maquinas for insert to authenticated
  with check (public.es_admin());
create policy "maquinas: editar (admin)" on public.maquinas for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
create policy "maquinas: borrar (admin)" on public.maquinas for delete to authenticated
  using (public.es_admin());

-- Lecturas guardadas en minutos totales (horas * 60 + minutos).
create table public.sesiones_laser (
  id                   bigint generated always as identity primary key,
  maquina_id           bigint not null references public.maquinas (id) on delete restrict,
  fecha                date not null default public.hoy_lima(),
  lectura_inicial_min  integer not null check (lectura_inicial_min >= 0),
  lectura_final_min    integer not null,
  minutos              integer generated always as (lectura_final_min - lectura_inicial_min) stored,
  tarifa_minuto        numeric(10,2) not null check (tarifa_minuto >= 0),
  monto                numeric(10,2) generated always as
                         (round((lectura_final_min - lectura_inicial_min) * tarifa_minuto, 2)) stored,
  monto_pagado         numeric(10,2) not null check (monto_pagado >= 0),
  metodo_pago          public.metodo_pago not null default 'efectivo',
  cliente              text check (length(cliente) <= 80),
  notas                text check (length(notas) <= 300),
  vendedor_id          uuid not null default auth.uid() references public.perfiles (id),
  anulada              boolean not null default false,
  creado_en            timestamptz not null default now(),
  constraint lectura_final_mayor check (lectura_final_min >= lectura_inicial_min)
);

create index sesiones_laser_fecha_idx on public.sesiones_laser (fecha, maquina_id);
create index sesiones_laser_vendedor_idx on public.sesiones_laser (vendedor_id, fecha);

alter table public.sesiones_laser enable row level security;

create policy "sesiones: leer propias o admin" on public.sesiones_laser for select to authenticated
  using (public.es_usuario_activo() and (vendedor_id = auth.uid() or public.es_admin()));
create policy "sesiones: registrar a su nombre" on public.sesiones_laser for insert to authenticated
  with check (public.es_usuario_activo() and (vendedor_id = auth.uid() or public.es_admin()));
create policy "sesiones: corregir o anular (admin)" on public.sesiones_laser for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
-- Sin política de borrado: las sesiones se anulan, no se borran.

-- Antes de guardar: tarifa de la máquina, monto pagado por defecto y fecha de hoy para vendedores.
create or replace function public.preparar_sesion_laser()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_maquina public.maquinas%rowtype;
begin
  select * into v_maquina from public.maquinas where id = new.maquina_id;
  if not found then
    raise exception 'La máquina no existe.';
  end if;

  if tg_op = 'INSERT' then
    if not v_maquina.activa then
      raise exception 'La máquina "%" está desactivada.', v_maquina.nombre;
    end if;
    if new.tarifa_minuto is null then
      new.tarifa_minuto := v_maquina.tarifa_minuto;
    end if;
    if not public.es_admin() then
      new.fecha := public.hoy_lima();
      new.anulada := false;
    end if;
  end if;

  if new.monto_pagado is null then
    new.monto_pagado := round((new.lectura_final_min - new.lectura_inicial_min) * new.tarifa_minuto, 2);
  end if;
  return new;
end;
$$;

create trigger preparar_sesion_laser
  before insert or update on public.sesiones_laser
  for each row execute function public.preparar_sesion_laser();

-- Después de guardar: la máquina recuerda su última lectura para autocompletar la siguiente sesión.
create or replace function public.actualizar_ultima_lectura()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not new.anulada then
    update public.maquinas
       set ultima_lectura_min = greatest(coalesce(ultima_lectura_min, 0), new.lectura_final_min)
     where id = new.maquina_id;
  end if;
  return null;
end;
$$;

create trigger actualizar_ultima_lectura
  after insert on public.sesiones_laser
  for each row execute function public.actualizar_ultima_lectura();

-- Línea de tiempo de una máquina en un día: todas las sesiones (para ver los huecos),
-- pero el monto, el cliente y el pago solo se muestran si la sesión es propia o si eres admin.
create or replace function public.linea_tiempo_maquina(p_maquina bigint, p_fecha date)
returns table (
  id                   bigint,
  lectura_inicial_min  integer,
  lectura_final_min    integer,
  minutos              integer,
  vendedor             text,
  es_mia               boolean,
  monto                numeric,
  monto_pagado         numeric,
  metodo_pago          public.metodo_pago,
  cliente              text,
  anulada              boolean,
  creado_en            timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.lectura_inicial_min, s.lectura_final_min, s.minutos,
         p.nombre,
         s.vendedor_id = auth.uid(),
         case when s.vendedor_id = auth.uid() or public.es_admin() then s.monto end,
         case when s.vendedor_id = auth.uid() or public.es_admin() then s.monto_pagado end,
         case when s.vendedor_id = auth.uid() or public.es_admin() then s.metodo_pago end,
         case when s.vendedor_id = auth.uid() or public.es_admin() then s.cliente end,
         s.anulada, s.creado_en
    from public.sesiones_laser s
    join public.perfiles p on p.id = s.vendedor_id
   where public.es_usuario_activo()
     and s.maquina_id = p_maquina
     and s.fecha = p_fecha
   order by s.lectura_inicial_min, s.creado_en
$$;

-- Resumen por máquina y día: minutos del contador, cobrados y perdidos (huecos).
-- El monto solo lo ve el admin.
create or replace function public.resumen_laser(p_desde date, p_hasta date)
returns table (
  maquina_id        bigint,
  maquina           text,
  fecha             date,
  sesiones          integer,
  primera_lectura   integer,
  ultima_lectura    integer,
  minutos_contador  integer,
  minutos_cobrados  integer,
  minutos_perdidos  integer,
  meta_perdida_min  integer,
  monto             numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select m.id, m.nombre, s.fecha,
         count(*)::int,
         min(s.lectura_inicial_min),
         max(s.lectura_final_min),
         (max(s.lectura_final_min) - min(s.lectura_inicial_min))::int,
         sum(s.minutos)::int,
         greatest(0, (max(s.lectura_final_min) - min(s.lectura_inicial_min)) - sum(s.minutos))::int,
         m.meta_perdida_min,
         case when public.es_admin() then sum(s.monto) end
    from public.sesiones_laser s
    join public.maquinas m on m.id = s.maquina_id
   where public.es_usuario_activo()
     and not s.anulada
     and s.fecha between p_desde and p_hasta
   group by m.id, m.nombre, m.meta_perdida_min, s.fecha
   order by s.fecha, m.nombre
$$;

revoke all on function public.linea_tiempo_maquina(bigint, date) from public, anon;
revoke all on function public.resumen_laser(date, date) from public, anon;
grant execute on function public.linea_tiempo_maquina(bigint, date) to authenticated;
grant execute on function public.resumen_laser(date, date) to authenticated;
