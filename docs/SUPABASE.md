# Supabase: estado y guía

## Estado actual del proyecto

| Elemento | Estado |
|---|---|
| Proyecto | `dmvclyinmzwqgtboicds` (región us-east-2) |
| Migraciones `0001`–`0007` | Aplicadas |
| Productos iniciales | 55 cargados (`supabase/seed/productos_iniciales.sql`) |
| RLS | Activada en las 9 tablas |
| Registro público (sign up) | **Desactivado**: solo el admin crea usuarios |
| `js/config.js` | Con la URL y la **anon key** (pública) |
| Edge Function `crear-usuario` | Instalada (versión 1, `verify_jwt` activo) |
| Usuario administrador | Creado (el primer usuario; los demás se agregan con **Ajustes → + Usuario**) |
| Prueba de humo en producción | Correcta (`supabase/tests/humo_produccion.sql`, no deja datos) |

## 1. Crear tu usuario (el primero será admin)

1. Entra a [supabase.com/dashboard](https://supabase.com/dashboard) → proyecto **Dianaventqs**.
2. **Authentication → Users → Add user → Create new user**.
3. Escribe tu correo y una contraseña y marca **Auto Confirm User**.
4. Abre el sistema e ingresa. Como eres el primer usuario, quedas como **admin** automáticamente.

## 2. Agregar a otras personas

Desde el sistema: **Ajustes → Usuarios → + Usuario**. Escribes nombre, correo, contraseña y rol (vendedor o admin), y
la persona ya puede ingresar. Solo lo ve el admin. Después, en la misma tabla, puedes cambiarle el nombre o el rol, o
quitarle el acceso. Cada persona puede cambiar su contraseña en **Cuenta** (o **Ajustes** si es admin).

Si la función todavía no está instalada, se puede hacer igual que el paso 1, desde el panel de Supabase.

### Crear usuarios desde el sistema (Edge Function `crear-usuario`)

Crear una cuenta necesita la clave `service_role`, que nunca puede ir en la página. Por eso lo hace una Edge Function
(`supabase/functions/crear-usuario/`). Supabase le da la clave dentro de su servidor. La función comprueba que quien
llama sea un **admin activo**, crea la cuenta ya confirmada y le pone el nombre y el rol. Las reglas de validación
están en `validar.js`, que es una copia idéntica de `js/validar-usuario.js` (una prueba lo verifica).

Instalarla o actualizarla (con un token de acceso `sbp_…` que luego revocas):

```bash
SUPABASE_ACCESS_TOKEN=sbp_... npx supabase functions deploy crear-usuario \
  --project-ref dmvclyinmzwqgtboicds --use-api
```

## 3. Primeros pasos en el sistema (admin)

1. **Láser → + Máquina**: agrega cada máquina con su tarifa por minuto y la meta de tiempo perdido (20 min).
2. **Stock → Ajuste de stock → Conteo**: carga cuántas planchas tienes hoy de cada material.
3. **Stock → Registrar compra**: cada vez que compres, con la fecha, la cantidad y el precio de compra.

## Seguridad

- En el frontend solo va la **anon key**. La clave `service_role` y los tokens de acceso **nunca** van al repositorio.
- Si compartiste un **token de acceso personal** (`sbp_…`), revócalo en *Account → Access Tokens* cuando termines.
- Las reglas de quién ve qué están en la base de datos (RLS), no en el JavaScript:
  - un vendedor solo ve sus propias ventas, sesiones y gastos;
  - solo el admin ve compras, costos y márgenes, y edita precios, máquinas y usuarios.

## Cambios futuros en la base de datos

Cada cambio va en un archivo nuevo `supabase/migrations/0005_….sql`. Se ejecuta en **SQL Editor** (o por la API) y se
prueba antes en local (`supabase/tests/README.md`).

## Copias de seguridad (plan gratuito)

El plan gratuito no tiene copias descargables. Desde **Caja** exporta cada semana *ventas* y *láser* a CSV, o usa
**Database → Backups** si pasas a Pro.
