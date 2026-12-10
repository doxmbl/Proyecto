-- Pruebas de RLS y lógica de negocio. Ver supabase/tests/README.md
\set ON_ERROR_STOP 0
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','dueno@x.pe','{"nombre":"Dueño"}'),
 ('00000000-0000-0000-0000-00000000000b','ana@x.pe','{"nombre":"Ana"}'),
 ('00000000-0000-0000-0000-00000000000c','beto@x.pe','{}');
select nombre, rol from perfiles order by nombre;

\echo '--- anon ve productos (esperado 0)'
set role anon; select count(*) from productos; reset role;

\echo '--- ana crea máquina (esperado error RLS)'
set role authenticated; select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
insert into maquinas (nombre) values ('Pirata');
\echo '--- admin crea máquinas'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
insert into maquinas (nombre, tarifa_minuto) values ('Láser 1', 1.00), ('Láser 2', 1.20);

\echo '--- ana: sesión 3234:07 -> 3236:43 con fecha vieja (se fuerza hoy)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
insert into sesiones_laser (maquina_id, fecha, lectura_inicial_min, lectura_final_min) 
  select id, '2020-01-01', 3234*60+7, 3236*60+43 from maquinas where nombre='Láser 1'
  returning fecha = hoy_lima() as fecha_hoy, minutos, tarifa_minuto, monto, monto_pagado, metodo_pago;
\echo '--- ana intenta registrar a nombre de beto (error)'
insert into sesiones_laser (maquina_id, lectura_inicial_min, lectura_final_min, vendedor_id)
  select id, 1, 2, '00000000-0000-0000-0000-00000000000c' from maquinas where nombre='Láser 1';
\echo '--- lectura final menor (error)'
insert into sesiones_laser (maquina_id, lectura_inicial_min, lectura_final_min) select id, 10, 5 from maquinas where nombre='Láser 1';

\echo '--- beto: hueco 10 min, 37 min por yape pagando 30'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
insert into sesiones_laser (maquina_id, lectura_inicial_min, lectura_final_min, metodo_pago, monto_pagado)
  select id, 3236*60+53, 3237*60+30, 'yape', 30 from maquinas where nombre='Láser 1' returning minutos, monto, monto_pagado;
select nombre, ultima_lectura_min/60 || ':' || lpad((ultima_lectura_min%60)::text,2,'0') ult from maquinas order by nombre;

\echo '--- ana ve sus sesiones (esperado 1)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select count(*) from sesiones_laser;
\echo '--- línea de tiempo vista por ana (monto de beto oculto)'
select vendedor, es_mia, minutos, monto, metodo_pago from linea_tiempo_maquina((select id from maquinas where nombre='Láser 1'), hoy_lima());
\echo '--- resumen láser ana (monto null) / admin'
select maquina, sesiones, minutos_contador, minutos_cobrados, minutos_perdidos, monto from resumen_laser(hoy_lima(), hoy_lima());
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
select maquina, minutos_perdidos, monto from resumen_laser(hoy_lima(), hoy_lima());

\echo '--- ana registra venta: 2 panka 1.5 + media liner 1 + otro concepto 20'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select registrar_venta(jsonb_build_array(
  jsonb_build_object('producto_id',(select id from productos where material='Panka' and espesor='1.5'),'cantidad',2),
  jsonb_build_object('producto_id',(select id from productos where material='Liner' and espesor='1'),'presentacion','media','cantidad',1),
  jsonb_build_object('concepto','Corte especial','cantidad',1,'precio_unitario',20)
), 'efectivo', null, 'Cliente X') as venta_id;
select v.total, v.vendedor_id is not null, (select string_agg(concepto||' '||presentacion||' x'||cantidad||' = '||subtotal, ' | ') from venta_items where venta_id=v.id) from ventas v;
\echo '--- ana intenta cambiar total (0 filas) e insertar venta con total falso (queda 0)'
update ventas set total = 0;
insert into ventas (total) values (999) returning total;
\echo '--- ana: venta vacía (error) y cartulina sin precio (error)'
select registrar_venta('[]'::jsonb);
select registrar_venta(jsonb_build_array(jsonb_build_object('producto_id',(select id from productos where material='Cartulina'),'cantidad',1)));

\echo '--- beto no ve ventas de ana y no puede agregar líneas'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
select count(*) as ventas_visibles from ventas;
insert into venta_items (venta_id, concepto, presentacion, cantidad, precio_unitario) select min(id), 'x', 'unidad', 1, 1 from ventas;
insert into venta_items (venta_id, concepto, presentacion, cantidad, precio_unitario) values (1, 'x', 'unidad', 1, 1);

\echo '--- stock visto por ana (sin costo)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
select material, espesor, precio_media, stock, costo_promedio from stock_productos() where material in ('Panka','Liner') and espesor in ('1','1.5');
\echo '--- ana compra (error)'
insert into compras (producto_id, cantidad, costo_unitario) values (1, 1, 1);
\echo '--- admin compra 10 panka 1.5 a 9.00'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
insert into compras (producto_id, cantidad, costo_unitario) select id, 10, 9 from productos where material='Panka' and espesor='1.5';
select material, espesor, stock, costo_promedio, ultima_compra = hoy_lima() from stock_productos() where material='Panka' and espesor='1.5';

\echo '--- gastos y reportes'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
insert into gastos (concepto, monto) values ('Bolsa rosa', 3.00);
select vendedor, origen, metodo_pago, registros, minutos, total, pagado from reporte_ingresos(hoy_lima(), hoy_lima());
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
\echo '--- admin ve todo'
select vendedor, origen, metodo_pago, registros, minutos, total, pagado from reporte_ingresos(hoy_lima(), hoy_lima());
select vendedor, concepto, presentacion, cantidad, total from reporte_productos(hoy_lima(), hoy_lima());

\echo '--- admin se quita el rol (error) / desactiva a beto'
update perfiles set rol='vendedor' where id='00000000-0000-0000-0000-00000000000a';
update perfiles set activo=false where id='00000000-0000-0000-0000-00000000000c';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000c',false);
\echo '--- beto inactivo ve productos (esperado 0) y no registra'
select count(*) from productos;
insert into gastos (concepto, monto) values ('x', 1);
\echo '--- admin anula venta y el stock vuelve'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
update ventas set anulada = true where cliente = 'Cliente X';
select material, espesor, stock from stock_productos() where material='Panka' and espesor='1.5';

\echo '--- 0005: ana intenta poner su propia tarifa (se fuerza la de la máquina)'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
insert into sesiones_laser (maquina_id, lectura_inicial_min, lectura_final_min, tarifa_minuto)
  select id, 4000*60, 4001*60, 0.01 from maquinas where nombre='Láser 1' returning tarifa_minuto, monto;

\echo '--- 0008: máquina sin medir tiempo perdido (meta null) y resumen_laser la devuelve null'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
insert into maquinas (nombre, meta_perdida_min) values ('Láser 3', null) returning nombre, meta_perdida_min is null as sin_meta;
update maquinas set meta_perdida_min = null where nombre = 'Láser 1';
select distinct maquina, meta_perdida_min is null as sin_meta from resumen_laser('2020-01-01', hoy_lima()) order by maquina;
update maquinas set meta_perdida_min = 20 where nombre = 'Láser 1';
\echo '--- 0008: meta negativa sigue prohibida'
update maquinas set meta_perdida_min = -1 where nombre = 'Láser 3';
\echo '--- borrar máquinas: vendedora no puede (0 filas), admin borra una sin sesiones, no una con sesiones'
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000b',false);
delete from maquinas where nombre = 'Láser 3';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000a',false);
delete from maquinas where nombre = 'Láser 3' returning nombre;
delete from maquinas where nombre = 'Láser 1';
