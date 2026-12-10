-- 0003 · Productos (planchas), compras, ventas, ajustes de stock y gastos

create type public.presentacion as enum ('entera', 'media', 'unidad');
create type public.motivo_ajuste as enum ('uso', 'merma', 'conteo');

-- Productos ----------------------------------------------------------------
create table public.productos (
  id             bigint generated always as identity primary key,
  material       text not null check (length(trim(material)) between 1 and 40),
  espesor        text not null default '' check (length(espesor) <= 20),
  espesor_orden  numeric(8,2),
  medida         text not null default '' check (length(medida) <= 20),
  precio_venta   numeric(10,2) check (precio_venta >= 0),   -- plancha entera
  precio_media   numeric(10,2) check (precio_media >= 0),   -- media plancha (vacío = mitad redondeada)
  stock_minimo   numeric(10,1) not null default 0 check (stock_minimo >= 0),
  activo         boolean not null default true,
  creado_en      timestamptz not null default now(),
  constraint producto_unico unique (material, espesor, medida)
);

alter table public.productos enable row level security;

create policy "productos: leer" on public.productos for select to authenticated
  using (public.es_usuario_activo());
create policy "productos: crear (admin)" on public.productos for insert to authenticated
  with check (public.es_admin());
create policy "productos: editar (admin)" on public.productos for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
create policy "productos: borrar (admin)" on public.productos for delete to authenticated
  using (public.es_admin());

-- Precio sugerido de media plancha: la mitad, redondeada hacia abajo a 0.50.
create or replace function public.precio_media_sugerido(p public.productos)
returns numeric
language sql
immutable
set search_path = ''
as $$ select coalesce(p.precio_media, round(floor(p.precio_venta) / 2, 2)) $$;

-- Compras (solo admin) ------------------------------------------------------
create table public.compras (
  id              bigint generated always as identity primary key,
  producto_id     bigint not null references public.productos (id) on delete restrict,
  fecha           date not null default public.hoy_lima(),
  cantidad        numeric(10,1) not null check (cantidad > 0),          -- planchas enteras
  costo_unitario  numeric(10,2) not null check (costo_unitario >= 0),   -- precio de compra por plancha
  total           numeric(10,2) generated always as (round(cantidad * costo_unitario, 2)) stored,
  proveedor       text check (length(proveedor) <= 80),
  metodo_pago     public.metodo_pago not null default 'efectivo',
  notas           text check (length(notas) <= 300),
  creado_por      uuid not null default auth.uid() references public.perfiles (id),
  creado_en       timestamptz not null default now()
);

create index compras_producto_idx on public.compras (producto_id, fecha);
alter table public.compras enable row level security;

create policy "compras: todo (admin)" on public.compras for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- Ajustes de stock: uso en trabajos, merma o conteo físico (solo admin) -------
create table public.ajustes_stock (
  id           bigint generated always as identity primary key,
  producto_id  bigint not null references public.productos (id) on delete restrict,
  fecha        date not null default public.hoy_lima(),
  cantidad     numeric(10,1) not null check (cantidad <> 0),   -- + entra, − sale (en planchas)
  motivo       public.motivo_ajuste not null,
  notas        text check (length(notas) <= 300),
  creado_por   uuid not null default auth.uid() references public.perfiles (id),
  creado_en    timestamptz not null default now()
);

create index ajustes_producto_idx on public.ajustes_stock (producto_id);
alter table public.ajustes_stock enable row level security;

create policy "ajustes: todo (admin)" on public.ajustes_stock for all to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- Ventas (cabecera) ----------------------------------------------------------
create table public.ventas (
  id            bigint generated always as identity primary key,
  fecha         date not null default public.hoy_lima(),
  vendedor_id   uuid not null default auth.uid() references public.perfiles (id),
  cliente       text check (length(cliente) <= 80),
  total         numeric(10,2) not null default 0,     -- lo mantiene el trigger de venta_items
  monto_pagado  numeric(10,2) check (monto_pagado >= 0),  -- vacío = pagó el total
  metodo_pago   public.metodo_pago not null default 'efectivo',
  notas         text check (length(notas) <= 300),
  anulada       boolean not null default false,
  creado_en     timestamptz not null default now()
);

create index ventas_fecha_idx on public.ventas (fecha);
create index ventas_vendedor_idx on public.ventas (vendedor_id, fecha);
alter table public.ventas enable row level security;

create policy "ventas: leer propias o admin" on public.ventas for select to authenticated
  using (public.es_usuario_activo() and (vendedor_id = auth.uid() or public.es_admin()));
create policy "ventas: registrar a su nombre" on public.ventas for insert to authenticated
  with check (public.es_usuario_activo() and (vendedor_id = auth.uid() or public.es_admin()));
create policy "ventas: corregir o anular (admin)" on public.ventas for update to authenticated
  using (public.es_admin()) with check (public.es_admin());

-- Los vendedores solo registran ventas de hoy; el total siempre sale de las líneas.
create or replace function public.preparar_venta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.total := 0;
    if not public.es_admin() then
      new.fecha := public.hoy_lima();
      new.anulada := false;
    end if;
  end if;
  return new;
end;
$$;

create trigger preparar_venta
  before insert on public.ventas
  for each row execute function public.preparar_venta();

-- Líneas de venta --------------------------------------------------------------
create table public.venta_items (
  id               bigint generated always as identity primary key,
  venta_id         bigint not null references public.ventas (id) on delete cascade,
  producto_id      bigint references public.productos (id) on delete restrict,  -- vacío = otro concepto
  concepto         text not null check (length(trim(concepto)) between 1 and 120),
  presentacion     public.presentacion not null default 'entera',
  cantidad         numeric(10,1) not null check (cantidad > 0),
  precio_unitario  numeric(10,2) not null check (precio_unitario >= 0),
  subtotal         numeric(10,2) generated always as (round(cantidad * precio_unitario, 2)) stored,
  planchas         numeric(10,1) generated always as (
                     case presentacion when 'entera' then cantidad
                                       when 'media'  then cantidad * 0.5
                                       else 0 end) stored,
  constraint concepto_sin_producto_es_unidad check (producto_id is not null or presentacion = 'unidad')
);

create index venta_items_venta_idx on public.venta_items (venta_id);
create index venta_items_producto_idx on public.venta_items (producto_id);
alter table public.venta_items enable row level security;

create policy "items: leer si ves la venta" on public.venta_items for select to authenticated
  using (exists (
    select 1 from public.ventas v
    where v.id = venta_id
      and public.es_usuario_activo()
      and (v.vendedor_id = auth.uid() or public.es_admin())
  ));
create policy "items: agregar a tu venta de hoy" on public.venta_items for insert to authenticated
  with check (exists (
    select 1 from public.ventas v
    where v.id = venta_id
      and public.es_usuario_activo()
      and not v.anulada
      and ((v.vendedor_id = auth.uid() and v.fecha = public.hoy_lima()) or public.es_admin())
  ));
create policy "items: corregir (admin)" on public.venta_items for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
create policy "items: quitar (admin)" on public.venta_items for delete to authenticated
  using (public.es_admin());

create or replace function public.recalcular_total_venta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint := coalesce(new.venta_id, old.venta_id);
begin
  update public.ventas
     set total = coalesce((select sum(subtotal) from public.venta_items where venta_id = v_id), 0)
   where id = v_id;
  if tg_op = 'UPDATE' and old.venta_id <> new.venta_id then
    update public.ventas
       set total = coalesce((select sum(subtotal) from public.venta_items where venta_id = old.venta_id), 0)
     where id = old.venta_id;
  end if;
  return null;
end;
$$;

create trigger recalcular_total_venta
  after insert or update or delete on public.venta_items
  for each row execute function public.recalcular_total_venta();

-- Registrar una venta completa de una vez (se ejecuta con los permisos del usuario).
-- p_items: [{ "producto_id": 3, "presentacion": "entera"|"media", "cantidad": 2, "precio_unitario": 8.5 },
--           { "concepto": "Corte especial", "cantidad": 1, "precio_unitario": 20 }]
create or replace function public.registrar_venta(
  p_items         jsonb,
  p_metodo_pago   public.metodo_pago default 'efectivo',
  p_monto_pagado  numeric default null,
  p_cliente       text default null,
  p_notas         text default null
)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_venta    bigint;
  v_item     jsonb;
  v_prod     public.productos%rowtype;
  v_pres     public.presentacion;
  v_cant     numeric;
  v_precio   numeric;
  v_concepto text;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'La venta no tiene productos.';
  end if;

  insert into public.ventas (cliente, metodo_pago, monto_pagado, notas)
  values (nullif(trim(p_cliente), ''), p_metodo_pago, p_monto_pagado, nullif(trim(p_notas), ''))
  returning id into v_venta;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_cant := (v_item ->> 'cantidad')::numeric;
    if v_cant is null or v_cant <= 0 then
      raise exception 'Cada línea necesita una cantidad mayor que 0.';
    end if;

    if v_item ? 'producto_id' and v_item ->> 'producto_id' is not null then
      select * into v_prod from public.productos where id = (v_item ->> 'producto_id')::bigint;
      if not found then
        raise exception 'Uno de los productos ya no existe.';
      end if;
      v_pres := coalesce(v_item ->> 'presentacion', 'entera')::public.presentacion;
      if v_pres = 'unidad' then
        v_pres := 'entera';
      end if;
      v_precio := coalesce(
        (v_item ->> 'precio_unitario')::numeric,
        case when v_pres = 'media' then public.precio_media_sugerido(v_prod) else v_prod.precio_venta end
      );
      v_concepto := concat_ws(' ', v_prod.material, nullif(v_prod.espesor, ''))
                    || case when v_prod.medida <> '' then ' · ' || v_prod.medida else '' end;
      if v_precio is null then
        raise exception 'El producto "%" no tiene precio. Escribe el precio en la línea.', v_concepto;
      end if;
      insert into public.venta_items (venta_id, producto_id, concepto, presentacion, cantidad, precio_unitario)
      values (v_venta, v_prod.id, v_concepto, v_pres, v_cant, v_precio);
    else
      v_concepto := nullif(trim(v_item ->> 'concepto'), '');
      v_precio := (v_item ->> 'precio_unitario')::numeric;
      if v_concepto is null or v_precio is null then
        raise exception 'Las líneas de "otro concepto" necesitan descripción y precio.';
      end if;
      insert into public.venta_items (venta_id, producto_id, concepto, presentacion, cantidad, precio_unitario)
      values (v_venta, null, v_concepto, 'unidad', v_cant, v_precio);
    end if;
  end loop;

  return v_venta;
end;
$$;

-- Gastos del día (bolsas, pasajes, etc.) --------------------------------------
create table public.gastos (
  id           bigint generated always as identity primary key,
  fecha        date not null default public.hoy_lima(),
  concepto     text not null check (length(trim(concepto)) between 1 and 120),
  monto        numeric(10,2) not null check (monto > 0),
  metodo_pago  public.metodo_pago not null default 'efectivo',
  creado_por   uuid not null default auth.uid() references public.perfiles (id),
  creado_en    timestamptz not null default now()
);

create index gastos_fecha_idx on public.gastos (fecha);
alter table public.gastos enable row level security;

create policy "gastos: leer propios o admin" on public.gastos for select to authenticated
  using (public.es_usuario_activo() and (creado_por = auth.uid() or public.es_admin()));
create policy "gastos: registrar a su nombre" on public.gastos for insert to authenticated
  with check (public.es_usuario_activo() and (creado_por = auth.uid() or public.es_admin()));
create policy "gastos: corregir (admin)" on public.gastos for update to authenticated
  using (public.es_admin()) with check (public.es_admin());
create policy "gastos: borrar (admin)" on public.gastos for delete to authenticated
  using (public.es_admin());

create or replace function public.preparar_gasto()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.es_admin() then
    new.fecha := public.hoy_lima();
  end if;
  return new;
end;
$$;

create trigger preparar_gasto
  before insert on public.gastos
  for each row execute function public.preparar_gasto();
