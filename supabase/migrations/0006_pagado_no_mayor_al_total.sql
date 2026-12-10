-- 0006 · En los reportes, lo pagado nunca cuenta más que el total.
-- Si alguien anota el billete recibido (S/ 50 por una cuenta de S/ 45), el vuelto no infla el efectivo de la caja.
-- (La interfaz además ya no permite un monto pagado mayor que el total.)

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
             s.monto as total, least(s.monto_pagado, s.monto) as pagado
        from public.sesiones_laser s
       where not s.anulada and s.fecha between p_desde and p_hasta
      union all
      select v.vendedor_id, 'materiales', v.metodo_pago, null,
             v.total, least(coalesce(v.monto_pagado, v.total), v.total)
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
