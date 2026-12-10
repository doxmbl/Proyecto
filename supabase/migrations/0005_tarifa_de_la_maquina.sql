-- 0005 · Seguridad: un vendedor no puede elegir la tarifa por minuto.
-- Antes, si el cliente enviaba tarifa_minuto, se respetaba. Ahora, para vendedores,
-- siempre se usa la tarifa de la máquina. El admin puede corregirla.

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
    if new.tarifa_minuto is null or not public.es_admin() then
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
