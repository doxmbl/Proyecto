# Plan del sistema: Taller láser (horas de máquina, ventas, stock y caja)

Sistema web para un taller de corte láser que además vende planchas de material. Reemplaza el **cuaderno del día**:

```
Láser      3236:43 − 3234:07 = 156.00      (lecturas del contador por máquina o persona)
           Ydo  1264:21 − 1259:42 = 279.00
           Mery  933:44 −  929:56 = 228.00
Materiales 2 Panka 1.5 … ½ Liner 1 … 6 Maquetas 1.5 …   = 442.00
Total                                                    1,709.00
− Yape                                                     246.50
− otros (120.00) y gastos (bolsa rosa 3.00)
= Efectivo en caja                                        ≈ 1,340
```

Stack (según `CLAUDE.md`): HTML + CSS propio + JavaScript vanilla con módulos ES, Supabase (base de datos, login y
RLS) y despliegue estático en Vercel.

## Decisiones tomadas con el dueño

| Tema | Decisión |
|---|---|
| Precios de la lista (imagen) | Son **precios de venta**. Los precios de compra todavía no existen: se irán registrando con cada compra |
| Máquinas | No hay lista fija: el admin **agrega las máquinas desde el sistema** cuando quiera (nombre, tarifa, tolerancia) |
| Tiempo perdido | Son los **huecos entre sesiones** (sacar cuentas, preparar el siguiente proceso). Los 20 min son una **meta orientativa** que se puede cambiar por máquina |
| Usuarios | **Varios usuarios** con login propio. Cada venta y sesión queda a nombre de quien la registró |
| Privacidad | Cada vendedor ve **solo lo suyo**. El **admin** (dueño) ve todo y el reporte de cada persona |
| Medidas | Son **medidas propias de cada material** (no se corrigen). Se guardan tal cual y el admin puede editarlas |
| Presentación | Se vende **plancha entera** y **media plancha** (con su propio precio). La media plancha resta 0.5 del stock |
| Pagos | Se registra **cuánto pagó** el cliente y **cómo**: efectivo, Yape, Plin, transferencia o tarjeta. Si paga menos que el total, queda "por cobrar" |
| Reportes | **Por persona**: cuánto vendió en láser y en materiales, y qué materiales vendió |

---

## 1. Horas láser (`pages/laser.html`)

- **Pestañas por máquina**, creadas por el admin. Cada una tiene su tarifa por minuto (por defecto S/ 1.00).
- Se mantiene la calculadora original: lectura inicial, lectura final y la **resta "a mano"** con préstamo de 1 hora,
  más los minutos y el monto.
- Campos de la sesión: cliente (opcional), **método de pago** y **monto pagado** (por defecto, el total).
- **Guardar sesión**: queda a nombre del usuario con fecha y hora. El formulario se limpia y la **lectura inicial de la
  siguiente se rellena sola** con la última lectura final de esa máquina.
- Lista de las sesiones del día con los **huecos** entre una y otra ("hueco de 12 min").
- **Tiempo perdido del día** por máquina = (última lectura final − primera lectura inicial) − minutos cobrados.
  Se marca en rojo si pasa la meta (20 min por defecto). Es **opcional**: una máquina puede no medirlo
  (`meta_perdida_min` vacío, migración 0008) y entonces no se muestran los huecos ni la meta.
- Solo el admin puede **anular** una sesión. Las sesiones no se borran.

## 2. Ventas de materiales (`pages/ventas.html`)

Pensado para anotar tan rápido como en el cuaderno:

1. Escribir en el **buscador** (`panka 1.5`, `liner 1`, `maqueta`) y tocar el producto.
2. La línea se agrega con **cantidad**, **Entera / Media** y el **precio** de la lista (se puede cambiar para un
   descuento o redondeo).
3. Línea de **otro concepto** con texto y monto libres, para servicios o cosas fuera de la lista.
4. Cliente (opcional), **método de pago** y **monto pagado** → **Guardar venta**.

Debajo, las ventas del día del usuario (el admin ve todas y puede anular).

## 3. Stock (`pages/stock.html`)

- Catálogo con **material, espesor, medida, precio de entera, precio de media y stock actual**, con buscador
  instantáneo (sin tildes ni mayúsculas, varias palabras) y filtro "poco stock".
- **Stock actual** = compras − planchas vendidas (entera = 1, media = 0.5) ± ajustes.
- Solo el admin:
  - **Registrar compra**: fecha, cantidad, **precio de compra unitario**, proveedor y cómo pagó.
  - Ve el **costo promedio** y el **margen** de cada producto.
  - Agrega o edita productos y precios.
  - Registra **ajustes** de stock: uso en un trabajo, merma o conteo físico.
- Carga inicial: los productos de la lista que mandaste.

## 4. Caja y reportes (`pages/caja.html`)

Con un rango de fechas que por defecto es **hoy**:

- **Cierre del día dibujado como el cuaderno**: láser + materiales = total, menos lo cobrado por Yape, Plin, etc.,
  menos gastos en efectivo = **efectivo que debe haber en caja**.
- **Gastos del día**: concepto, monto y método (por ejemplo "Bolsa rosa · S/ 3.00 · efectivo").
- Totales por **método de pago** y monto **por cobrar**.
- **Por persona** (el admin ve a todos y un vendedor solo a sí mismo): láser S/, minutos, materiales S/, total.
- **Materiales vendidos por persona**: producto, enteras, medias y S/.
- **Láser por máquina**: minutos cobrados, minutos perdidos frente a la meta, y S/.
- Exportar a CSV.
- **Reportes en PDF**: cierre de caja, láser por máquina (cada sesión), ventas de materiales y gastos, todo en un
  archivo o un archivo por sección y por máquina. Desde Láser, «PDF del día» de la máquina elegida.

## 5. Ajustes (`pages/ajustes.html`, solo admin)

- **Máquinas**: agregar, renombrar, tarifa, meta de tiempo perdido (o no medirlo), corregir la última lectura, activar o
  desactivar, y borrar las que no tienen sesiones (con sesiones solo se desactivan, para no perder el historial).
- **Usuarios**: nombre, rol (admin o vendedor), activo. Los usuarios se crean en Supabase → Authentication → Add user;
  el **primer usuario que se crea queda como admin** automáticamente.

---

## 6. Base de datos en Supabase

RLS activada en **todas** las tablas. Archivos en `supabase/migrations/`.

```
perfiles        id (= auth.users), nombre, rol (admin|vendedor), activo
maquinas        id, nombre, tarifa_minuto, meta_perdida_min (20, vacío = no se mide), ultima_lectura_min, activa, orden
sesiones_laser  id, maquina_id, fecha, lectura_inicial_min, lectura_final_min, minutos*, tarifa_minuto, monto*,
                monto_pagado, metodo_pago, cliente, notas, vendedor_id, anulada
productos       id, material, espesor, espesor_orden, medida, precio_venta, precio_media, stock_minimo, activo
compras         id, producto_id, fecha, cantidad, costo_unitario, total*, proveedor, metodo_pago, notas, creado_por
ventas          id, fecha, vendedor_id, cliente, total, monto_pagado, metodo_pago, notas, anulada
venta_items     id, venta_id, producto_id (o vacío si es otro concepto), concepto, presentacion (entera|media|unidad),
                cantidad, precio_unitario, subtotal*, planchas*
ajustes_stock   id, producto_id, fecha, cantidad (±), motivo (uso|merma|conteo), notas, creado_por
gastos          id, fecha, concepto, monto, metodo_pago, creado_por
                                                                        * = columna calculada en la base
```

- Lecturas en **minutos totales** (enteros) y se muestran como `H:MM`. El dinero va en `numeric(10,2)`.
- La tarifa y el precio se **copian** en cada sesión o venta: cambiar un precio no altera lo ya vendido.
- Una venta con varias líneas se guarda **de una sola vez** con la función `registrar_venta()`.
- Funciones de reporte (`resumen_laser`, `reporte_ingresos`, `reporte_productos`, `stock_productos`) que hacen los
  totales en la base y respetan quién puede ver qué.
- Fecha de negocio en hora de Perú (`America/Lima`).

### Permisos (RLS)

| Acción | Vendedor | Admin |
|---|---|---|
| Ver máquinas, productos, precios de venta, stock | ✅ | ✅ |
| Registrar sesiones láser, ventas y gastos (a su nombre) | ✅ | ✅ |
| Ver sesiones, ventas y gastos | solo los suyos | todos |
| Anular o corregir sesiones, ventas y gastos | ❌ | ✅ |
| Compras, costos, márgenes y ajustes de stock | ❌ | ✅ |
| Máquinas, productos, precios y usuarios | ❌ | ✅ |

---

## 7. ¿Alcanza el plan gratuito de Supabase?

**Sí, de sobra.** Verificar siempre en [supabase.com/pricing](https://supabase.com/pricing).

| Recurso | Free | Uso estimado del taller |
|---|---|---|
| Base de datos | 500 MB | ≈ 20–40 MB por año → más de 10 años |
| Usuarios activos | 50 000 / mes | 2–10 personas |
| Tráfico (egress) | 5 GB / mes | Unos pocos MB al mes |
| Archivos | 1 GB | No se usan (sin fotos por ahora) |

Limitaciones reales: el proyecto **se pausa tras 7 días sin uso** (con uso diario no pasa; si ocurre se reactiva sin
perder datos) y **no tiene copias de seguridad descargables**, así que se agrega exportación a CSV y la costumbre de
una copia semanal.

---

## 8. Diseño

Sistema persistido por **ui-ux-pro-max** en `design-system/taller-laser/MASTER.md`, ajustado al cuaderno:

- App interna con navegación fija: barra superior en escritorio y **barra inferior en el celular**, que es donde
  se usa junto a la máquina.
- Tinta azul (`#1E40AF`) como color principal y del encabezado, rojo para errores, préstamos y tiempo perdido, ámbar
  para el stock bajo y verde para lo cobrado. Fondo ligeramente azulado y tarjetas blancas.
- Inter con números tabulares para la interfaz. **Kalam** ("letra a mano") como **sello del sistema**: solo en la
  marca y el ingreso, en la resta del láser y en el cierre de caja, dibujados como en el cuaderno.
- Niveles: sección plana (filtros y tablas), tarjeta con borde y **una sola** tarjeta con sombra media por pantalla
  (ninguna en Ajustes). Los tokens de `css/tokens.css` mandan sobre `design-system/taller-laser/MASTER.md`.
- Accesible: contraste 4.5:1, foco visible, etiquetas en todos los campos, `aria-live` en resultados y botones de
  44 px o más.

## 9. Fases y skills

| Fase | Contenido | Skills |
|---|---|---|
| 0 | Plan, PRODUCT.md, sistema de diseño, tokens | **ui-ux-pro-max** (`--design-system --persist`), **impeccable** (`init` → PRODUCT.md) |
| 1 | Migraciones + semilla, probadas en Postgres local | **security-review** (RLS) |
| 2 | Base del frontend: login, layout, navegación | **impeccable**, **web-design-guidelines** |
| 3 | Láser, ventas, stock, caja, ajustes | **impeccable** (`harden`, `clarify`, `adapt`) |
| 4 | Revisión: detector de impeccable, guías web, capturas en celular y escritorio | **impeccable** `audit` / `polish`, **web-design-guidelines** |
| 5 | Conectar el Supabase real y publicar | **deploy-to-vercel** |

## 10. Preguntas abiertas

1. En el cuaderno, el bloque de **120.00** (`x0.7 = 7.00`, `x0.05 = 24.00`, "… 20.00"), ¿qué es? ¿Un servicio
   (impresión, corte por cm), un descuento o un gasto? Por ahora se registra como "otro concepto" o como gasto.
2. ¿"Ydo" y "Mery" son **personas** o **nombres de máquinas**?
3. El precio de la **media plancha**: ¿siempre es la mitad o tiene su propio precio? El sistema propone la mitad y se
   puede cambiar por producto.
