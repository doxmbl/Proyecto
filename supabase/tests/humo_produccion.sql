-- Prueba de humo para el proyecto REAL de Supabase (SQL Editor o API).
-- Todo ocurre dentro de un bloque que termina con un error a propósito: Postgres deshace todo y no queda ningún dato.
-- El resultado aparece en el mensaje de error RESULTADO_HUMO.
do $$
declare
  r text := '';
  v_admin uuid := gen_random_uuid();
  v_ana uuid := gen_random_uuid();
  v_maq bigint; v_venta bigint; n int; t numeric; x text;
begin
  insert into auth.users (id, email, raw_user_meta_data, aud, role)
  values (v_admin, 'humo-admin@prueba.local', '{"nombre":"Admin prueba"}', 'authenticated', 'authenticated'),
         (v_ana, 'humo-ana@prueba.local', '{"nombre":"Ana prueba"}', 'authenticated', 'authenticated');
  select string_agg(nombre || '=' || rol, ', ' order by nombre) into x from public.perfiles where id in (v_admin, v_ana);
  r := r || 'perfiles: ' || x || E'\n';

  -- admin crea máquina
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.maquinas (nombre, tarifa_minuto) values ('Prueba humo', 1.00) returning id into v_maq;
  r := r || 'admin crea máquina: ok' || E'\n';

  -- ana: no puede crear máquina
  perform set_config('request.jwt.claims', json_build_object('sub', v_ana, 'role', 'authenticated')::text, true);
  begin
    insert into public.maquinas (nombre) values ('Pirata');
    r := r || 'ana crea máquina: PERMITIDO (MAL)' || E'\n';
  exception when insufficient_privilege then
    r := r || 'ana crea máquina: bloqueado por RLS (bien)' || E'\n';
  end;

  insert into public.sesiones_laser (maquina_id, lectura_inicial_min, lectura_final_min)
  values (v_maq, 3234*60+7, 3236*60+43);
  select minutos || ' min, S/ ' || monto into x from public.sesiones_laser where maquina_id = v_maq;
  r := r || 'sesión láser de ana: ' || x || E'\n';

  select public.registrar_venta(jsonb_build_array(
    jsonb_build_object('producto_id', (select id from public.productos where material='Panka' and espesor='1.5'), 'cantidad', 2),
    jsonb_build_object('producto_id', (select id from public.productos where material='Liner' and espesor='1'), 'presentacion', 'media', 'cantidad', 1)
  ), 'yape') into v_venta;
  select total into t from public.ventas where id = v_venta;
  r := r || 'venta de ana (2 panka 1.5 + media liner 1): S/ ' || t || E'\n';

  select stock into t from public.stock_productos() where material='Panka' and espesor='1.5';
  r := r || 'stock panka 1.5 visto por ana: ' || t || E'\n';
  select count(*) into n from public.stock_productos() where costo_promedio is not null;
  r := r || 'costos visibles para ana: ' || n || E'\n';
  select string_agg(origen || ':' || metodo_pago || ':' || total, ', ') into x from public.reporte_ingresos(public.hoy_lima(), public.hoy_lima());
  r := r || 'reporte de ana: ' || coalesce(x, '-') || E'\n';
  select minutos_perdidos::text || ' perdidos, monto ' || coalesce(monto::text, 'oculto') into x from public.resumen_laser(public.hoy_lima(), public.hoy_lima()) where maquina_id = v_maq;
  r := r || 'resumen láser para ana: ' || x || E'\n';

  execute 'set local role postgres';
  raise exception 'RESULTADO_HUMO%', E'\n' || r;
end $$;
