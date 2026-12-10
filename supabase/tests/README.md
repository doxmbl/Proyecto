# Pruebas de la base de datos (Postgres local)

Prueban las migraciones, RLS y funciones sin tocar el proyecto real de Supabase.

```bash
psql -c "create role anon nologin; create role authenticated nologin;"   # una sola vez
psql -c "create database prueba"
psql -d prueba -f supabase/tests/stub_supabase.sql
for f in supabase/migrations/*.sql supabase/seed/*.sql; do psql -d prueba -v ON_ERROR_STOP=1 -f "$f"; done
psql -d prueba -f supabase/tests/pruebas.sql
```

Los `ERROR` que aparecen son los esperados (cada uno va precedido de un comentario que lo indica):
un vendedor no puede crear máquinas, registrar a nombre de otro, ver ventas ajenas, comprar, etc.
