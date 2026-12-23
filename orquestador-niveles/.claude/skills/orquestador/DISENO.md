# Guía de diseño del orquestador

El objetivo: que ningún proyecto salga genérico y que dos proyectos del mismo rubro no se
parezcan. Esta guía no da diseños hechos: da un **método** para inventar uno distinto cada vez.
La sigue sobre todo `opus-alto-diseno`; el planificador usa las secciones 0, 2 y 3 y su perfil de `PERFILES.md` para la
dirección inicial, y los programadores siguen la dirección que les pasen.

## 0. Qué manda

1. La marca o el estilo que dé el usuario (logo, colores, fuentes, referencias). Siempre gana.
2. El sistema de diseño que ya tenga el proyecto (tokens, componentes, `CLAUDE.md`, `design-system/`).
3. La dirección de arte que salga de esta guía.

Con marca o sistema propio, la guía aporta el método, la variedad dentro de esa marca, las reglas
de calidad y la lista anti-genérico.

## 1. Investigar el rubro (antes del brief)

Lo hace un agente barato (`haiku-medio`) cuando hay búsqueda web y el diseño es nuevo o un
rediseño. Límite: unas 5 búsquedas y 6 páginas leídas. Resultado, en 15 líneas como mucho:

- **Cómo se presentan** los negocios líderes y la competencia cercana de ese sub-nicho y lugar
  (2 a 4 ejemplos con su enlace).
- **Qué espera el público:** información que busca primero, cómo compra o reserva, desde qué equipo.
- **Convenciones** que conviene respetar (por ejemplo, precios visibles en recargas).
- **Clichés** que repiten casi todos.
- **Oportunidad:** qué haría que este se distinga.

Sirve para **diferenciarse, no para copiar**: nunca copies logos, imágenes, textos ni la identidad
de otro negocio. Si no hay búsqueda web, usa el perfil de `PERFILES.md` y dilo en el informe.

## 2. Brief de dirección de arte (obligatorio, antes de diseñar)

Escríbelo siempre, en pocas líneas, y ponlo en el informe:

- **Lo que dijo la investigación** (sección 1): convenciones del rubro que conviene respetar,
  clichés que todos repiten y la oportunidad para destacar.
- **Sub-nicho:** no "gaming" sino "tienda de recargas de Mobile Legends para Perú". Cuanto más
  concreto, menos genérico. Sácalo del contenido, el `README`, el `CLAUDE.md` y los textos.
- **Público:** quién, desde dónde (móvil, escritorio), con qué prisa.
- **Concepto:** una metáfora o escena en una línea ("salón arcade de 1989", "libro mayor de un
  contable", "harina y madrugada"). Todo lo demás sale de aquí.
- **Tono:** tres palabras.
- **Referencias del mundo real**, no de otras webs: objetos, lugares, oficios, carteles,
  envases, uniformes, materiales del concepto.
- **Firma:** un solo detalle visual memorable que salga del concepto (un recorte, una textura,
  una cifra gigante, un borde, un sello, un subrayado). Una, no cinco.

**Tres direcciones.** Antes de elegir, escribe tres conceptos que se contradigan entre sí (por
ejemplo uno sobrio, uno atrevido y uno inesperado) con su línea de concepto y sus ejes de la
sección 3. Elige la más fuerte para el negocio y di por qué en una línea. Si el coordinador te dice
que el usuario puede elegir, devuelve las tres y espera.

## 3. Ejes de variedad (elige cada uno a propósito)

Cada diseño fija un valor en cada eje y lo anota en el registro (sección 5):

| Eje | Opciones (no son las únicas) |
|---|---|
| Composición | editorial de revista · bento (bloques de tamaños distintos) · pantalla partida · asimétrica · a sangre con imagen · póster tipográfico · terminal o consola · catálogo en rejilla · narrativa por capítulos · tablero o mapa · collage |
| Estrategia de color | monocromo con un acento · análogo · complementario dividido · neutro cálido con acento vivo · oscuro con acento luminoso · duotono · color pleno por secciones · pastel con tinta fuerte |
| Tipografía | ver el banco de la sección 6; elige una pareja que no esté en las últimas entradas del registro |
| Forma | recta y afilada · redondeada · orgánica · mixta con una forma firma (pastilla, recorte diagonal, esquina cortada) |
| Imagen y textura | foto real a sangre · foto recortada · duotono · ilustración plana · ilustración a mano · grano o ruido · papel · píxel · solo tipografía · diagramas · 3D ligero (sección 9) |
| Movimiento | ninguno · sobrio (fundidos cortos) · mecánico (desplazamientos rectos) · elástico (rebote leve) · solo al pasar el cursor |
| Densidad | aireada · media · densa (paneles y catálogos) |
| Gráficas | mínimas · editoriales (con anotaciones) · técnicas (rejilla y monoespaciada) · lúdicas (formas redondeadas y color) |
| Modo | claro · oscuro · mixto por secciones |

## 4. Paleta generativa (se inventa para cada proyecto)

No copies una paleta guardada: las de `PERFILES.md` son solo ejemplos de nivel.

1. **Matiz base** del concepto o la marca: el material, el lugar, el producto, la bandera del
   equipo, el color del juego. Escribe de dónde sale.
2. **Regla de armonía** del eje "Estrategia de color" (sección 3).
3. **Escala en OKLCH:** mismo matiz, luminosidad de 0,98 a 0,15 en 10 pasos; croma según el tono
   (bajo para sobrio, alto para energía). Neutros con el matiz del concepto y croma de 0,005 a 0,02.
4. **Roles:** fondo, superficie, texto, texto secundario, borde, acento, apoyo, sobre-acento,
   éxito, aviso, error. Proporción 60-30-10 (fondo, texto y superficies, acento).
5. **Comprueba el contraste** de cada pareja antes de usarla: texto normal 4,5:1, texto grande,
   iconos y bordes de controles 3:1. Por ejemplo con este script:

```python
def lum(h):
    h = h.lstrip('#'); c = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
def contraste(a, b):
    a, b = lum(a), lum(b); return (max(a, b) + 0.05) / (min(a, b) + 0.05)
print(round(contraste('#F6F1EA', '#1C1917'), 2))
```

6. **Distinta del registro:** el matiz del acento a más de 30° de los últimos 5 proyectos, salvo
   que la marca obligue.
7. **Modo oscuro** no es invertir: separa superficies por luminosidad, baja algo la saturación,
   nunca `#000000` ni blanco puro.

## 5. Registro anti-repetición

Lleva un registro de cada diseño en `.orquestador/diseno-registro.md` del proyecto, y si existe o
puedes crearlo, también en `~/.claude/orquestador/diseno-registro.md` para recordar entre proyectos.

- **Antes de diseñar**, lee las últimas 5 a 10 entradas.
- El diseño nuevo debe diferir de cada una de las últimas 5 en **al menos 4 ejes** de la sección 3,
  y no repetir la misma pareja tipográfica ni el mismo acento (±30°).
- **Al terminar**, añade una entrada:

```
## AAAA-MM-DD · <proyecto> · <sub-nicho>
Concepto: ...
Composición: ... | Color: ... (acento #......, fondo #......) | Tipos: ... + ...
Forma: ... | Imagen: ... | Movimiento: ... | Densidad: ... | Gráficas: ... | Modo: ...
Firma: ...
```

**Varias páginas o sitios en un mismo encargo** (por ejemplo diez webs gaming): antes de diseñar
ninguna, haz una tabla con una fila por página y una columna por eje, y repártelos para que no haya
dos filas iguales en más de 3 ejes. Cada página tiene su sub-nicho, su concepto y su firma.

## 6. Banco tipográfico

Dos familias por proyecto (titular con carácter + texto muy legible) y, si hace falta, una
monoespaciada para cifras o código. Si el proyecto ya tiene fuentes, úsalas. Si no, elige de aquí
(todas en Google Fonts), autoalojadas o con el método que ya use el proyecto, y dilo en el informe.

- **Serif editoriales:** Fraunces, Newsreader, Instrument Serif, Young Serif, Gloock,
  DM Serif Display, Libre Caslon Text, Cormorant Garamond, Bodoni Moda, Literata, Source Serif 4.
- **Grotescas para texto:** Instrument Sans, Manrope, Figtree, Schibsted Grotesk, Hanken Grotesk,
  Onest, Geist, Public Sans, Work Sans, Karla, Source Sans 3, IBM Plex Sans, DM Sans, Mulish.
- **Con carácter para titulares:** Bricolage Grotesque, Syne, Unbounded, Familjen Grotesk,
  Darker Grotesque, Archivo Black, Big Shoulders Display, Anton.
- **Condensadas:** Barlow Condensed, Archivo Narrow, Saira Condensed, Big Shoulders Text.
- **Técnicas o futuristas (solo titulares):** Chakra Petch, Oxanium, Rajdhani, Tomorrow, Exo 2.
- **Redondeadas y amables:** Nunito, Fredoka, Baloo 2, Lexend, Quicksand.
- **Monoespaciadas:** JetBrains Mono, IBM Plex Mono, Space Mono, DM Mono, Geist Mono.
- **Manuscritas (solo palabras sueltas):** Kalam, Caveat, Gochi Hand, Permanent Marker.
- **Píxel (solo logo o titular corto):** Press Start 2P, VT323, Silkscreen.

Reglas: escala modular de 1,25 o 1,333; texto de 16 a 18 px con interlineado 1,5 y 60 a 75
caracteres por línea; titulares con interlineado 1,05 a 1,2; cifras tabulares en precios, tablas y
gráficas. Nunca una tercera familia de adorno.

## 7. Calidad: simple pero con impacto

- **Un foco por pantalla.** Si todo destaca, nada destaca.
- **Contraste de escala:** titulares de 2,5 a 4 veces el texto.
- **Restricción:** un acento, dos familias, pocos radios y sombras.
- **Espacio** de una escala de base 4 u 8 (4, 8, 12, 16, 24, 32, 48, 64, 96, 128).
- **Rejilla** de 12 columnas en escritorio y 4 en móvil; rómpela a propósito una vez.
- **Ritmo:** alterna secciones densas y respiradas, anchas y estrechas.
- **Diseña primero a 360 px.**
- **Un botón primario por vista.** No todo es una tarjeta.
- **Estados completos:** carga (esqueleto), vacío (con una acción), error junto al campo, foco visible.
- **Texto real** del negocio. Nada de "Lorem ipsum" ni frases vacías.
- **Movimiento** de 150 a 300 ms con `ease-out`, solo para explicar cambios; respeta
  `prefers-reduced-motion`; nada en bucle.
- **Gráficas:** ver la sección 8.

## 8. Gráficas que heredan el diseño

Toda gráfica usa la dirección de arte del proyecto: su paleta, sus fuentes, su forma y su densidad.
No dejes los colores ni el estilo por defecto de la librería.

**Qué tipo usar:**

| Pregunta | Gráfica |
|---|---|
| Comparar categorías | barras (horizontales si los nombres son largos) |
| Composición por categoría | barras apiladas, o al 100 % si importa la proporción |
| Evolución en el tiempo | línea; área solo con una o dos series |
| Parte de un todo | barra apilada; dona solo con 2 a 4 partes y el total en el centro |
| Relación entre dos medidas | dispersión; burbujas si hay una tercera |
| Intensidad en dos dimensiones | mapa de calor (por ejemplo, día × hora) |
| Etapas con pérdida | embudo |
| Un número y su objetivo | cifra grande (KPI) con comparación; medidor solo si hay un objetivo claro |
| Tendencia dentro de una tabla o KPI | sparkline |
| Valores exactos para consultar | tabla, con cifras tabulares alineadas a la derecha |
| Datos por lugar | mapa coroplético con escala secuencial |

**Estilo:**

- **Colores derivados de la paleta del proyecto:** categórica (acento, apoyo y 3 a 5 tonos más del
  mismo sistema, separados en matiz y luminosidad), secuencial (un matiz de claro a oscuro) y
  divergente (dos matices con neutro en el centro). Contraste 3:1 de líneas y barras con el fondo.
- Gris para el contexto y el acento para el dato clave; el título dice la conclusión.
- Tipografía del proyecto; cifras tabulares; ejes y rejilla tenues o sin rejilla.
- Forma de la dirección: esquinas rectas o redondeadas como el resto del diseño.
- Etiqueta directa en lugar de leyenda cuando se pueda; barras desde cero; sin 3D ni sombras.
- Tooltip con el valor exacto, también accesible con teclado y táctil.
- Estados de carga (esqueleto con la forma de la gráfica), vacío (con explicación) y error.
- Responsive: en móvil menos marcas en los ejes, etiquetas que no se pisen, barras horizontales
  si no caben; nada de desplazamiento horizontal salvo en tablas.
- Modo oscuro con la versión oscura de la paleta, no la clara invertida.
- Accesible: no depender solo del color (etiquetas, marcadores o patrones) y un resumen en texto
  o tabla de los datos.
- Ligero: SVG propio o una librería pequeña (por ejemplo uPlot, Chart.js con solo lo necesario,
  o la que ya use el proyecto). Carga la librería solo en las páginas con gráficas.
- Si existe la skill `dataviz` en `.claude/skills/`, síguela además de esto.

## 9. Responsive y rendimiento

**En todos los equipos:**

- Diseña primero a 360 px y comprueba 360, 768, 1024, 1440 y 1920 px de ancho.
- Tipografía y espacios fluidos con `clamp()`; contenedores con `max-width`; nada que desborde.
- Zonas táctiles de al menos 44 × 44 px; nada que dependa solo de pasar el cursor.
- Imágenes y vídeos que se adaptan (`max-width: 100%`, `aspect-ratio`).
- Navegación que funciona con pulgar en móvil y con teclado en escritorio.

**Que cargue rápido:**

- Imágenes en **AVIF o WebP** con respaldo (`<picture>`), tamaños con `srcset` y `sizes`, y
  `width` y `height` siempre para que la página no salte al cargar.
- La imagen principal (la más grande visible al abrir) con `fetchpriority="high"` y sin lazy; el
  resto con `loading="lazy"` y `decoding="async"`.
- Fuentes autoalojadas en WOFF2, solo los pesos que se usan, `font-display: swap` y precarga de la
  fuente del titular.
- CSS crítico pequeño; JavaScript mínimo, como módulo y diferido; nada de librerías pesadas para
  cosas que hace el navegador (animar, validar, carruseles simples).
- Iconos como SVG en línea o un sprite, no una fuente de iconos entera.
- Comprime y minimiza lo que se sirve si el proyecto tiene paso de build.

**Metas** (si hay Lighthouse o Playwright disponibles, mídelo; si no, revísalo a mano):
LCP menor de 2,5 s, CLS menor de 0,1, INP menor de 200 ms, rendimiento 90 o más en móvil, y
página inicial de menos de 1 MB.

### 3D fluido (opcional)

Úsalo solo si sale del concepto y aporta algo: el producto que se puede girar, la pieza del
taller, el personaje o el objeto del juego, un mapa o una escena que explica. No como adorno.

- **De lo más ligero a lo más pesado:** primero CSS 3D (`perspective`, `transform`) y efectos de
  profundidad con capas; después un modelo con three.js o `<model-viewer>`; Spline solo si el
  proyecto ya lo usa o el usuario lo pide.
- **Nunca bloquea la página:** el contenido principal y la imagen principal cargan antes; el 3D se
  carga después, al acercarse a la pantalla, con una imagen estática del mismo encuadre mientras tanto.
- **Modelos glTF/GLB** comprimidos (Draco o Meshopt) y texturas en KTX2 o WebP; menos de 1 a 2 MB
  por escena.
- **60 fps:** limita `devicePixelRatio` a 2 (1,5 en móvil), pocas luces, sin sombras en tiempo real
  si no hacen falta, y pausa el render cuando no se ve o la pestaña está oculta.
- **Respaldo:** imagen estática en equipos modestos, sin WebGL, con ahorro de datos o con
  `prefers-reduced-motion`. Nada esencial puede quedar solo dentro del 3D.
- **Accesible:** descripción en texto de lo que muestra, controles con teclado si se puede girar.
- **Con la dirección de arte:** colores, luz y materiales de la paleta del proyecto.
- Las metas de rendimiento de arriba siguen valiendo con el 3D incluido.

## 10. Extras que siempre suman (y no pesan)

- **Accesibilidad básica:** HTML semántico, un `h1` por página, `lang` correcto, `alt` útiles,
  etiquetas en formularios, foco visible, saltar al contenido, `prefers-reduced-motion`.
- **SEO y vista previa al compartir:** `title` y `meta description` propios por página,
  Open Graph y tarjeta de redes con imagen de 1200 × 630, `favicon` y `apple-touch-icon`, URL
  canónica, datos estructurados si aplica (negocio local, producto, evento).
- **Tokens de diseño** en variables CSS en un solo sitio; modo oscuro con
  `prefers-color-scheme` cambiando solo esas variables, si encaja con la dirección.
- **Textos de interfaz claros:** botones con verbo ("Recargar ahora"), errores que dicen cómo
  arreglarlo, estados vacíos con una acción.
- **Textos que suenan a persona** (si no hay skill `humanizer`, o además de ella en español):
  di la cosa directamente; nada de "no solo X, sino Y", tríos forzados, frases de cierre
  dramáticas, guiones largos por todas partes, adjetivos inflados ("revolucionario",
  "increíble"), palabras comodín ("potenciar", "soluciones", "experiencia única"), emojis de adorno
  ni negritas de decoración; frases cortas con sujeto y verbo; el vocabulario del negocio y de su
  público; mayúscula solo al inicio de títulos y botones.
- **Formularios amables:** `autocomplete` e `inputmode` correctos, validación al salir del campo,
  no borrar lo escrito si hay un error.
- **Página 404** con el mismo diseño y un camino de vuelta.
- **Impresión** limpia si la página tiene datos que se imprimen (facturas, reportes).

## 11. Perfiles por negocio

Están en `PERFILES.md`, junto a esta guía: tono base, sub-nichos con conceptos distintos, qué
evitar y una paleta de ejemplo por rubro (salud, comida, moda, tecnología, paneles y ERP,
finanzas, educación, gaming, belleza, construcción, artesanía, plantas, libros y otros). Lee
**solo** el perfil que toque. Son puntos de partida, no respuestas: no copies su paleta tal cual.

## 12. Lista anti-genérico

Si tu diseño tiene algo de esto, cámbialo salvo que la marca del usuario lo pida:

- Repetir composición, pareja tipográfica o acento de las últimas entradas del registro.
- Copiar tal cual la paleta de ejemplo de un perfil.
- Degradado morado-azul o morado-rosa por defecto.
- Hero centrado con titular, subtítulo, dos botones y una captura flotando, sin idea propia.
- Rejilla de tres tarjetas idénticas con icono arriba, repetida en cada sección.
- Emojis como iconos, o iconos de familias y grosores mezclados.
- Inter, Roboto, Arial o la fuente del sistema en todo sin haberlo decidido.
- Sombras grandes y difusas, radios enormes o glassmorphism en todo.
- Blobs, ondas y formas 3D abstractas de relleno que no salen del concepto; ilustraciones de stock de "gente con portátil".
- Texto gris claro sobre blanco con poco contraste.
- Todo centrado; todas las secciones con la misma altura y estructura.
- Frases vacías: "Potencia tu negocio", "Soluciones innovadoras", "Bienvenido a nuestra web".
- Blanco y negro puros, o modo oscuro `#000000` con blanco puro.
- Animaciones de entrada en cada bloque al hacer scroll.

## 13. Antes de entregar

- [ ] Se investigó el rubro (o se dijo que no hubo búsqueda web).
- [ ] El brief tiene sub-nicho, concepto, tono, referencias y firma, y el diseño se nota que sale de ahí.
- [ ] Se escribieron tres direcciones y se eligió una con su motivo.
- [ ] Difiere en al menos 4 ejes de cada una de las últimas 5 entradas del registro.
- [ ] Paleta nueva con contraste comprobado; un solo acento; dos familias tipográficas.
- [ ] Un foco claro por pantalla; se ve bien a 360 px y en escritorio; foco visible con teclado.
- [ ] Estados de carga, vacío y error resueltos; textos reales.
- [ ] Nada de la lista anti-genérico.
- [ ] Gráficas con la paleta, las fuentes y la forma del proyecto, y con sus estados.
- [ ] Probado a 360, 768, 1024, 1440 y 1920 px; zonas táctiles de 44 px.
- [ ] Imágenes AVIF o WebP con tamaños, `width` y `height`; principal con prioridad, resto lazy.
- [ ] Si hay 3D: sale del concepto, carga después, tiene respaldo estático y no rompe las metas.
- [ ] Fuentes WOFF2 con `swap`; JavaScript mínimo; metas de LCP, CLS e INP medidas o revisadas.
- [ ] Extras de la sección 10 resueltos (accesibilidad, SEO y vista previa, tokens, textos).
- [ ] Entrada añadida al registro.

