# Plan · Web de Lotus Rose

**Objetivo:** web estática en `/home/user/proyecto/lotus-rose/`: un valle que va del amanecer a la noche en 5 secciones, completa sin 3D y mejorada con three.js.
**Tamaño: L** (proyecto nuevo, 3D, terceros, unos 40 archivos). Se ejecuta de principio a fin, sin consultas.
**Dirección:** `.orquestador/direccion-lotus-rose.md` (se cita como DIR). "Cambios de Opus alto" (DIR-C1 a C8) manda. No se repite aquí: cada programador lee las secciones citadas en su paso.

## Supuestos y datos comprobados

- **Brief incompleto en el contexto del planificador:** falta el tramo central (de 3A a 8). El coordinador pasa el brief entero a cada programador y, si contradice este plan en algo no decidido por DIR, gana el brief.
- three 0.188.0 en esm.sh son dos archivos, `three.mjs` (94 KB gzip) y `build/three.core.mjs` (106 KB gzip), más `GLTFLoader.mjs` (14 KB). Se enlazan con rutas relativas: guardando la misma estructura no hay que editarlos ni usar import map. **No existe `three.module.min.js`** en esta versión.
- Fuentes latinas en WOFF2: Italiana 10 KB y Figtree variable 20 KB. Caben en los 60 KB sin recortar.
- Chromium de `/opt/pw-browsers/chromium` abre WebGL2 por software (SwiftShader). Sirve para ver y contar, **no para medir fps**.
- Sin salida de red a `dev.twitch.tv`, `developers.tiktok.com` ni `unpkg.com`. Los reproductores se prueban simulados; lo real queda como "no probado".
- `contenido.js` es un script clásico (`window.CONTENIDO = {...}`), no un módulo: así un error de escritura llega a `window.onerror` con su número de línea.
- Las pruebas viven fuera de la carpeta publicada. No se hace commit salvo que el usuario lo pida.

## 1. Árbol de archivos final

```
lotus-rose/
  index.html               HTML semántico, 5 <section>, meta y Open Graph fijos, <noscript>
  404.html                 mismo cielo, enlace de vuelta
  contenido.js             ÚNICO archivo que edita ella
  _headers                 CSP, caché, nosniff (Cloudflare Pages)
  robots.txt
  LEEME.md                 publicar, editar desde el celular, EN VIVO, caballo
  LICENCIAS.md             recurso, autor, licencia, enlace
  css/
    tokens.css             paleta, tipos, espacios, foco
    base.css               reset, fuentes, velo, hebra, botón pétalo, menú
    secciones.css          composición de A a E
    movimiento.css         animaciones y sus versiones reducidas
  js/
    aviso.js               clásico, antes de contenido.js: captura errores de escritura
    principal.js           módulo de entrada; orquesta todo
    datos.js               valida y normaliza CONTENIDO; decide qué se oculta
    dom.js                 crear nodos con textContent; validar URL https
    dia.js                 tabla de 13 paradas, OKLab, tiempo t por sección
    estado.js              movimiento reducido, pausa, calidad, visibilidad, viento
    menu.js
    secciones/ lago.js  donadores.js  videos.js  directo.js  redes.js
    plataformas.js         URL de reproductor por plataforma (funciones puras)
    horario.js             zonas horarias con Intl
    rangos.js              rango por monto y flores SVG
    habilidad.js           efecto de 700 ms
    musica.js              Web Audio; se importa al activarla
    animales.js            toques de adorno
    caballo/
      trazos.js            datos: mancha + 19 trazos por pose (compartidos SVG y 3D)
      silueta.js           versión SVG
      recorrido.js         posición, pose y velocidad según t y scroll
    3d/
      motor.js             renderer, bucle, calidad, un clima + vecino
      comun.js             materiales pintados, pétalos instanciados, viento
      lago.js  cerezos.js  glicinas.js  colinas.js  arbol.js
      caballo.js           cintas y cuerpo en una malla
      caballo-glb.js       carga opcional del modelo
  arte/                    a/ b/ c/ d/ e/ (SVG o WebP por planos), iconos.svg
  fuentes/                 italiana.woff2, figtree.woff2
  imagenes/                compartir.jpg (1200x630), favicon.svg, apple-touch-icon.png
  modelos/                 LEEME.txt (aquí irá caballo.glb)
  vendor/three-0.188.0/    three.mjs, build/three.core.mjs, examples/jsm/loaders/GLTFLoader.mjs, LICENSE
pruebas/lotus-rose/        (en la raíz del repo, NO se publica)
  servidor.mjs             estático con node:http que aplica _headers
  playwright.config.mjs    executablePath, 360/768/1440, trace off
  datos/                   variantes de contenido.js
  *.spec.mjs               una por fase; capturas/ (ignorada en git)
```

## 2. Fases

Regla de cierre de cada fase: pasan sus pruebas **y las de las fases anteriores**, revisión de código en bucle, y nadie empieza la siguiente con la anterior a medias.

### Fase 1 · contenido.js, estructura y 5 secciones con capa base

**1.1 Cimientos** · sonnet-medio · depende de: ninguno
- Archivos: `index.html`, `404.html`, `robots.txt`, `_headers`, `css/tokens.css`, `css/base.css`, `fuentes/`, `vendor/`, `LICENCIAS.md`, `pruebas/lotus-rose/servidor.mjs`, `playwright.config.mjs`.
- Orden de carga: `aviso.js` (clásico), `contenido.js` (clásico), `principal.js` (módulo). El HTML trae ya el `h1`, los títulos de sección y el paisaje: con JS apagado o roto la página sigue siendo presentable (degradado largo de DIR 6).
- Descargar three de `https://esm.sh/three@0.188.0/es2022/...` respetando la estructura. Nada carga de un CDN en producción. Licencias: three MIT, fuentes OFL.
- Tokens de DIR 3. `svh` siempre con `vh` antes. Foco de doble anillo. Botón pétalo con contorno `#6B4A78` (DIR-C7).
- `_headers`: CSP `default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `img-src 'self' data: https:`, `object-src 'none'`, `base-uri 'self'`, `frame-src` solo con TikTok, Twitch, Kick y YouTube; `nosniff`; `Referrer-Policy: strict-origin-when-cross-origin`; `contenido.js` con `no-cache` para que los cambios se vean enseguida; `vendor/` y `fuentes/` con caché larga. Sin `frame-ancestors` estricto que rompa vistas previas.
- Hecho cuando: abre sin errores de consola ni de CSP; ninguna petición sale del propio dominio.

**1.2 contenido.js y validación** · sonnet-alto · depende de: 1.1
- Archivos: `contenido.js`, `js/aviso.js`, `js/datos.js`, `js/dom.js`, `js/rangos.js`, variantes en `pruebas/.../datos/`.
- Bloques, cada uno con instrucciones en español y un ejemplo para copiar: `perfil`, `seguidores` (cifra, meta, hitos), `directo` (`enVivo: false` **en las primeras líneas**, plataforma, usuario, enlace), `horario`, `videos`, `rangos`, `donadores`, `moneda`, `redes`, `musica`, `caballo3D: false`.
- `aviso.js`: si falla `contenido.js`, franja visible: "Hay un error de escritura en contenido.js, cerca de la línea N. Revisa esa línea y la de arriba: suele faltar una coma o una comilla". Usar solo el número de línea; el texto del navegador varía. El resto de la página sigue visible.
- `datos.js`: dato ausente o vacío oculta su parte; dato mal escrito (monto con letras, URL no válida, zona horaria inexistente) también, y queda listado en lenguaje sencillo al abrir `?revisar=1`. Esto se explica al inicio de `contenido.js`.
- Valores que empiezan por `EJEMPLO`: se muestran con esa palabra; sus enlaces no navegan. Nunca llevan a cuentas de terceros.
- `dom.js`: solo `textContent` y nodos; enlaces solo `https:`, con `rel="noopener noreferrer"`.
- Hecho cuando: una variante con coma borrada muestra la línea correcta (±1); `<img src=x onerror=...>` en un mensaje aparece como texto; `javascript:` se descarta.

**1.3 Hora del día** · sonnet-alto · depende de: 1.1
- Archivos: `js/dia.js`, `js/estado.js`, `js/principal.js`.
- Tabla de 13 paradas de DIR 6 en un solo sitio, usada por CSS y 3D. Mezcla OKLab y salida `rgb()`. `t` por sección, recalculado con `ResizeObserver` (B crece con "Ver más"). Un único escuchador de scroll con `requestAnimationFrame`.
- Vados de 40-60 svh; **D-E de 100 svh como mínimo y sin texto** (DIR-C5).
- `estado.js` reúne movimiento reducido, "Pausar movimiento" (se recuerda en `localStorage` con `try/catch`), pestaña oculta y viento.
- Hecho cuando: recorriendo la página en 200 pasos, ningún color del cielo salta más de ΔE OK 0,05 entre pasos; los valores en las paradas coinciden con la tabla.

**1.4 Silueta del caballo en reposo** · sonnet-alto · depende de: 1.1 · en paralelo con 1.2 y 1.3
- Archivos: `js/caballo/trazos.js`, `js/caballo/silueta.js`.
- DIR 5 + C2: mancha de cuerpo cerrada perla con sombra lila, 19 trazos como formas rellenas de grosor variable, doble tono, crin en 7 mechones (4 y sin pestañas por debajo de 160 px). Estilizado, no realista. Definir ya el formato de datos: mismo número de puntos por trazo en todas las poses.
- Construir en este orden: esqueleto con articulaciones en su sitio, mancha, trazos, ojo. Capturar en cada etapa.
- **Puerta de calidad:** render a 120 y 400 px sobre el cielo de A, B y E. Lo juzga `opus-alto-diseno` mirando la imagen: caballo reconocible en un segundo, cuello en S, cuatro patas creíbles, nada de alambre ni juguete. Máximo 3 redibujos; no se anima nada hasta aprobarla.

**1.5 Arte y composición de las 5 secciones** · sonnet-alto · depende de: 1.3, 1.4
- Archivos: `css/secciones.css`, `css/movimiento.css`, `arte/`. Un programador por clima en paralelo si cada uno toca solo `arte/<letra>/` y un bloque marcado de CSS que integra uno solo.
- Tres planos por clima (DIR 4), velo con la forma de cada lugar (C4: 82 % bajo las letras, máximo 55 % del alto), hebra por detrás del velo. SVG con volumen: 3 tonos por forma, bordes irregulares; WebP con `convert` si un SVG pasa de 60 KB. Árboles por ramas y racimos, nunca copas-bola.
- Hecho cuando: cinco miniaturas de 64 px en gris se distinguen (DIR 7); A ≤ 200 KB y B-E ≤ 120 KB cada una, cargadas al acercarse; sin scroll horizontal a 360.

**1.6 Contenido de las secciones y menú** · sonnet-alto · depende de: 1.2, 1.5
- Archivos: `js/secciones/*`, `js/plataformas.js`, `js/horario.js`, `js/menu.js`, `arte/iconos.svg`.
- **A:** `h1` legible desde el primer pintado (mínimo 48 px), reflejo decorativo con `aria-hidden`, frase, seguidores con cifras tabulares, tallo de nivel (cifra y meta escritas), botón al directo.
- **B:** top 3 en tocones en columna escalonada, con 1.º, 2.º y 3.º; resto en farolitos de 12 en 12 con "Ver más farolitos"; 0 donadores = tres capullos e invitación. Empates: orden del archivo. Mensaje largo se abre entero en el velo.
- **C:** carrusel con anterior, siguiente, teclado y "2 de 3". Póster propio; iframe de TikTok (`https://www.tiktok.com/player/v1/ID`) solo al tocar. El ID se saca de `/video/ID`. **Los enlaces cortos `vm.tiktok.com` y `vt.tiktok.com`, que son los que copia la app, no contienen el ID** y el navegador no puede resolverlos: póster con "Ver en TikTok". Explicarlo en `contenido.js` y decir cómo obtener el largo. Sin videos se oculta el carrusel, no el clima.
- **D:** ver tabla. Horario apilado: "Tu hora" y luego "Hora de Lotus", con `Intl` y zona `America/Lima`; contemplar que cambie el día al convertir.
- **E:** redes como luciérnagas con icono y nombre, zona fija ≥ 56 px, y agradecimiento.
- Menú: un botón con las cinco secciones, música y "Pausar movimiento"; cierra con Escape y devuelve el foco. "EN VIVO" solo si hay directo.

| Plataforma | En la página | Si no se puede |
|---|---|---|
| Kick | `player.kick.com/USUARIO`, al tocar | póster + "Ver el directo" |
| Twitch | `player.twitch.tv` con `channel` y `parent=location.hostname`, solo si el marco llega al tamaño mínimo (tomar 400x300) | póster + enlace (caso normal a 360 px) |
| YouTube | `youtube-nocookie.com/embed/ID` si pega el enlace del video en directo | póster + enlace al canal; no usar `live_stream?channel=`, no documentado |
| Facebook, TikTok | nunca | siempre póster + enlace |

- Nada tapa un reproductor (C6). Todo iframe lleva `title` y `allow` mínimo, y a los 8 s ofrece el enlace directo por si no cargó.
- Hecho cuando: pasan las pruebas 1 a 12 de la sección 4 **sin haber cargado three**; primera carga < 500 KB comprimidos.

### Fase 2 · Lago completo en 3D (referencia de calidad)

**2.1 Motor** · sonnet-alto · depende de: fase 1
- Archivos: `js/3d/motor.js`, `js/3d/comun.js`.
- Se importa con `import()` tras `load` y un momento libre, y solo si hay WebGL2, no hay ahorro de datos ni movimiento reducido. Lienzo fijo detrás del contenido, `aria-hidden`, sin capturar el scroll táctil.
- Contrato de cada clima: `crear()`, `actualizar(t, dt, viento)`, `calidad(nivel)`, `destruir()`. Activo el clima visible y el vecino solo durante el vado.
- Densidad ≤ 1,5; ≤ 60 llamadas de dibujo. Bajo 40 fps durante 2 s: baja densidad, pétalos, reflejo y, al final, base. No vuelve a subir sola. Se detiene al ocultar la pestaña y con "Pausar movimiento". Maneja `webglcontextlost` volviendo a la base.
- Parámetro `?calidad=alta|baja|base` que fija el nivel. Es imprescindible para probar: por software los fps siempre serían bajos.
- La base se retira con un fundido de 400 ms **tras** el primer fotograma bueno, con el mismo encuadre.

**2.2 Lago** · sonnet-alto · depende de: 2.1
- Archivo: `js/3d/lago.js`. DIR 4-A: agua con shader propio (franjas pintadas y ondas al tocar), reflejo con textura invertida, loto central de siete pétalos curvados que se abre, neblina en láminas, sauce por la izquierda, luciérnagas mates que se apagan.
- La hebra escribe el nombre en unos 2,4 s; el `h1` y el botón funcionan antes.
- La sombra del sauce bajo el nombre es **fija**: perla sobre `#4A3566` da 9,89, pero sobre el agua de t = 0,10 baja a 2,69.
- Hecho cuando: captura con 3D y sin 3D comparten composición; `renderer.info` ≤ 60 llamadas; tras 10 entradas y salidas no crecen geometrías ni texturas; `opus-alto-diseno` lo aprueba como nivel para los demás.

### Fase 3 · El caballo y su recorrido

**3.1 Poses y recorrido (SVG)** · sonnet-alto · depende de: fase 2
- Archivos: `js/caballo/trazos.js`, `silueta.js`, `recorrido.js`.
- Poses paso, tumbado y galope (8 dibujos), derivadas de la de reposo; ≤ 60 KB en total. Cada una pasa la puerta de 1.4. Si el galope no convence tras 3 intentos, se usa paso acelerado con salto y se avisa.
- Velocidad del scroll suavizada 400 ms: quieto, reposo; lento, paso; rápido, galope. Con scroll hacia arriba se da la vuelta. Umbrales con histéresis para que no parpadee entre poses.
- Carril de DIR 5: por detrás del velo y nunca sobre texto. Alto máximo 34 % en A y al tumbarse en E, 22 % en el resto. Sin hueco, sale de cuadro.

**3.2 Caballo 3D y puerta para el GLB** · sonnet-alto · depende de: 3.1
- Archivos: `js/3d/caballo.js`, `js/3d/caballo-glb.js`, `modelos/LEEME.txt`.
- Cuerpo y cintas en una malla y un material, sin luces dinámicas; mismas poses interpoladas; estela de 6 a 10 pétalos.
- `caballo3D: true` importa `GLTFLoader` y `modelos/caballo.glb` (ruta relativa al sitio). Contrato C3: < 1 MB, animaciones `reposo`, `paso`, `galope`, `tumbado`, sin compresión Draco (no hay decodificador). Si falta el archivo, una animación o pasan 10 s, sigue la silueta.
- Con `false` **no se hace ninguna petición**. No usar `Horse.glb` de three.js.
- Hecho cuando: de A a E no hay saltos de pose, no tapa letras en 20 posiciones por ancho, y con el interruptor apagado no hay 404.

### Fase 4 · Los otros cuatro climas en 3D

Cuatro pasos **en paralelo**, un archivo cada uno, todos sonnet-alto y dependientes de la fase 3. `comun.js` queda congelado: lo que falte lo añade el integrador (4.5).

- **4.1 `cerezos.js`:** rama diagonal, faroles con péndulo, pétalos instanciados; al tocar un farol, se aclara por dentro y suelta 8-12 pétalos.
- **4.2 `glicinas.js`:** cinco arcos de racimos instanciados que se abren al avanzar, dos haces de luz con textura, salida clara, caballo a contraluz.
- **4.3 `colinas.js`:** cuatro perfiles, pasto que termina en el borde del reproductor, nubes en láminas, un único flamboyán rojo. En directo: sol a la altura del reproductor, hebra encendida y pétalos rojos en todos los climas (tres en el lago).
- **4.4 `arbol.js`:** tronco de hebras trenzadas, copa de siete lóbulos (el loto invertido), luz que sube por las raíces, aurora de rosa loto, agua que refleja.
- **4.5 Integración:** vados, suelo que se cubre de pétalos en vez de mezclar verde con lila, y pétalos que cambian de especie.
- Hecho cuando: cada clima cumple el presupuesto de 2.2; prueba de miniaturas en gris también con 3D; los vados no muestran corte ni destello; `opus-alto-diseno` los compara lado a lado con el lago.

### Fase 5 · Animalitos, toques gamer, música y rendimiento

- **5.1 Toques gamer** · sonnet-medio · `js/habilidad.js`, `js/rangos.js`, tallo de nivel: anillo de cinco pétalos en 700 ms sin retrasar la acción; cinco flores de rango distinguibles por silueta y nombre. Nada de nombres, sonidos o iconos de los juegos.
- **5.2 Animalitos** · sonnet-alto · `js/animales.js`, `arte/`: los de la tabla de DIR 7, máximo dos especies por clima, mismo trazo que el caballo. Son adorno: `aria-hidden`, fuera del tabulador. Si uno queda torpe, se quita: pocos y buenos.
- **5.3 Música** · sonnet-medio · `js/musica.js`: apagada siempre al entrar, módulo importado al activarla, Web Audio, fundido de 1 s, se pausa al ocultar la pestaña y al abrir un reproductor. Botón con `aria-pressed`.
- **5.4 Rendimiento e imagen para compartir** · sonnet-alto · depende de 5.1-5.3: medir y ajustar metas; `compartir.jpg` de una captura del lago (< 300 KB).
- **5.5 Entrega** · sonnet-medio · depende de 5.4 · `LEEME.md`, `LICENCIAS.md`, registro de diseño: GitHub y Cloudflare Pages paso a paso (**directorio raíz `lotus-rose`**, sin comando de compilación); editar `contenido.js` y encender o apagar "EN VIVO" desde el celular; cambiar en `index.html` la dirección de `og:image` y `canonical` por la real, porque WhatsApp y Discord no ejecutan JS; tres pasos para el caballo: descargar un GLB con licencia comercial, guardarlo como `modelos/caballo.glb`, poner `caballo3D: true`.
- Hecho cuando: pasa toda la sección 4 y el informe final separa lo probado de lo no probado.

## 3. Riesgos

| Riesgo | Señal | Respuesta |
|---|---|---|
| **3D en TikTok e Instagram:** sin WebGL2, contexto perdido, `svh` o `import()` ausentes | pantalla vacía o salto | La base es el diseño entero; el 3D solo la sustituye tras un fotograma bueno. El botón al directo es un enlace normal. No probable aquí: pedir prueba en un teléfono real |
| **Rendimiento móvil:** calor, 200 KB de three, relleno de transparencias | menos de 40 fps | Descarga posterior, degradación en orden, pocas láminas a pantalla completa. Los fps reales quedan sin medir y se dice |
| **Reproductores de terceros:** cambian reglas, bloquean `parent`, cookies o autoplay | recuadro gris | Póster propio, carga al tocar, enlace siempre visible y reglas en un solo archivo (`plataformas.js`) |
| **Enlace corto de TikTok** | video sin ID | Póster con enlace e instrucciones claras |
| **Caballo torpe** (el mayor) | no se reconoce a 120 px | Puerta visual antes de animar, máximo 3 redibujos, menos poses antes que malas |
| **Climas que no llegan al nivel del lago** | comparación lado a lado | El lago aprobado es la vara; se simplifica la escena antes que dejarla a medias |
| **Nombre ilegible al aclarar el agua** | contraste < 4,5 | Sombra fija del sauce, medida en varias `t` |
| **Errores al editar en el celular** (comillas curvas) | aviso de línea | `aviso.js` y ejemplos para copiar; mencionar las comillas curvas |

## 4. Pruebas

Playwright global 1.63 (`/opt/node-tools/node_modules/playwright`), `executablePath: '/opt/pw-browsers/chromium'`, `playwright test --trace off`. Las variantes de datos se inyectan con `page.route('**/contenido.js')`. Los dominios de terceros se simulan con `page.route`. 3D con `?calidad=alta`.

Matriz básica: **360x740, 768x1024 y 1440x900**, cada una con 3D y con `?calidad=base`.

1. Consola: cero errores, avisos de CSP y respuestas 404 en todo el recorrido.
2. Sin scroll horizontal; capturas de las 5 secciones y los 4 vados, **miradas** por el revisor, no solo guardadas.
3. Donadores 0, 3 y 60: capullos e invitación; solo tocones; 12 por tanda hasta 60 sin que `t` se desajuste.
4. Mensaje de 600 caracteres y nombre de 40 sin espacios: no se cortan ni desbordan. HTML en el mensaje sale como texto.
5. Sin videos, con 1 y con 3; enlace largo, corto y mal escrito.
6. Directo encendido y apagado en las 5 plataformas: URL esperada, "EN VIVO" solo encendido, sin iframe hasta tocar, Twitch a 360 px con póster.
7. Horario con la zona del navegador en Lima, Madrid y Tokio (cambio de día).
8. `prefers-reduced-motion`: three no se descarga, sin animaciones activas (`document.getAnimations()`), climas en su mejor instante. "Pausar movimiento" hace lo mismo sin recargar.
9. `contenido.js` con error de sintaxis, vacío y con cada bloque borrado: aviso o parte oculta, nunca página rota.
10. Con JavaScript desactivado y con WebGL bloqueado: página legible.
11. Teclado: recorrido completo, foco visible, Escape en el menú, carrusel con flechas; botones ≥ 44 px.
12. Contraste medido sobre la captura bajo cada texto, incluidas varias `t` del nombre: ≥ 4,5.
13. Peso: primera carga < 500 KB comprimidos, B-E ≤ 120 KB por clima, three solo después de `load`. LCP < 2,5 s con 4G y CPU x4 simulados; CLS < 0,1.
14. Música: ninguna petición ni `AudioContext` antes de activarla.
15. Bajada de calidad en orden, forzando fps bajos; parada del bucle con la pestaña oculta.

**No se puede probar aquí y se dice al entregar:** navegador interno de TikTok e Instagram, iPhone y Safari, fps en teléfonos, reproductores reales, vista previa en WhatsApp, publicación en Cloudflare y un `caballo.glb` real.

## 5. Datos de ejemplo en contenido.js (llevan "EJEMPLO")

- `perfil.frase`; `perfil.usuarioTikTok` ("EJEMPLO @usuario").
- `videos`: 3 entradas con título "EJEMPLO" y enlace "EJEMPLO link de TikTok".
- `directo.plataforma` ("kick", con comentario EJEMPLO), `directo.usuario`, `directo.enlace`. `enVivo` empieza en `false`.
- `horario`: días y horas de muestra con `ejemplo: true`; la zona `America/Lima` viene del brief.
- `seguidores`: cifra, meta e hitos con `ejemplo: true`; la página escribe "EJEMPLO" junto al número.
- `moneda` ("S/", comentario EJEMPLO) y mínimos de cada rango.
- `donadores`: 5 entradas "EJEMPLO Donador 1" a "5", con montos redondos y mensajes "EJEMPLO ...".
- `redes`: TikTok, Instagram, YouTube y Discord con enlace "EJEMPLO".
- **No son ejemplo:** nombre "Lotus Rose", juegos, nombres de los rangos, `caballo3D: false`, música apagada.

## 6. Seguridad y privacidad

- Todo dato de `contenido.js` se trata como no confiable: `textContent`, URL solo `https:`, usuario de plataforma validado con `[A-Za-z0-9_.-]` y `encodeURIComponent`, ID de TikTok solo dígitos.
- `frame-src` cerrado a los reproductores usados. Sin claves, analítica ni cookies propias.
- El repositorio y la página son públicos: `contenido.js` pide **alias y permiso** antes de poner a un donador, y no admite teléfonos ni correos.
- `vendor/` se guarda con versión y suma SHA-256 anotada en `LICENCIAS.md`.
