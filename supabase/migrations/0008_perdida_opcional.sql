-- 0008 · Tiempo perdido opcional por máquina
-- meta_perdida_min = null: esta máquina no mide el tiempo perdido (en Láser no se muestran los huecos ni la meta,
-- y en Caja aparece «No se mide»). resumen_laser ya devuelve meta_perdida_min, así que no cambia.
alter table public.maquinas alter column meta_perdida_min drop not null;
comment on column public.maquinas.meta_perdida_min is
  'Minutos de tiempo perdido tolerados por día (huecos del contador entre sesiones). null = no se mide.';
