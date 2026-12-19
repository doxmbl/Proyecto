# Cómo extraer la gema

## Las cinco fuentes

Genera una candidata de cada fuente. Cada candidata es una frase con un objeto o lugar real.

1. **Oficio:** ¿qué artesano o profesión trabaja con algo parecido al tema? (encuadernador,
   cartógrafo, panadero, relojero, sastre, vidriero, tatuador, apicultor, luthier).
2. **Lugar:** ¿dónde ocurre el tema en su versión más intensa? (mercado de madrugada, cabina de
   avión, laboratorio, cancha de barrio, biblioteca antigua, cocina de restaurante).
3. **Época:** ¿qué momento histórico o estético le da un giro? (imprenta de tipos móviles,
   señalética de los años 60, arcade de los 80, códice prehispánico, art déco).
4. **Fenómeno natural:** ¿qué proceso de la naturaleza se parece a lo que hace el producto?
   (marea, germinación, cristalización, eclipse, enjambre, erosión, bioluminiscencia).
5. **Objeto del público:** ¿qué cosa tiene en la mano o en el bolsillo la persona que lo usa?
   (ticket, entrada de concierto, cuaderno de colegio, caja de herramientas, carta coleccionable).

## Filtros

Descarta una candidata si:

- Aparece en la bitácora (misma gema o mismo par fuente+objeto).
- Es la primera imagen que daría un buscador de imágenes del tema (un carrito para una tienda,
  una bombilla para ideas, un cerebro para IA).
- No produce al menos tres materiales concretos (color, forma, movimiento).
- Choca con una restricción real (marca, accesibilidad, público).

Elige la que pase los filtros y dé más materiales. En empate, la más sorprendente que el
usuario pueda entender sin explicación.

## Toque local

Si el proyecto tiene un lugar o cultura (por ejemplo Perú), considera fuentes de ahí: textiles,
mercados, oficios, paisajes, tipografías de carteles chicha, cerámica, comida. Úsalas con
respeto: sin caricaturas ni símbolos sagrados como decoración.

## Formato de la bitácora (`~/.claude/orfebre/bitacora.md`)

```
## AAAA-MM-DD · <proyecto>
- Gema: <frase>
- Fuente: <oficio | lugar | época | fenómeno | objeto>
- Paleta: <nombres y hex>
- Tipografías: <carácter> + <lectura>
- Estructura: <retícula o composición principal>
- Movimiento: <curva o gesto>
- Sello: <detalle propio>
```
