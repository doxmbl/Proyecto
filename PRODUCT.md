# PRODUCT.md

## Product

**Taller Láser**: sistema interno para un taller de corte láser que también vende planchas de material (MDF, balsa,
cedro, acrílico, panka, maqueta, foam, liner…). Reemplaza el cuaderno donde cada día se anotan las lecturas del
contador de las máquinas, los materiales vendidos, los pagos por Yape y los gastos para cuadrar la caja.

## Users

- **Dueño (admin)**: registra compras, fija precios y tarifas, agrega máquinas y usuarios, y revisa cuánto vendió cada
  persona y cuánto efectivo debe haber en caja.
- **Vendedores u operadores**: varias personas, cada una con su login. Usan el celular junto a la máquina o el
  mostrador para registrar sesiones láser y ventas. Solo ven lo suyo.

## Jobs

1. Cobrar una sesión láser: restar dos lecturas del contador (H:MM), por minuto y por máquina, guardarla y seguir
   con la siguiente sin volver a escribir la lectura.
2. Anotar una venta de materiales tan rápido como en el cuaderno: "2 Panka 1.5", "½ Liner 1", con precio de lista
   editable, método de pago y monto pagado.
3. Cerrar el día: láser + materiales − Yape, Plin, etc. − gastos = efectivo en caja, y ver por persona.
4. Controlar el stock: compras con fecha, cantidad y precio de compra; stock actual; margen.
5. Ver el tiempo perdido de cada máquina (huecos entre sesiones, meta orientativa de 20 min).

## Terminology

- Lectura: valor del contador de horas de la máquina, en `H:MM`.
- Sesión: un trabajo láser cobrado (lectura inicial → final).
- Hueco / tiempo perdido: minutos del contador entre una sesión y la siguiente.
- Plancha entera / media plancha: presentaciones de venta. Media = 0.5 de stock.
- Moneda: soles (S/). Métodos de pago: efectivo, Yape, Plin, transferencia, tarjeta.

## Constraints

- Interfaz en español (Perú). Fecha de negocio en `America/Lima`.
- Uso principal en celular (mobile first) y también en PC.
- Plan gratuito de Supabase. La seguridad depende de RLS: cada vendedor solo puede ver sus propias ventas.
- Los precios de la lista inicial son precios de venta. Las medidas son propias de cada material y no se normalizan.

## Brand commitments

- La "resta a mano" (tinta azul y roja, letra Kalam) de la calculadora original es el sello visual a conservar.

## Platform

web

## Stack

HTML + CSS propio + JavaScript vanilla (módulos ES), Supabase, despliegue estático en Vercel. Decidido en `CLAUDE.md`.

## Open decisions

- Qué es el bloque de 120.00 del cuaderno (servicio, descuento o gasto).
- Si "Ydo" y "Mery" son personas o máquinas.
- Precio de media plancha: mitad automática o precio propio por producto.
