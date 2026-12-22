# Plan: mejora del diseño visual (refinamiento)

Estado: [x] 1 tokens y base · [x] 2 componentes · [x] 3 HTML · [x] 4 stock.js · [x] 5 docs y verificación · APROBADO por el revisor (1.ª vuelta, 4 correcciones menores en componentes.css)

## Objetivo
Refinar el aspecto de las 6 páginas para que se vea qué importa en cada pantalla, haya menos ruido y el móvil se lea bien. Se conservan la tinta azul, la barra marina, Inter + Kalam y el cuaderno. No cambian textos ni comportamiento.

## Tamaño
**M.** Son 3 hojas CSS, clases y precargas en 6 HTML, 4 clases calculadas en `js/stock.js` y 2 líneas de documentación. No cambian datos, permisos ni estructura.

## Supuestos
- No he ejecutado nada: anchos y alturas salen de las capturas y del CSS. Las pruebas y las capturas «después» mandan.
- En pantallas de 1100 px o más, la tabla más ancha (Stock admin, 8 columnas) cabe en unos 1020 px. En la captura de 1280 cabe con holgura.
- Contrastes calculados: texto suave sobre fondo 6.08, tinta-900 sobre tinta-100 12.0, coral sobre marino 7.6, rojo y ámbar oscuros sobre su fondo 9.1.
- `--borde-fuerte` actual sobre `--fondo` da 2.87 (menos de 3:1). Se oscurece porque los filtros pasan a ir sobre el fondo.

**Causas encontradas además del informe:**
- `.tabla td` también gana a `td.num`, por eso los números salen a la izquierda en todas las tablas.
- `.lista > li` (flex) gana a `.vacio`, por eso «Sin gastos» sale a la izquierda.
- Los `legend` están corridos 2 px y pegados al control por el padding del navegador.
- En móvil, el total de «Por persona» muestra bordes y fondos por celda.
- `#resultados`, `#conteo` y `.campo__error` vacíos dejan un `gap` fantasma.

## Dirección visual
- **Nivel 0, `.tarjeta--plana`:** sin caja, sobre el fondo. Para filtros y tablas de consulta; la envoltura de la tabla es la única caja.
- **Nivel 1, `.tarjeta`:** borde, sin sombra.
- **Nivel 2, `.tarjeta--foco`:** sombra media, una por pantalla.
- **Nivel 3:** diálogos y avisos.
- Reglas: refactoring-ui §2.1, §2.4, §6.2, §8.5; antipatrones 6 y 7; impeccable craft-floor («nested cards are always wrong»).

| Pantalla | Protagonista |
|---|---|
| Láser | formulario de sesión, con el papel cuadriculado al lado |
| Ventas | Nueva venta |
| Caja | Cierre de caja |
| Stock | tabla del catálogo |
| Ajustes | ninguna (mantenimiento) |

**Kalam:** se reduce a marca/login, resta (incluido «Escribe las dos lecturas», que está sobre el papel) y cierre. Los estados vacíos pasan a Inter **solo por CSS**. Motivo: `docs/PLAN.md` §8 lo define como sello, e impeccable «operate» desaconseja fuentes de display en la interfaz.

## Pasos

### 1. Tokens y base
- **Archivos:** `/home/user/Proyecto/css/tokens.css`, `/home/user/Proyecto/css/base.css` (modificar)
- **Depende de:** ninguno
- **Reglas:** design-system, color-system, refactoring-ui §1.5, §2.2.b, §6.2.1

**`tokens.css`: cambiar**
- `--borde-fuerte: #7d8aa5` (corregir su comentario de contraste) y `--anulado: #667085`.

**`tokens.css`: añadir**
```css
--sobre-tinta: #ffffff;
--tinta-850: #1b2b63;        /* hover en la barra */
--tinta-800: #22346f;        /* líneas sobre la barra */
--tinta-750: #3a4f8f;        /* bordes sobre la barra */
--tinta-500: #5a70b3;
--tinta-200: #c9d4f2;        /* texto secundario sobre tinta */
--marca: #ff8a80;            /* coral del logo */
--cuadricula-noche: #14214a; /* papel del login */
--borde-suave: #e6ebf5;      /* filas y esqueleto */
--superficie-2: #f8faff;     /* hover de fila, línea de venta */
--rojo-tinta: #7f1414;  --rojo-borde: #f1c0c0;
--ambar-tinta: #6b3403; --ambar-borde: #f3dc9c;
--verde-borde: #b9e5c7; --verde-vivo: #4ade80;
--gris-fondo: #eef0f4;  --gris-borde: #dde2ea;
--velo: rgb(13 24 56 / 0.5);
--t-2xs: 0.75rem;
--peso-medio: 600; --peso-fuerte: 700;
--sombra-media: 0 2px 4px rgb(13 24 56 / 0.06), 0 8px 24px rgb(13 24 56 / 0.09);
--alto-campo: 52px;
--z-pegado: 10; --z-barra: 30; --z-avisos: 60; --z-saltar: 100;
```
En `--foco`, usar `var(--sobre-tinta)`. Corregir el comentario «Fuente: MASTER.md»: mandan `CLAUDE.md` y este archivo.

**`base.css`**
- h1, h2 y h3 con los tokens de peso (700/600/600). `.skip` con `--z-saltar`.
- `legend { padding: 0; }`.
- Con `@media (min-width: 1100px)`: `html { scroll-padding-top: calc(var(--alto-barra) + 56px); }`, para que el encabezado pegado no tape el foco (WCAG 2.4.11).
- `::selection { background: var(--tinta-200); color: var(--tinta-950); }` y `caret-color: var(--tinta-700)` en campos (craft-floor, «browser surfaces»).

**Pruebas:** ninguna nueva.
**Hecho cuando:** existen los tokens y ninguna página cambia de estructura.

### 2. Componentes
- **Archivo:** `/home/user/Proyecto/css/componentes.css` (modificar)
- **Depende de:** 1

**2a. Limpieza**
- Sustituir todos los hex por tokens. `#fff` pasa a `--sobre-tinta` si es texto, o a `--tarjeta` si es superficie.
- Valores cercanos: `#dfe6fb`, `#d6e0fb` y `#b8c5ea` → `--tinta-200`; `#fbfcfe` → `--superficie-2`; `#f6f8fc` → `--tinta-50`; `#93a3c2` → `--texto-suave`; `#e9b4b4` → `--rojo-borde`.
- Única excepción: el `stroke` dentro del `data:` de `.selector`, que no admite variables (dejar comentario).
- Pesos: 500/550 → 400 o `--peso-medio` según el rol; 650 → `--peso-medio`; 750 → `--peso-fuerte`.
- z-index con tokens.

**2b. Tarjetas**
```css
.tarjeta { box-shadow: none; }              /* conserva borde */
.tarjeta--foco { border-color: transparent; box-shadow: var(--sombra-media); }
.tarjeta--plana { background: none; border: 0; border-radius: 0; padding: var(--e-2) 0 0; }
.tarjeta--plana h2 { font-size: var(--t-md); }
.tarjeta--papel { padding: 0; overflow: hidden; align-content: stretch; }
.tarjeta--papel .resta { border-radius: 0; }
@media (min-width: 900px) { .rejilla--2 > .tarjeta--papel { align-self: stretch; } }
@media (max-width: 899px) { .resta:has(.resta__vacia) { min-height: 180px; } }
```
`.tarjeta--papel` llena el hueco vacío junto al formulario de Láser.

**2c. Usuario visible en móvil** (accessibility; error de cuenta equivocada)

Quitar el `display: none` de nombre y rol por debajo de 1100 px y poner:
```css
.usuario { display: grid; grid-template-columns: minmax(0, 1fr) auto;
  grid-template-areas: "nombre salir" "rol salir"; column-gap: var(--e-3); row-gap: 0; line-height: 1.25; }
.usuario__nombre { grid-area: nombre; max-width: 12ch; text-align: right; align-self: end; }
.usuario__rol { grid-area: rol; border: 0; padding: 0; text-align: right; font-size: var(--t-2xs); }
.usuario .btn-salir { grid-area: salir; align-self: center; }
```
- `.marca { flex: none; }`.
- Quitar las mayúsculas del rol en todos los anchos.
- La barra debe seguir midiendo 56 px.

**2d. Botones y selección** (§2.8: selección no es lo mismo que acción)
- `.segmentos label:has(input:checked)` y `.rapidos .btn[aria-pressed="true"]`: fondo `--tinta-100`, texto `--tinta-900`, borde `--tinta-700` y `box-shadow: inset 0 0 0 1px var(--tinta-700)`. El borde grueso evita depender solo del color.
- La regla `:has(input:focus-visible)` debe ir **después** para no perder el foco.
- La pestaña de máquina activa **se queda en azul sólido**: equivocarse de máquina es un error de datos.
- `.lista .btn-icono { margin-right: calc(-1 * var(--e-3)); }`.

**2e. Formularios** (§3.6: más espacio entre grupos que dentro)
- `.entrada, .selector` con `min-height: var(--alto-campo)`, para que fecha y selector midan igual. `.entrada--chica` conserva 40 px.
- `.campo` y `fieldset` con `gap: var(--e-2)`; `fieldset > legend { margin-bottom: var(--e-2); }`; `.linea__controles legend { margin-bottom: 2px; }`.
- Quitar `min-height` de `.campo__error` y anular el `gap` de los elementos vacíos sin usar `display: none`, para que `role="alert"` siga en el árbol accesible:
```css
.campo__error:empty + *, .resultados:empty + *, #conteo:empty + * { margin-top: calc(-1 * var(--e-4)); }
```

**2f. KPI** (jerarquía; mayúsculas como tic de IA en frontend-design)
```css
.kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.kpis > .kpi:last-child:nth-child(odd) { grid-column: 1 / -1; }
@media (min-width: 700px) {
  .kpis--ancha { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
  .kpis--ancha > .kpi:last-child:nth-child(odd) { grid-column: auto; }
}
.kpi { align-content: start; border-color: transparent; }
.kpis--resumen { border-top: 1px solid var(--borde); padding-top: var(--e-4); gap: var(--e-4); }
.kpis--resumen .kpi { background: none; border: 0; border-radius: 0; padding: 0; }
.kpis--resumen .kpi__valor { font-size: var(--t-md); }
```
- `.kpi__etiqueta`: sin mayúsculas ni tracking, peso medio. Esto evita que «Tiempo cobrado» se parta.
- `.kpi--malo` mantiene su borde rojo. En Caja el cuaderno manda y los KPI quedan 2×2, sin huérfano.

**2g. Tablas**
```css
.tabla-envoltura { background: var(--tarjeta); }
.tabla-envoltura--foco { border-color: transparent; box-shadow: var(--sombra-media); }
.tabla th, .tabla td { border-bottom-color: var(--borde-suave); }
.tabla .num { text-align: right; }
.tabla td.principal { font-weight: var(--peso-medio); }
.tabla td.tenue { color: var(--texto-suave); }
.tabla td.vacio { display: table-cell; text-align: center; padding: var(--e-6) var(--e-4); }
.tabla td.vacio .mano { display: block; margin-bottom: var(--e-3); }
.lista > li.vacio { justify-content: center; }
.vacio .mano { font-family: var(--fuente); font-size: var(--t-base); font-weight: var(--peso-medio); color: var(--texto); }
@media (min-width: 1100px) {
  .tabla-envoltura { overflow: clip; }      /* clip no crea scroller: el sticky funciona */
  .tabla thead th { top: var(--alto-barra); z-index: var(--z-pegado); box-shadow: inset 0 -1px var(--borde); }
}
```
- `thead th`: sin mayúsculas ni tracking, peso medio. Por debajo de 1100 px se mantiene `overflow-x: auto`.
- `.tabla--catalogo .acciones .btn`: en puntero fino, sin borde ni fondo. «Compra» en `--tinta-700` y «Editar» en `--texto-suave`; el fondo aparece al pasar el cursor y el foco se ve siempre. En móvil «Compra» conserva borde `--borde` para que se note que se toca (§2.8, §8.5).

**2h. Tablas como tarjetas, hasta 680 px**

La etiqueta va **encima** del valor, en columnas iguales. Sustituir lo que choque dentro del bloque actual:
```css
.tabla--tarjetas tr { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--e-2) var(--e-3); }
.tabla--catalogo tr { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.tabla--tarjetas td { overflow-wrap: anywhere; align-self: end; }
.tabla--tarjetas td[data-etiqueta]::before { display: block; font-size: var(--t-xs); line-height: 1.3; font-weight: 400; }
.tabla--tarjetas td.principal { order: -1; }
.tabla--tarjetas td[data-etiqueta="Correo:"] { grid-column: 1 / -1; }
.tabla--tarjetas td.vacio { display: block; grid-column: 1 / -1; text-align: center; }
.tabla--tarjetas .grupo td.num { text-align: right; }
.tabla--tarjetas .insignia { white-space: normal; border-radius: var(--radio-s); }
.tabla--tarjetas tfoot tr { background: var(--tinta-50); border-top: 2px solid var(--borde); border-bottom: 0; }
.tabla--tarjetas tfoot td { border: 0; background: none; }
.tabla--tarjetas tbody tr:last-child { border-bottom: 0; }
```
Comprobar que `td.num` siga a la izquierda en móvil: `.tabla--tarjetas td.num` ya gana por especificidad.

**2i. Cuaderno, cabecera y login**
- `.cuaderno__fila { align-items: baseline; }`. En móvil, `.cuaderno` con padding `var(--e-4) var(--e-3)` y `gap: var(--e-2)` en las filas, para que «Efectivo en caja» quepa en una línea a 390 px.
- `@media (max-width: 899px)`: `.encabezado__acciones .btn--fantasma { font-size: var(--t-sm); padding: 0 var(--e-2); }`. Los dos CSV comparten fila (unos 336 de 358 px) y siguen midiendo 44 px.
- Login: `.acceso` con cuadrícula del cuaderno (dos `linear-gradient` de 1 px con `--cuadricula-noche`, 24 px) sobre `--tinta-950`.
- `.acceso__marca h1` con `border-bottom: 3px solid var(--marca)` y padding lateral `--e-3`: la raya de la suma. Tarjeta sin borde y con `--sombra-alta`. Es la única audacia nueva y sale del propio cuaderno (frontend-design).

**Pruebas:** las e2e existentes, sin modificarlas.
**Hecho cuando:** `grep -nE '#[0-9a-fA-F]{3,8}\b' css/base.css css/componentes.css` solo muestra ids de selectores como `#conteo`, y el sticky funciona a 1280 px.

### 3. Clases y precarga en el HTML
- **Archivos:** `/home/user/Proyecto/index.html`, `/home/user/Proyecto/pages/laser.html`, `ventas.html`, `stock.html`, `caja.html`, `ajustes.html` (modificar)
- **Depende de:** 1 para los nombres. Puede ir en paralelo con 2 y 4.

| Página | Cambio |
|---|---|
| Las 6 | Tras el preload de Inter y **fuera** de `<!-- precargas -->`: `<link rel="preload" href="(../)fuentes/kalam-700-latin-v18.woff2" as="font" type="font/woff2" crossorigin>` |
| index | `<p class="suave" style=…>` pasa a `<p class="campo__ayuda">` |
| laser | `#form-sesion` + `tarjeta--foco`; sección de `#resta` + `tarjeta--papel`; `#kpis` + `kpis--ancha` |
| ventas | `#form-venta` + `tarjeta--foco` |
| stock | catálogo y `#zona-compras` + `tarjeta--plana`; `#tabla` + `tabla--catalogo`; su envoltura + `tabla-envoltura--foco` |
| caja | Filtros, `#zona-personas`, Materiales y Láser por máquina + `tarjeta--plana`; Cierre + `tarjeta--foco`; `#kpis` + `kpis--resumen`; `#btn-pdf` pasa a `btn--secundario`; los dos CSV a `btn--fantasma` |
| ajustes | `#zona-maquinas` y `#zona-usuarios` + `tarjeta--plana`; «+ Máquina» y «+ Usuario» a `btn--secundario` |

- No mover elementos ni tocar ids, textos o aria-labels.
- La precarga cuesta unos 22 KB y evita el salto de letra de la marca. `scripts/precargas.mjs` solo reescribe su bloque y `armar-dist.mjs` versiona `href="…fuentes/…"`.
- **Reglas:** §2.8 (una acción primaria), core-web-vitals.
- **Pruebas:** «Precargas» y «Publicación» ya lo cubren.
- **Hecho cuando:** `npm run precargas` dice «sin cambios» en las 6 páginas.

### 4. Atenuar ceros y guiones en Stock
- **Archivo:** `/home/user/Proyecto/js/stock.js`, `dibujarTabla()` (modificar)
- **Depende de:** ninguno
- **Qué hacer:** añadir solo la clase `tenue` a las celdas sin dato. CSS no puede detectar «0» ni «—».
  - Media: `` `num${p.precio_media === null ? ' tenue' : ''}` ``
  - Stock: `tenue` si `Number(p.stock) === 0 && !esBajo(p)`
  - Costo: `tenue` si `costo === null`
  - Margen: `tenue` si `margen === null`
- No cambiar textos, orden ni número de columnas.
- **Regla:** §2.4, bajar lo que compite en vez de subir lo importante.
- **Pruebas:** las de Stock existentes.
- **Hecho cuando:** Panka 1.5 (con stock 9) destaca sobre las filas sin movimiento.

### 5. Documentación y verificación
- **Archivo:** `/home/user/Proyecto/docs/PLAN.md` §8 (modificar)
- **Depende de:** 2, 3 y 4
- **Qué hacer:** decir que Kalam va en marca/login, resta y cierre; añadir una línea con los niveles de tarjeta y que `css/tokens.css` manda sobre `MASTER.md`.
- **Comandos, en este orden:**
  1. `npm run precargas`
  2. `E2E_CAPTURAS=/tmp/claude-0/s/115240233800/scratchpad/despues npm run test:e2e`
  3. `npm run test:db`
  4. `npm run build`
  5. `npm run medir`, comparado con el valor anterior
- **Comprobar en navegador lo que las pruebas no ven:**
  - Sticky en Stock a 1280 px con la página bajada.
  - Anchos 360, 768, 1024 y 1440.
  - Foco por teclado en segmentos y acciones de tabla.
  - Error visible en login y en Láser.
  - Estados vacíos: filtro de Stock sin resultados, Caja en un rango sin datos.
  - Láser con una máquina que no mide tiempo perdido (3 KPI).

## Criterios de aceptación
- `test:e2e` y `test:db` en verde, **sin modificar pruebas**; `build` correcto.
- Una sola tarjeta con sombra media por pantalla (ninguna en Ajustes) y ninguna tabla con caja dentro de otra caja.
- Números a la derecha y vacíos centrados en escritorio.
- Encabezado de Stock pegado bajo la barra a partir de 1100 px.
- A 390 px: nombre y rol visibles; exportar ocupa 2 filas como máximo; KPI de una misma fila con igual altura; etiquetas sin partir; «Efectivo en caja» en una línea.
- Login sin hueco entre contraseña y botón; el error sigue anunciándose.
- Sin hex sueltos (salvo la excepción), sin fuentes ni recursos externos.
- Texto con contraste de 4.5:1 y bordes de campos de 3:1; objetivos de 44 px en pantalla táctil.
- El revisor pasa la rúbrica de refactoring-ui (`13-audit-rubric.md`) sin P0, comparando «antes» y «después».

## Riesgos
- **`overflow: clip` puede cortar una tabla ancha:** revisar Stock y Caja con datos largos a 1100 px. Si no caben, subir el corte a 1200.
- **Tres columnas de Stock en móvil (unos 100 px cada una):** «−3 · faltan compras» y el margen con porcentaje pueden partirse. Los montos `S/ x.xx` no deben hacerlo. Si falla, volver a 2 columnas en `.tabla--catalogo`.
- **Al aparecer un error, el botón baja unos 35 px:** se acepta porque solo ocurre tras enviar.
- **`:empty + *` con margen negativo:** depende de `gap: var(--e-4)` en el contenedor. No cambiar ese gap por separado.
- **Altura de los campos (52 px):** revisar `.campos--2`, que la prueba mide.
- **Archivos ajenos:** `git status` ya muestra 3 `.pyc` modificados en `.claude/skills/ui-ux-pro-max/scripts/__pycache__/`. Probablemente vienen del buscador que ejecutó el explorador. No incluirlos en el commit.

## Seguridad
- No hay entradas, permisos ni secretos nuevos; RLS no se toca.
- En `stock.js` solo cambia `class`, con valores fijos. Mantener `el()`/`textContent`, nada de `innerHTML`.
- Nombre y rol en móvil usan los mismos nodos y datos que ya se pintan en escritorio.
- Confirmar que no se añade ninguna URL externa.

## Preguntas para el usuario
Ninguna bloquea el trabajo.
