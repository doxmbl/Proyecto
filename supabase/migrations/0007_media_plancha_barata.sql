-- 0007 · Precio sugerido de media plancha.
-- Desde S/ 5: la mitad redondeada hacia abajo a 0.50 (como en el cuaderno: Liner 1 de 8.50 → 4.00).
-- Menos de S/ 5: la mitad redondeada hacia abajo a 0.10 (Liner delgado de 1.80 → 0.90; antes daba 0.50).
-- Si el producto tiene precio_media propio, se usa ese.

create or replace function public.precio_media_sugerido(p public.productos)
returns numeric
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    p.precio_media,
    case when p.precio_venta >= 5 then round(floor(p.precio_venta) / 2, 2)
         else round(floor(p.precio_venta * 10 / 2) / 10, 2) end
  )
$$;
