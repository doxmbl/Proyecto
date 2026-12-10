-- 0004 · Stock calculado y reportes

-- Stock de cada producto. Todos ven el stock; el costo promedio y la última compra solo el admin.
create or replace function public.stock_productos()
returns table (
  id              bigint,
  material        text,
  espesor         text,
  espesor_orden   numeric,
  medida          text,
  precio_venta    numeric,
  precio_media    numeric,
  stock_minimo    numeric,
  activo          boolean,
  stock           numeric,
  costo_promedio  numeric,
  ultima_compra   date
)
language sql
stable
security definer
set search_path = ''
as $$
  with comprado as (
    select producto_id, sum(cantidad) as cant, sum(total) as total, max(fecha) as ultima
      from public.compras group by producto_id
  ), vendido as (
    select i.producto_id, sum(i.planchas) as cant
      from public.venta_items i
      join public.ventas v on v.id = i.venta_id
     where not v.anulada and i.producto_id is not null
     group by i.producto_id
  ), ajustado as (
    select producto_id, sum(cantidad) as cant from public.ajustes_stock group by producto_id
  )
  select p.id, p.material, p.espesor, p.espesor_orden, p.medida,
         p.precio_venta, public.precio_media_sugerido(p), p.stock_minimo, p.activo,
         coalesce(c.cant, 0) - coalesce(v.cant, 0) + coalesce(a.cant, 0),
         case when public.es_admin() and c.cant > 0 then round(c.total / c.cant, 2) end,
         case when public.es_admin() then c.ultima end
    from public.productos p
    left join comprado c on c.producto_id = p.id
    left join vendido  v on v.producto_id = p.id
    left join ajustado a on a.producto_id = p.id
   where public.es_usuario_activo()
   order by p.material, p.espesor_orden nulls first, p.espesor, p.medida
$$;

-- Ingresos y gastos por persona y método de pago (respeta RLS: un vendedor solo se ve a sí mismo).
create or replace function public.reporte_ingresos(p_desde date, p_hasta date)
returns table (
  vendedor_id  uuid,
  vendedor     text,
  origen       text,          -- 'laser' | 'materiales' | 'gasto'
  metodo_pago  public.metodo_pago,
  registros    integer,
  minutos      integer,
  total        numeric,
  pagado       numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select x.vendedor_id, p.nombre, x.origen, x.metodo_pago,
         count(*)::int, sum(x.minutos)::int, sum(x.total), sum(x.pagado)
    from (
      select s.vendedor_id, 'laser' as origen, s.metodo_pago, s.minutos,
             s.monto as total, s.monto_pagado as pagado
        from public.sesiones_laser s
       where not s.anulada and s.fecha between p_desde and p_hasta
      union all
      select v.vendedor_id, 'materiales', v.metodo_pago, null,
             v.total, coalesce(v.monto_pagado, v.total)
        from public.ventas v
       where not v.anulada and v.fecha between p_desde and p_hasta
         and exists (select 1 from public.venta_items i where i.venta_id = v.id)
      union all
      select g.creado_por, 'gasto', g.metodo_pago, null, g.monto, g.monto
        from public.gastos g
       where g.fecha between p_desde and p_hasta
    ) x
    join public.perfiles p on p.id = x.vendedor_id
   group by x.vendedor_id, p.nombre, x.origen, x.metodo_pago
   order by p.nombre, x.origen, x.metodo_pago
$$;

-- Materiales vendidos por persona (respeta RLS).
create or replace function public.reporte_productos(p_desde date, p_hasta date)
returns table (
  vendedor_id   uuid,
  vendedor      text,
  producto_id   bigint,
  concepto      text,
  presentacion  public.presentacion,
  cantidad      numeric,
  total         numeric
)
language sql
stable
security invoker
set search_path = ''
as $$
  select v.vendedor_id, p.nombre, i.producto_id, i.concepto, i.presentacion,
         sum(i.cantidad), sum(i.subtotal)
    from public.venta_items i
    join public.ventas v on v.id = i.venta_id
    join public.perfiles p on p.id = v.vendedor_id
   where not v.anulada and v.fecha between p_desde and p_hasta
   group by v.vendedor_id, p.nombre, i.producto_id, i.concepto, i.presentacion
   order by p.nombre, sum(i.subtotal) desc
$$;

revoke all on function public.stock_productos() from public, anon;
revoke all on function public.reporte_ingresos(date, date) from public, anon;
revoke all on function public.reporte_productos(date, date) from public, anon;
revoke all on function public.registrar_venta(jsonb, public.metodo_pago, numeric, text, text) from public, anon;
grant execute on function public.stock_productos() to authenticated;
grant execute on function public.reporte_ingresos(date, date) to authenticated;
grant execute on function public.reporte_productos(date, date) to authenticated;
grant execute on function public.registrar_venta(jsonb, public.metodo_pago, numeric, text, text) to authenticated;
