# Plan del sistema: Taller láser (horas de máquina + control de stock)

Sistema web para un taller de corte láser con venta de materiales. Tiene dos módulos principales y un panel del día:

1. **Horas láser por máquina.** Sale de la calculadora `calculadora-horas-laser.html`: restar dos lecturas del contador
   (horas:minutos), cobrar por minuto, **guardar cada sesión**, seguir con la siguiente y ver el **total del día** y el
   **tiempo perdido** (normalmente unos 20 min).
2. **Control de stock de materiales.** Sale de la tabla de la imagen (MDF, balsa, cedro, acrílico, etc.): espesor, medida,
   **fecha de compra, cantidad, precio de compra, precio de venta**, stock actual y un **buscador**.
3. **Panel del día y reportes.** Cuánto se cobró, cuánto tiempo se trabajó y se perdió por máquina, qué material se está
   acabando y cuánto se vendió.

Stack (según `CLAUDE.md`): HTML + CSS propio + JavaScript vanilla con módulos ES, Supabase (base de datos, login,
RLS) y despliegue estático en Vercel.

---

## 1. Módulo de horas láser

### Cómo funciona en la pantalla

- **Pestañas por máquina** arriba (por ejemplo "Láser 1", "Láser 2"), cada una con su tarifa por minuto.
- Se mantiene la calculadora actual: lectura inicial, lectura final y la **resta "a mano"** con préstamo de 1 hora,
  más los minutos y el monto en S/.
- Campos opcionales por sesión: cliente o descripción del trabajo, y método de pago (efectivo, Yape, Plin…).
- Botón **"Guardar sesión"**. Al guardar:
  - la sesión queda registrada con fecha, hora, máquina, lecturas, minutos, tarifa y monto;
  - el formulario se limpia y la **lectura inicial de la próxima sesión se rellena sola con la lectura final anterior**
    de esa máquina. Así se sigue sin volver a escribir el contador.
- Debajo, la **lista de sesiones de hoy** de esa máquina, con opción de corregir o anular una sesión (solo el admin).

### Tiempo perdido (cálculo automático)

El contador de la máquina avanza también con las pruebas, los errores, la calibración, etc. El sistema lo calcula solo,
por máquina y por día:

```
minutos del contador = lectura final de la última sesión − lectura inicial de la primera sesión
minutos cobrados     = suma de los minutos de las sesiones guardadas
minutos perdidos     = minutos del contador − minutos cobrados
```

- Cada hueco entre una sesión y la siguiente (final anterior → inicial nueva) se muestra como **tiempo perdido**, y se
  le puede poner un motivo opcional: prueba, error de corte, calibración u otro.
- Cada máquina tiene una **tolerancia diaria configurable (por defecto 20 min)**. Si el día la supera, el panel lo marca
  en rojo.
- También se puede registrar a mano un tiempo perdido que no sale del contador.

### Historial

- Filtros por fecha o rango y por máquina. Totales: minutos cobrados, minutos perdidos y S/ cobrado.
- Exportar a CSV (Excel).

---

## 2. Módulo de stock de materiales

### Productos (catálogo)

Cada fila de la imagen es un **producto** = material + espesor + medida:

| Campo | Ejemplo | Nota |
|---|---|---|
| Material | MDF, Balsa, Acrílico, Panka… | Agrupa la tabla, como en la imagen |
| Espesor | `3`, `1.5`, `DELGADO`, `175 GR`, `1/2 pulg` | Texto, porque hay valores que no son números, más un número opcional para ordenar |
| Medida | `120x80`, `1600x800` | Normalizada en minúsculas y sin puntos |
| Precio de venta | S/ 20.00 | Precio actual |
| Stock mínimo | 3 | Para la alerta de "se está acabando" |
| Activo | sí/no | Para ocultarlo sin borrar su historial |

La primera carga se hace con **los ~60 productos de la imagen** (un archivo SQL de datos iniciales), después de
corregir lo que parecen erratas (ver preguntas al final).

### Compras (entradas)

- Fecha de compra, producto, **cantidad**, **precio de compra unitario**, proveedor y notas.
- Cada compra suma al stock y queda en el historial de precios de compra del producto.

### Ventas y salidas

- Fecha, producto, cantidad, **precio de venta unitario** (sale del catálogo pero se puede cambiar) y tipo:
  **venta**, **uso en trabajo láser** o **merma**.
- Cada salida resta del stock.

### Lo que calcula el sistema

- **Stock actual** = compras − salidas.
- **Costo promedio** de compra y **margen** (precio de venta − costo promedio, en S/ y en %).
- Alerta cuando el stock baja del mínimo.

### Buscador

- Una caja de búsqueda que filtra mientras escribes, sin distinguir mayúsculas ni tildes, y entiende varias palabras:
  `mdf 3`, `acrilico 92x60`, `panka 1.5`.
- Filtros por material y por "solo con poco stock".
- El catálogo es pequeño (cientos de filas), así que se carga una vez y se filtra en el navegador, al instante.

---

## 3. Panel del día

- Por máquina: minutos cobrados, minutos perdidos (en rojo si pasan la tolerancia) y S/ cobrado.
- Total del día en láser, y total de ventas de materiales del día.
- Lista de materiales con poco stock.
- Selector de fecha para ver cualquier día anterior.

---

## 4. Base de datos en Supabase

Todas las tablas con **RLS activada** y políticas explícitas. Cada cambio va en un archivo de `supabase/migrations/`.

```
perfiles          id (= auth.users.id), nombre, rol ('admin' | 'operador')
maquinas          id, nombre, tarifa_minuto, tolerancia_perdida_min (20), activa, orden
sesiones_laser    id, maquina_id, fecha, lectura_inicial_min, lectura_final_min,
                  minutos (calculado), tarifa_minuto, monto (calculado),
                  cliente, metodo_pago, notas, anulada, creado_por, creado_en
tiempos_perdidos  id, maquina_id, fecha, minutos, motivo, notas, creado_por   (registro manual / motivos)
productos         id, material, espesor, espesor_orden, medida, precio_venta,
                  stock_minimo, activo     (único: material + espesor + medida)
compras           id, producto_id, fecha, cantidad, costo_unitario, proveedor, notas, creado_por
salidas           id, producto_id, fecha, cantidad, precio_unitario, tipo, notas, creado_por
```

Decisiones técnicas:

- **Las lecturas se guardan como minutos totales** (enteros: `horas*60 + min`) y se muestran como `H:MM`. Así no hay
  errores de redondeo y la resta es exacta.
- `minutos` y `monto` son **columnas calculadas** en la base, con la regla `lectura_final >= lectura_inicial`.
- La tarifa se **copia en cada sesión**, para que un cambio de tarifa no altere las sesiones ya cobradas.
- El dinero va en `numeric(10,2)`, nunca en `float`.
- Vistas `v_stock` (stock, costo promedio, margen) y `v_resumen_dia` (por máquina y fecha) con
  `security_invoker = true`, para que respeten RLS.
- Las sesiones no se borran: se **anulan**, para no perder el rastro.

### Permisos (RLS)

| Acción | Operador | Admin |
|---|---|---|
| Ver máquinas, productos, stock, sesiones | ✅ | ✅ |
| Guardar sesiones, compras y salidas | ✅ | ✅ |
| Corregir o anular sesiones, compras y salidas | ❌ | ✅ |
| Cambiar precios, tarifas, máquinas y productos | ❌ | ✅ |

Solo usuarios con login pueden ver algo. Nadie anónimo lee ni escribe datos.

---

## 5. ¿Alcanza el plan gratuito de Supabase?

**Sí, de sobra para este uso.** Límites del plan Free, que hay que verificar siempre en
[supabase.com/pricing](https://supabase.com/pricing) porque cambian:

| Recurso | Free | Uso estimado del taller |
|---|---|---|
| Base de datos | 500 MB por proyecto | ~120 sesiones/día + ~50 movimientos/día ≈ **20–40 MB por año** → más de 10 años |
| Usuarios activos (MAU) | 50 000 / mes | 1–5 personas |
| Tráfico de salida (egress) | 5 GB / mes | Respuestas JSON pequeñas: unos pocos MB al mes |
| Almacenamiento de archivos | 1 GB | Solo si se suben fotos de productos (comprimidas) |
| Proyectos activos | 2 | 1 |

Las dos limitaciones reales del plan Free:

1. **El proyecto se pausa tras 1 semana sin actividad.** Con uso diario no pasa. Si cierran por vacaciones se reactiva
   desde el panel de Supabase y los datos no se pierden.
2. **No tiene copias de seguridad automáticas descargables.** Solución: botón **"Exportar todo (CSV)"** en el sistema y
   la costumbre de una copia semanal. Opcionalmente, más adelante, una copia automática.

**Cuándo pasar a Pro:** si necesitan copias diarias automáticas, que nunca se pause, o guardar muchas fotos o archivos.

---

## 6. Estructura de archivos

```
index.html                 login (redirige al panel si ya hay sesión)
pages/
  panel.html               resumen del día
  laser.html               calculadora + guardar sesiones (pestañas por máquina)
  laser-historial.html     historial y reportes de horas
  stock.html               catálogo + buscador + stock actual
  producto.html            detalle: compras, salidas, costo promedio, margen
  compras.html             registrar compra
  salidas.html             registrar venta / uso / merma
  ajustes.html             máquinas, tarifas, tolerancia, usuarios (solo admin)
css/
  tokens.css               colores, tipografía, espacios (fuente única de diseño)
  base.css                 reset, tipografía, formularios, foco visible
  componentes.css          botones, tarjetas, tablas, pestañas, avisos
js/
  config.js                URL del proyecto + anon key (públicas)
  supabase.js              cliente único de Supabase
  auth.js                  login, logout, proteger páginas, rol del usuario
  ui.js                    formato H:MM, S/, fechas, avisos, helpers DOM seguros (sin innerHTML)
  laser.js  historial.js  stock.js  producto.js  compras.js  salidas.js  panel.js  ajustes.js
  csv.js                   exportar a CSV
supabase/
  migrations/
    0001_perfiles_y_roles.sql
    0002_maquinas_y_sesiones.sql
    0003_productos_compras_salidas.sql
    0004_vistas.sql
  seed/
    productos_iniciales.sql   (datos de la imagen)
docs/
  PLAN.md                  este documento
```

---

## 7. Diseño

Dirección propuesta por **ui-ux-pro-max** (`--design-system`), ajustada a la calculadora que ya tienes:

- **Patrón:** app interna con navegación (barra lateral en escritorio y barra inferior en celular), barra de búsqueda
  y filtros, tira de indicadores y tabla de datos. Priorizar lectura rápida, no marketing.
- **Estilo:** "dashboard de datos" limpio, fondo claro y tarjetas blancas, como tu calculadora.
- **Colores:** azul tinta como principal (`#1E40AF`, casi el `#1d3fb0` de tu HTML), rojo para errores, préstamos y
  tiempo perdido (`#C62828`), ámbar para alertas de stock (`#D97706`) y verde para lo cobrado.
- **Tipografía:** Inter para la interfaz, con números tabulares para que las cifras se alineen. **Kalam solo para la
  "resta a mano"** de la calculadora, que es el sello del sistema.
- **Mobile first:** se usa desde el celular junto a la máquina. Botones grandes (mínimo 44 px) y teclado numérico en
  los campos de lectura.
- Accesible: contraste 4.5:1, foco visible, etiquetas en todos los campos, `aria-live` en los resultados y
  `prefers-reduced-motion` respetado.

---

## 8. Fases de trabajo y skills que se usan en cada una

| Fase | Qué se hace | Skills |
|---|---|---|
| **0. Preparación** | Crear el proyecto en Supabase (lo haces tú, te guío). Estructura de carpetas, `config.js`, `supabase.js`. Contexto del producto y sistema de diseño: `css/tokens.css` | **ui-ux-pro-max** (`--design-system --persist` → `design-system/…/MASTER.md`), **impeccable** `init` (PRODUCT.md) y `shape` (planificar la UX de cada pantalla) |
| **1. Login y esqueleto** | Migración de perfiles y roles, login, protección de páginas, navegación y layout base | **impeccable** (nuevo trabajo con el sistema de diseño), **web-design-guidelines** sobre el login y el layout |
| **2. Horas láser** ⭐ | Migración de máquinas y sesiones, `laser.html` con pestañas, guardar sesión, autocompletar la lectura siguiente, tiempo perdido, lista del día | **impeccable** `shape` → construir → `harden` (errores, casos raros, sin conexión), `clarify` (textos y mensajes en español) |
| **3. Catálogo y buscador** | Migración de productos, carga de los datos de la imagen, `stock.html` con buscador y filtros | **ui-ux-pro-max** (patrones de tabla y búsqueda), **impeccable** `layout` y `adapt` (tabla en celular) |
| **4. Compras y salidas** | Migración de compras y salidas, vista de stock, costo promedio, margen, alertas de stock mínimo, detalle del producto | **impeccable** `harden` y `clarify` |
| **5. Panel e historial** | `panel.html`, `laser-historial.html`, filtros por fecha, exportar CSV, copia de seguridad | **dataviz** (si se agregan gráficos de horas por día), **impeccable** `critique` |
| **6. Revisión y publicación** | Auditoría completa, seguridad de RLS, pulido final, publicar en Vercel (vista previa → producción) | **impeccable** `audit` + `polish`, **web-design-guidelines** sobre todas las páginas, **security-review** (RLS y claves), **deploy-to-vercel** |

Se entrega por fases. **La fase 2 (horas láser) va primero** después del esqueleto, porque es lo que se usa todos los
días. Al final de cada fase el sistema queda usable y se sube a la rama de trabajo.

---

## 9. Preguntas para cerrar antes de programar

1. En la imagen, la columna **"COSTO"**: ¿es lo que **tú pagas** al proveedor o lo que **cobras** al cliente?
2. ¿Cuántas **máquinas** hay, cómo se llaman y **cada una tiene su propia tarifa** por minuto, o todas cobran S/ 1.00?
3. Los **20 minutos perdidos**: ¿son los huecos del contador entre trabajos (pruebas, errores), o un tiempo fijo
   (calentamiento, limpieza)? El plan asume lo primero, con una tolerancia de 20 min.
4. ¿Quiénes usarán el sistema? ¿Solo tú, o también operadores con permisos limitados?
5. Posibles erratas de la imagen: Balsa `30X91`, `30X92`, `30X93`; MDF `120X81`; Cedro `20X81` y `10X81`. ¿Todas son
   `30X90`, `120X80`, `20X80` y `10X80`? La Cartulina no tiene espesor ni precio: ¿cuáles son?
6. ¿Venden solo **planchas enteras** o también **pedazos o cortes** (medias planchas, por cm²)?
7. ¿Quieren registrar **cliente** y **método de pago** (efectivo, Yape, Plin, transferencia) en las sesiones láser y
   en las ventas?
