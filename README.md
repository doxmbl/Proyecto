# Taller Láser

Sistema web del taller: **horas láser por máquina**, **ventas de materiales**, **stock** con compras y **caja del día**
con reporte por persona. HTML + CSS + JavaScript (módulos ES) y Supabase como base de datos.

| Página | Para qué |
|---|---|
| `index.html` | Ingreso con correo y contraseña |
| `pages/laser.html` | Resta de lecturas H:MM por máquina, guardar sesión, autocompletar la siguiente, huecos y tiempo perdido (opcional por máquina), «PDF del día» |
| `pages/ventas.html` | Venta rápida como en el cuaderno: «2 panka 1.5», «1/2 liner 1», método de pago y monto pagado |
| `pages/stock.html` | Catálogo con buscador, stock actual; compras, costos, márgenes y ajustes (admin) |
| `pages/caja.html` | Cierre de caja (láser + materiales − Yape… − gastos = efectivo), gastos, por persona, por máquina, CSV y PDF (cierre, láser por máquina, ventas y gastos, juntos o por separado) |
| `pages/ajustes.html` | Máquinas y usuarios (admin) · cambiar contraseña (todos) |

## Probar en tu computadora

Cualquier servidor estático sirve (los módulos ES no funcionan abriendo el archivo con doble clic):

```bash
npx serve .            # o: python3 -m http.server 8080
```

## Base de datos

Todo está en `supabase/`. El estado del proyecto real y cómo crear usuarios: **[docs/SUPABASE.md](docs/SUPABASE.md)**.
El plan y las decisiones: **[docs/PLAN.md](docs/PLAN.md)**.

## Pruebas

```bash
npm install
npm run test:db     # migraciones, RLS y funciones en un Postgres local
npm run test:e2e    # navegador (Playwright) contra un servidor local que imita Supabase
npm run medir       # tiempos de carga simulando un celular con datos móviles (arma dist/ antes)
```

Otros comandos: `npm run precargas` (después de cambiar imports entre módulos) y `npm run vendor` (después de
actualizar `@supabase/*` en package.json).

## Publicar

Publicado en Cloudflare Pages: **https://dianadiario.pages.dev**

Para volver a publicar después de un cambio:

```bash
export CLOUDFLARE_API_TOKEN=...      # token de la cuenta de Cloudflare (nunca subirlo al repositorio)
export CLOUDFLARE_ACCOUNT_ID=...
npm run publicar                     # arma dist/ (solo lo público, con versiones ?v=) y lo sube
```

Los encabezados de seguridad están en `_headers`. Recomendado: agregar la URL del sitio en
Supabase → Authentication → URL Configuration → Site URL.
