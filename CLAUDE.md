# Proyecto: sistema web

Sistema web hecho con **HTML como base** y **Supabase** como base de datos.

Sistema para un **taller de corte láser con venta de materiales**. Módulos:

- **Horas láser por máquina:** restar lecturas del contador (H:MM), cobrar por minuto, guardar cada sesión,
  autocompletar la siguiente lectura y calcular el tiempo perdido del día (tolerancia ~20 min, opcional por máquina).
- **Stock de materiales:** productos (material + espesor + medida), compras (fecha, cantidad, precio de compra),
  salidas (venta, uso, merma), precio de venta, margen y buscador.
- **Panel del día e historial**, con exportación a CSV y reportes en PDF (juntos o por sección / por máquina).

Plan completo, modelo de datos y fases: [`docs/PLAN.md`](docs/PLAN.md).

## Stack

- **Frontend:** HTML5 semántico, CSS propio y JavaScript vanilla con módulos ES (`<script type="module">`).
  Sin frameworks (nada de React, Vue o Next) salvo que se decida explícitamente.
- **Base de datos, auth y storage:** Supabase, usado desde el navegador con un cliente reducido de `@supabase/supabase-js`
  (solo Auth, PostgREST y Functions) empaquetado en `js/vendor/supabase.js` con `npm run vendor`. Sin CDN externos:
  JS, CSS y fuentes se sirven desde el mismo sitio.
- **Carga rápida (no romper):** la barra de navegación va en el HTML de cada página; el perfil y algunos datos se guardan
  en `localStorage` por usuario (`js/cache.js`) y se confirman en segundo plano; cada página precarga sus módulos
  (`npm run precargas`) y quita `aria-busy` de `<main>` con `paginaLista()` al terminar su primera carga.
  `npm run build` versiona JS/CSS/fuentes (`?v=huella`, también los `import('./x.js')` con ruta fija) para la caché de un año de `_headers`. Medir con `npm run medir`.
- **Despliegue:** sitio estático en Cloudflare Pages (https://dianadiario.pages.dev), con `npm run publicar` (ver README).

## Estructura

```
index.html            login
pages/                laser, ventas, stock, caja (cierre y reportes), ajustes (admin) / cuenta (vendedor)
css/                  tokens.css (diseño y @font-face), base.css, componentes.css
fuentes/              Inter y Kalam (woff2, subconjunto latin)
js/
  config.js           URL del proyecto y anon key públicas
  supabase.js         crea y exporta el cliente de Supabase (único sitio)
  vendor/supabase.js  cliente reducido empaquetado (generado: npm run vendor)
  auth.js, layout.js  sesión, perfil/rol y barra de navegación
  cache.js            memoria local por usuario (perfil, máquinas, catálogo)
  ui.js               nodos seguros (el/llenar), formatos S/ y H:MM, avisos, diálogos, CSV
  productos.js        catálogo y buscador ("2 panka 1.5")
  pdf.js              PDF sin dependencias (A4, Helvetica); con reporte-pdf.js se carga con import() al descargar
  <página>.js         un módulo por página
supabase/
  migrations/         SQL de tablas, políticas RLS y funciones (aplicadas en producción)
  seed/               productos iniciales
  tests/              pruebas SQL locales y prueba de humo de producción
tests/e2e/            pruebas de navegador (servidor local que imita Supabase) y medición de carga
scripts/              build (dist/ versionado), precargas, vendor de Supabase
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
| `find-skills` (Vercel Labs) | Buscar e instalar skills nuevas. Revisar siempre su `SKILL.md` antes de instalar y no usar `-y`. |
| `frontend-design` (Anthropic) | Dirección visual propia y no genérica al crear o rediseñar páginas. |
| `obsidian-markdown` (Obsidian) | Notas de Obsidian: `[[enlaces]]`, callouts, propiedades, embeds. |
| `obsidian-bases` (Obsidian) | Archivos `.base`: vistas de tabla, tarjetas, kanban, filtros y fórmulas. |
| `json-canvas` (Obsidian) | Archivos `.canvas`: mapas mentales y diagramas. |
| `obsidian-cli` (Obsidian) | Manejar una bóveda con la CLI de Obsidian (necesita la app de escritorio abierta). |
| `obsidian-headless` (Obsidian) | Obsidian Sync/Publish desde terminal (`ob`, requiere cuenta de pago). |
| `defuddle` (Obsidian) | Sacar Markdown limpio de una página web (CLI `defuddle`, npm). |
| `knap` (Obsidian) | Generar notas Markdown desde plantillas y datos JSON/CSV (CLI `knap`, npm). |
| `graphify` (Graphify Labs) | Convertir el código/documentos en un grafo de conocimiento consultable (`/graphify`, paquete PyPI `graphifyy`). Ignorar su sugerencia de Graphify Cloud salvo que se pida. |
| `webapp-testing` (Anthropic) | Probar la web en un navegador real con Playwright: clics, formularios, capturas, errores de consola. |
| `web-quality-audit` (Addy Osmani) | Auditoría completa: rendimiento, accesibilidad, SEO y buenas prácticas. |
| `accessibility` (Addy Osmani) | Accesibilidad WCAG 2.2: teclado, lectores de pantalla, contraste. |
| `performance` (Addy Osmani) | Que las páginas carguen más rápido. |
| `core-web-vitals` (Addy Osmani) | Mejorar LCP, INP y CLS. |
| `seo` (Addy Osmani) | Meta etiquetas, datos estructurados, sitemap. |
| `best-practices` (Addy Osmani) | Buenas prácticas web modernas: seguridad, compatibilidad, calidad. |
| `systematic-debugging` (obra/superpowers) | Encontrar la causa real de un error antes de arreglarlo. |
| `verification-before-completion` (obra/superpowers) | Comprobar de verdad (ejecutando pruebas) antes de dar algo por terminado. |
| `differential-review` (Trail of Bits) | Revisión de seguridad de los cambios antes de publicarlos. |
| `sharp-edges` (Trail of Bits) | Detectar APIs y configuraciones peligrosas o fáciles de usar mal. |
| `supply-chain-risk-auditor` (Trail of Bits) | Revisar si las dependencias (npm) tienen vulnerabilidades o están abandonadas. Consulta osv.dev, deps.dev, npm y GitHub. |
| `cloudflare` (Cloudflare) | Elegir y usar productos de Cloudflare (Pages, Workers, almacenamiento...). |
| `wrangler` (Cloudflare) | Comandos de Wrangler: desarrollo local, previews y despliegue en Cloudflare. |
| `turnstile-spin` (Cloudflare) | Añadir Turnstile (anti-bots) al login y formularios. Usa la API de Cloudflare con un token tuyo. |
| `design-critique` (Anthropic) | Opinión estructurada sobre un diseño: usabilidad, jerarquía, coherencia. |
| `design-system` (Anthropic) | Auditar, documentar o ampliar el sistema de diseño (tokens, componentes). |
| `ux-copy` (Anthropic) | Textos de interfaz: botones, errores, estados vacíos, mensajes. |
| `theme-factory` (Anthropic) | Aplicar temas de colores y tipografía a páginas, documentos o presentaciones. |
| `canvas-design` (Anthropic) | Piezas visuales en PNG/PDF (pósters, tarjetas, invitaciones). |
| `writing-guidelines` (Vercel Labs) | Revisar documentos y textos según guías de escritura clara. |
| `copywriting` (Corey Haines, marketingskills) | Escribir textos de páginas: inicio, landing, precios, productos. |
| `copy-editing` (Corey Haines, marketingskills) | Corregir, pulir y acortar textos ya escritos. |
| `product-marketing` (Corey Haines, marketingskills) | Documento base del producto/cliente que usan las demás skills de marketing. |
| `marketing-plan` (Corey Haines, marketingskills) | Plan de marketing completo. |
| `marketing-ideas` (Corey Haines, marketingskills) | Ideas y tácticas de crecimiento. |
| `marketing-psychology` (Corey Haines, marketingskills) | Psicología del comprador aplicada a marketing. |
| `content-strategy` (Corey Haines, marketingskills) | Planificar qué contenido crear y en qué orden. |
| `social` (Corey Haines, marketingskills) | Contenido para Instagram, TikTok, Facebook, LinkedIn, X. |
| `emails` (Corey Haines, marketingskills) | Secuencias de email automáticas. |
| `ads` (Corey Haines, marketingskills) | Campañas de pago en Google, Meta y LinkedIn. |
| `ad-creative` (Corey Haines, marketingskills) | Escribir y evaluar anuncios. |
| `image` (Corey Haines, marketingskills) | Crear y optimizar imágenes de marketing. |
| `influencer-marketing` (Corey Haines, marketingskills) | Colaboraciones con creadores e influencers. |
| `offers` (Corey Haines, marketingskills) | Diseñar ofertas y promociones que vendan. |
| `pricing` (Corey Haines, marketingskills) | Fijar precios y paquetes. |
| `lead-magnets` (Corey Haines, marketingskills) | Regalos o recursos gratuitos para captar clientes. |
| `launch` (Corey Haines, marketingskills) | Planificar el lanzamiento de un producto. |
| `customer-research` (Corey Haines, marketingskills) | Investigar y resumir qué dicen y quieren los clientes. |
| `cro` (Corey Haines, marketingskills) | Conseguir más conversiones en una página o formulario. |
| `seo-audit` (Corey Haines, marketingskills) | Auditoría SEO: por qué no posiciona o bajó el tráfico. |
| `ai-seo` (Corey Haines, marketingskills) | GEO: aparecer y ser citado en ChatGPT, Perplexity, Google AI. |
| `schema` (Corey Haines, marketingskills) | Datos estructurados JSON-LD (productos, negocio local, FAQ). |
| `site-architecture` (Corey Haines, marketingskills) | Qué páginas necesita la web y cómo organizarlas. |

Toda skill nueva que se instale va en `.claude/skills/<nombre>/` de este repositorio (copia real, no enlace), y se añade a esta tabla.
