# Proyecto: sistema web

Sistema web hecho con **HTML como base** y **Supabase** como base de datos.

Sistema para un **taller de corte láser con venta de materiales**. Módulos:

- **Horas láser por máquina:** restar lecturas del contador (H:MM), cobrar por minuto, guardar cada sesión,
  autocompletar la siguiente lectura y calcular el tiempo perdido del día (tolerancia ~20 min).
- **Stock de materiales:** productos (material + espesor + medida), compras (fecha, cantidad, precio de compra),
  salidas (venta, uso, merma), precio de venta, margen y buscador.
- **Panel del día e historial**, con exportación a CSV.

Plan completo, modelo de datos y fases: [`docs/PLAN.md`](docs/PLAN.md).

## Stack

- **Frontend:** HTML5 semántico, CSS propio y JavaScript vanilla con módulos ES (`<script type="module">`).
  Sin frameworks (nada de React, Vue o Next) salvo que se decida explícitamente.
- **Base de datos, auth y storage:** Supabase, usado desde el navegador con `@supabase/supabase-js`
  importado como módulo ES desde CDN (por ejemplo `https://esm.sh/@supabase/supabase-js@2`).
- **Despliegue:** sitio estático en Cloudflare Pages (https://dianadiario.pages.dev), con `npm run publicar` (ver README).

## Estructura

```
index.html            login
pages/                laser, ventas, stock, caja (cierre y reportes), ajustes (admin) / cuenta (vendedor)
css/                  tokens.css (diseño), base.css, componentes.css
js/
  config.js           URL del proyecto y anon key públicas
  supabase.js         crea y exporta el cliente de Supabase (único sitio)
  auth.js, layout.js  sesión, perfil/rol y barra de navegación
  ui.js               nodos seguros (el/llenar), formatos S/ y H:MM, avisos, diálogos, CSV
  productos.js        catálogo y buscador ("2 panka 1.5")
  <página>.js         un módulo por página
supabase/
  migrations/         SQL de tablas, políticas RLS y funciones (aplicadas en producción)
  seed/               productos iniciales
  tests/              pruebas SQL locales y prueba de humo de producción
tests/e2e/            pruebas de navegador (servidor local que imita Supabase)
docs/                 PLAN.md, SUPABASE.md
```

## Reglas de Supabase y seguridad

- En el frontend solo va la **anon key** (es pública). La `service_role` key **nunca** se pone en el código
  del cliente ni se sube al repositorio.
- **Row Level Security (RLS) activada en todas las tablas**, con políticas explícitas para cada operación.
  La seguridad depende de RLS, no de ocultar cosas en el JavaScript.
- Todo cambio de esquema se guarda como archivo SQL en `supabase/migrations/`.
- Comprobar siempre `error` en las respuestas de Supabase y mostrar mensajes claros al usuario.
- No insertar datos del usuario con `innerHTML`: usar `textContent` o crear nodos, para evitar XSS.

## Diseño y calidad

- Responsive (mobile first), accesible (contraste, foco visible, etiquetas en formularios, HTML semántico).
- Interfaz en español.

## Skills instaladas (`.claude/skills/`)

| Skill | Cuándo usarla |
|---|---|
| `ui-ux-pro-max` | Elegir estilo, paleta, tipografía y patrones de UX. Usar el stack `html-tailwind` o CSS propio. |
| `impeccable` | Diseñar, criticar, auditar y pulir páginas (`/impeccable audit`, `polish`, `critique`...). |
| `web-design-guidelines` (Vercel Labs) | Revisar el código de UI contra las Web Interface Guidelines. |
| `deploy-to-vercel` (Vercel Labs) | Publicar el sitio en Vercel. |
