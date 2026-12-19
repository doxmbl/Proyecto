# El taller del orfebre: 357 skills para toda la vida

Una sola colección de skills para Claude Code que cubre 19 áreas de la vida: crear, programar, trabajar,
emprender, aprender, el dinero, la salud, la mente, la casa, la familia, los viajes, el ocio, la comunidad,
la tecnología y el estilo. La pieza central es **`el-orfebre`**, el orfebre de la composición y de la
programación: convierte cada encargo visual o de código en una pieza única según su tema.

Catálogo navegable: abre `catalogo.html` desde la página publicada, o lee la lista de abajo.

## Dónde están

- **En el repo:** todas en `.claude/skills/`, juntas, para que Claude Code las cargue. Son 350.
- **En el zip:** las 357, en `skills/`. Siete solo van en el zip porque sus autores no publicaron licencia
  y subirlas a un repo público sería republicarlas sin permiso: create-viral-content, image-utils,
  comfyui-workflow, remotion-best-practices, remotion-captions, remotion-render y doc-coauthoring.
- Dos más (archify y anything2explainer) quedaron fuera hasta que decidas: son muy pesadas y una de ellas
  envía texto a un servicio externo.
- Las skills que vienen de otros autores traen `ORIGEN.md` con su repositorio, commit revisado y licencia, y su archivo de licencia.

## Instalar en tu computadora

Copia las carpetas que quieras de `skills/` (zip) o de `.claude/skills/` (repo) a `~/.claude/skills/`.
Por área, con las listas de `paquetes/`:

```
for s in $(cat paquetes/nucleo.txt paquetes/hogar.txt); do cp -r "skills/$s" ~/.claude/skills/; done
```

Con cientos de skills cargadas a la vez, Claude acierta peor cuál usar, porque lee todas las descripciones en
cada sesión. En tu repo están todas juntas, como pediste; en tu computadora conviene instalar las áreas que uses.
`brujula-de-vida` encuentra la skill adecuada en el catálogo y `forja-de-skills` crea una nueva si falta.

## Cómo evolucionan

Las skills del taller (las que tienen `metadata.version`) traen `CHANGELOG.md` y `APRENDIZAJES.md`:

- **Solo, en cada uso:** leen sus lecciones al empezar y proponen una nueva al terminar; se guarda si dices que sí.
- **Al correr `/evolucionador`:** las lecciones se vuelven una versión nueva, con respaldo previo y tu visto bueno.
- **Al correr `/vigia-de-skills`:** se buscan técnicas y skills nuevas del área.
- **Cada mes, programado:** `RUTINA-MENSUAL.md` tiene las instrucciones para que una tarea programada haga el ciclo,
  revise las skills de otros autores y te deje todo en un PR para aprobar.

Ninguna skill reescribe su archivo sola mientras nadie la usa. Detalle en `EVOLUCION.md`; reparto por área en `MAPA-DE-COBERTURA.md`.

## Catálogo


### Núcleo (6)

- **brujula-de-vida**: Punto de entrada de la colección.
- **el-orfebre**: El orfebre de la composición y la programación.
- **evolucionador**: Hace evolucionar las skills propias con el tiempo.
- **find-skills**: Busca e instala skills que existen para una tarea.
- **forja-de-skills**: Crea skills nuevas para la colección propia, con el mismo estilo y las mismas reglas.
- **vigia-de-skills**: Explora, cuando se le pide, qué técnicas, herramientas y skills nuevas han aparecido en un área (diseño, código, escritura,….

### Arte y diseño (29)

- **canvas-design**: Crea piezas visuales en PNG y PDF (carteles, arte) con una filosofía de diseño.
- **cartelista**: Diseña carteles, flyers, portadas y piezas gráficas de impacto (eventos, campañas, conciertos, anuncios del negocio) con composición….
- **color-system**: Paletas y sistemas de color.
- **design-critique**: Da una crítica estructurada de un diseño.
- **design-system**: Revisa, documenta o amplía un sistema de diseño y sus componentes.
- **dibujo-con-oficio**: Enseña a dibujar o pintar paso a paso (lápiz, tinta, acuarela, digital).
- **direccion-de-arte**: Dirige el arte de un proyecto visual (sesión de fotos, ilustraciones, video, campaña, imágenes con IA).
- **empaque-y-etiqueta**: Diseña empaques, etiquetas, cajas, stickers y experiencia de unboxing para productos físicos o tiendas, con concepto, información….
- **frontend-design**: Guía para dar a una interfaz una dirección visual propia.
- **hallmark**: Diseño web sin aspecto genérico de IA.
- **heuristic-evaluation**: Evaluación heurística de usabilidad.
- **iconografia-propia**: Crea sistemas de íconos coherentes y propios (para apps, webs, señalética o marcas) en SVG.
- **identidad-de-marca**: Construye la identidad completa de una marca o proyecto personal desde su historia.
- **image**: Crea, genera o edita imágenes de marketing y decide cómo hacerlas.
- **impeccable**: Diseña, critica, pule y anima interfaces web y móviles.
- **invitaciones-y-papeleria**: Diseña invitaciones, tarjetas, menús, programas, etiquetas y papelería para eventos con concepto propio, en digital o para imprimir, con….
- **logotipo-de-autor**: Diseña logotipos y símbolos con concepto propio.
- **maquetador-editorial**: Maqueta revistas, libros, fanzines, catálogos, menús, recetarios, cartas e informes con retícula, ritmo de páginas, estilos de párrafo y….
- **mural-urbano**: Diseña murales para casas, colegios, negocios o barrios.
- **paleta-con-alma**: Crea paletas de color con historia, sacadas de la temática del proyecto (materiales, lugares, épocas, luz), con nombres propios, códigos….
- **presentacion-de-autor**: Crea presentaciones (diapositivas) que cuentan una historia.
- **refactoring-ui**: Reglas del libro Refactoring UI.
- **superdesign**: Diseño de pantallas y prototipos.
- **tatuaje-con-concepto**: Ayuda a diseñar el concepto de un tatuaje propio.
- **theme-factory**: Aplica temas visuales prediseñados a presentaciones, documentos y páginas.
- **tipografo**: Elige y compone tipografía con oficio.
- **ui-ux-pro-max**: Inteligencia de diseño UI/UX para web, móvil y escritorio.
- **web-artifacts-builder**: Páginas web React con Tailwind y shadcn.
- **web-design-guidelines**: Revisa una interfaz según las pautas de diseño web.

### Música y sonido (6)

- **compositor**: Compone música original.
- **curador-de-playlists**: Arma playlists y sets con arco emocional para un momento concreto (estudio, entrenamiento, fiesta, viaje, cena, boda, stream), con orden….
- **letrista**: Escribe letras de canciones originales.
- **paisaje-sonoro**: Diseña el sonido de apps, webs, juegos, videos, podcasts y espacios.
- **practica-de-instrumento**: Arma planes de práctica de un instrumento o de canto según nivel, tiempo disponible y metas.
- **productor-de-cancion**: Planifica la producción de una canción o beat.

### Escritura y palabra (27)

- **beta-reader-panel**: Panel de lectores beta simulados por capítulo.
- **biografo**: Ayuda a escribir memorias, historias de vida, biografías familiares y libros de recuerdos.
- **cartas-que-importan**: Escribe cartas y mensajes personales que importan.
- **chapter-writing**: Escribe y continúa capítulos y escenas.
- **character-management**: Fichas de personajes, relaciones y líneas de tiempo.
- **comic-y-novela-grafica**: Escribe y planifica cómics, historietas, webtoons y novelas gráficas.
- **copy-editing**: Corrige y ajusta textos existentes sin reescribirlos desde cero.
- **create-viral-content**: Ganchos, títulos, hilos y guiones que enganchan. _(solo en el zip)_
- **cuentista**: Escribe cuentos y relatos originales para adultos o niños.
- **developmental-editor**: Informe editorial del manuscrito completo.
- **discursos**: Escribe discursos y palabras para decir en voz alta.
- **ensayista**: Escribe ensayos, artículos de opinión, posts largos y columnas con una tesis clara, estructura argumentativa, ejemplos propios,….
- **genre-craft**: Convenciones de cada género.
- **guionista**: Escribe guiones para cortometrajes, videos, podcasts, obras de teatro, sketches o series web.
- **humanizer**: Quita las marcas de texto escrito por IA.
- **humor-y-stand-up**: Ayuda a escribir humor.
- **line-editor**: Edición frase por frase.
- **plot-structure**: Arcos, actos, ritmo y escaletas (Snowflake, beats).
- **poeta-de-oficio**: Escribe poemas con oficio en verso libre o formas clásicas (soneto, décima, haiku, copla), cuidando métrica, ritmo, imagen y giro final;….
- **premise-workshop**: Lluvia de ideas, premisa y logline antes de escribir.
- **publishing**: Autopublicar.
- **sepia**: Reescribe prosa para que suene humana, ficción y no ficción.
- **ux-copy**: Escribe y revisa microtextos.
- **verse-craft**: Poemas.
- **voz-propia**: Descubre y fija la voz de escritura de una persona o marca analizando textos suyos.
- **worldbuilding**: Lugares, facciones, magia, culturas y reglas del mundo.
- **writing-guidelines**: Revisa documentación y textos según una guía de escritura.

### Video y foto (25)

- **algorithmic-art**: Arte generativo con p5.js.
- **audio-mixing-mastering**: Mezcla, volumen y masterizado de audio.
- **banana**: Generar y editar imágenes con Gemini (Nano Banana).
- **bang-motion**: Motion graphics para intros, promos y tipografía animada.
- **broll**: Elegir y colocar tomas de recurso (B-roll).
- **character-design-continuity**: Mantener el mismo personaje entre imágenes.
- **comfyui-workflow**: Crear flujos de ComfyUI a partir de texto. _(solo en el zip)_
- **documentalista**: Ayuda a crear documentales y reportajes (cortos, podcast o video).
- **ecommerce-product-imagery**: Fotos de producto para tiendas.
- **editor-de-video**: Guía la edición de videos (CapCut, DaVinci Resolve, Premiere u otros).
- **ffmpeg-media-finishing**: Exportar, convertir y revisar medios con ffmpeg.
- **flux-image-best-practices**: Guía oficial de prompts para FLUX.
- **fotografo-con-intencion**: Planifica y mejora fotos con celular o cámara.
- **image-utils**: Editar fotos con Pillow. _(solo en el zip)_
- **podcast-propio**: Crea y produce un podcast.
- **remotion-best-practices**: Guía oficial para hacer videos con código (Remotion). _(solo en el zip)_
- **remotion-captions**: Subtítulos animados y transcripción en Remotion. _(solo en el zip)_
- **remotion-render**: Exportar video, imagen o línea de tiempo editable. _(solo en el zip)_
- **remove-background**: Quitar fondos de fotos (PNG transparente).
- **rough-cut**: Primer corte de un video en DaVinci Resolve.
- **shorts**: Sacar clips cortos virales de un video largo.
- **soundbox-sfx**: Efectos de sonido para videos y juegos.
- **still-image-retouching-finishing**: Retoque y acabado de fotos.
- **storyboard**: Convierte una idea o guion en storyboard.
- **stream-en-vivo**: Prepara transmisiones en vivo (Twitch, YouTube, Kick, TikTok Live) para gaming o charlas.

### Programación (51)

- **accessibility**: Revisa y mejora la accesibilidad de una web según las pautas WCAG 2.2.
- **agentic-actions-auditor**: Audita GitHub Actions que usan IA.
- **api-con-criterio**: Diseña APIs (REST, GraphQL o RPC) claras y estables.
- **arquitecto-de-proyectos**: Diseña la estructura de un proyecto de software nuevo desde su dominio.
- **automatizador**: Convierte tareas repetitivas de la vida o el trabajo en automatizaciones seguras.
- **best-practices**: Aplica buenas prácticas modernas de desarrollo web.
- **bot-de-mensajeria**: Diseña y programa bots para Telegram, Discord o WhatsApp (por su API oficial).
- **brainstorming**: Lluvia de ideas visual antes de construir.
- **cli-con-alma**: Diseña y programa herramientas de línea de comandos agradables.
- **cloudflare**: Ayuda a elegir productos de Cloudflare para apps, APIs, almacenamiento y seguridad.
- **codeql**: Análisis profundo de código con CodeQL.
- **commits-con-historia**: Ordena el trabajo en commits y ramas que cuentan una historia.
- **core-web-vitals**: Mejora las métricas de velocidad de Google (LCP, INP, CLS) de una web.
- **datos-de-tu-vida**: Crea tableros personales para seguir lo que importa (hábitos, lecturas, gastos, entrenamientos, sueño, proyectos) en hoja de cálculo o….
- **deploy-to-vercel**: Publica apps y webs en Vercel y te da el enlace.
- **differential-review**: Revisa la seguridad de los cambios de código antes de fusionarlos.
- **doxeombl-skill**: Tu orquestador.
- **entry-point-analyzer**: Encuentra los puntos de entrada atacables.
- **find-bugs**: Busca bugs en los cambios de la rama.
- **fp-check**: Descarta falsos positivos de hallazgos.
- **gha-security-review**: Seguridad de workflows de GitHub Actions.
- **knap**: Convierte datos JSON o CSV en notas Markdown usando plantillas.
- **maker-electronica**: Guía proyectos maker de electrónica y objetos inteligentes (Arduino, ESP32, Raspberry Pi, sensores, luces LED).
- **mcp-builder**: Crear servidores MCP.
- **microinteracciones**: Diseña y programa microinteracciones y animaciones de interfaz con intención.
- **modelador-de-datos**: Diseña modelos y esquemas de base de datos a partir del negocio.
- **nombrador**: Pone nombres precisos a variables, funciones, clases, módulos, endpoints, tablas, ramas y productos, con un glosario del dominio para….
- **performance**: Hace que una web cargue más rápido.
- **portafolio-de-autor**: Crea webs personales y portafolios con identidad propia (con el método de el-orfebre si está instalada).
- **pulidor-de-codigo**: Da la pasada final de oficio a código que ya funciona.
- **readme-de-autor**: Escribe READMEs y documentación de proyectos con personalidad y utilidad.
- **requesting-code-review**: Pedir revisión de código antes de fusionar.
- **sast-analysis**: Revisión de seguridad de apps web y móviles.
- **sast-idor**: Detecta accesos a datos de otros usuarios (IDOR).
- **security-review**: Revisión de seguridad de cambios de código.
- **semgrep**: Escaneo de vulnerabilidades con Semgrep.
- **sharp-edges**: Detecta APIs y configuraciones peligrosas que facilitan errores de seguridad.
- **skill-creator**: Crear, probar y mejorar skills.
- **skill-scanner**: Revisa skills antes de instalarlas.
- **supply-chain-risk-auditor**: Revisa el riesgo de las dependencias de un proyecto.
- **systematic-debugging**: Método para encontrar la causa de un bug antes de arreglarlo.
- **test-driven-development**: Programar con pruebas primero (TDD).
- **tests-que-cuentan**: Diseña y escribe pruebas que protegen lo importante.
- **turnstile-spin**: Configura o arregla la verificación anti bots de Cloudflare Turnstile.
- **variant-analysis**: Busca variantes de un mismo bug en todo el código.
- **vercel-react-best-practices**: Rendimiento en React y Next.js.
- **verification-before-completion**: Obliga a comprobar con pruebas reales antes de decir que algo está listo.
- **web-quality-audit**: Auditoría completa de una web.
- **webapp-testing**: Prueba apps web locales con Playwright.
- **wrangler**: Ejecuta y arregla comandos de Wrangler (Cloudflare) en proyectos existentes.
- **writing-plans**: Planes de implementación antes de programar.

### Trabajo y carrera (24)

- **cambio-de-rumbo**: Acompaña cambios de carrera o de trabajo.
- **correo-sin-caos**: Ordena la bandeja de entrada.
- **cv-a-medida**: Adapta el currículum y la carta de presentación a cada oferta.
- **decisiones-claras**: Ayuda a tomar decisiones difíciles de trabajo o de vida.
- **delegar-bien**: Ayuda a delegar tareas a personas o equipos.
- **doc-coauthoring**: Escribir documentos en conjunto paso a paso. _(solo en el zip)_
- **docx**: Crear y editar documentos Word.
- **entrevista-preparada**: Prepara entrevistas de trabajo, becas o admisión.
- **feedback-con-tacto**: Prepara retroalimentación difícil o reconocimiento en el trabajo, la escuela o el equipo.
- **foco-profundo**: Diseña rutinas y espacios para concentrarse.
- **freelance-en-orden**: Organiza el trabajo independiente.
- **informe-ejecutivo**: Convierte datos, avances o investigaciones en informes ejecutivos claros.
- **internal-comms**: Comunicados, actualizaciones y boletines.
- **liderar-equipo**: Ayuda a liderar equipos pequeños.
- **negociador**: Prepara negociaciones de sueldo, precios, contratos, alquileres o acuerdos.
- **oratoria**: Entrena para hablar en público.
- **pdf**: Leer, unir, llenar y crear PDF.
- **planificador-semanal**: Arma la semana con prioridades reales.
- **pptx**: Crear y editar presentaciones PowerPoint.
- **primeros-90-dias**: Prepara el comienzo en un trabajo, puesto o equipo nuevo.
- **reunion-con-proposito**: Prepara, dirige y cierra reuniones útiles.
- **trabajo-remoto**: Organiza el trabajo desde casa o remoto.
- **translate-book**: Traducir libros PDF, DOCX o EPUB completos.
- **xlsx**: Hojas de Excel con fórmulas y gráficos.

### Negocio, marketing y emprendimiento (53)

- **ad-creative**: Escribe y evalúa anuncios.
- **ads**: Planifica y corrige campañas pagadas en Google, Meta y LinkedIn, y si vale la pena invertir.
- **ai-seo**: Ayuda a que la IA (ChatGPT, Perplexity, AI Overviews) cite y recomiende tu contenido.
- **aso**: Optimización en App Store y Google Play.
- **atencion-al-cliente**: Crea respuestas y procesos de atención al cliente.
- **cobranza-en-orden**: Ordena facturas y cobros pendientes.
- **cold-email**: Correos en frío y secuencias de seguimiento.
- **content-strategy**: Planifica contenidos.
- **contratar-personal**: Ayuda a contratar a alguien para un negocio o la casa.
- **copywriting**: Escribe o reescribe textos de páginas.
- **costeo-de-productos**: Calcula el costo real de productos o servicios (materiales, recetas, horas, empaque, comisiones, envío, merma) y el precio que deja….
- **cro**: Aumenta las conversiones de una página o formulario y dice qué cambiar primero.
- **customer-research**: Organiza e interpreta investigación de clientes.
- **emails**: Crea y mejora secuencias de correos automáticos.
- **fidelizar-clientes**: Diseña formas de que los clientes vuelvan.
- **geo-audit**: Auditoría GEO.
- **geo-citability**: Mide si tu contenido es citable por ChatGPT y Perplexity.
- **geo-crawlers**: Revisa el acceso de bots de IA (robots.txt).
- **geo-llmstxt**: Crea y valida el archivo llms.txt.
- **ig-carousel**: Carruseles de Instagram diapositiva por diapositiva.
- **ig-reel**: Guiones de Reels con 26 fórmulas de gancho.
- **influencer-marketing**: Planifica colaboraciones con creadores e influencers.
- **internal-linking**: Enlazado interno hacia páginas que venden.
- **inventario-y-stock**: Organiza el inventario de un negocio o tienda.
- **launch**: Planifica el lanzamiento de un producto o función y cómo hacerse notar.
- **lead-magnets**: Diseña regalos a cambio de correos (guías, checklists) y cuánto pedir a cambio.
- **li-post**: Publicaciones de LinkedIn con 21 fórmulas de gancho.
- **local-fisico**: Planifica abrir o mejorar un local (tienda, café, taller, consultorio).
- **marketing-ideas**: Da ideas de marketing y crecimiento con poco presupuesto.
- **marketing-plan**: Arma un plan de marketing completo y en qué orden ejecutarlo.
- **marketing-psychology**: Aplica psicología al marketing de forma honesta.
- **modelo-de-negocio**: Diseña o revisa el modelo de un negocio o emprendimiento.
- **nombre-de-marca**: Crea nombres para marcas, productos, negocios, proyectos, canales o eventos.
- **offers**: Diseña o mejora una oferta.
- **pitch-de-inversion**: Prepara pitch para inversionistas, concursos o fondos.
- **pricing**: Define precios y paquetes, y cuándo y cómo subirlos.
- **procesos-del-negocio**: Documenta procesos y procedimientos (SOP) de un negocio o equipo.
- **product-marketing**: Crea el documento base de marketing de producto.
- **propuesta-comercial**: Escribe propuestas comerciales y cotizaciones que convencen.
- **schema**: Añade y valida datos estructurados (JSON-LD) para buscadores.
- **seo**: Mejora la visibilidad en buscadores.
- **seo-audit**: Audita el SEO de una web y explica por qué bajó el tráfico.
- **seo-content-brief**: Briefs de contenido contra la competencia.
- **seo-hreflang**: SEO internacional y hreflang.
- **seo-local**: SEO local y Google Business Profile.
- **seo-technical**: SEO técnico.
- **site-architecture**: Planifica la estructura de una web.
- **social**: Crea contenido para redes (LinkedIn, X, Instagram, TikTok, Facebook) y qué publicar.
- **temporada-baja**: Prepara al negocio para meses flojos o crisis.
- **tienda-online-plan**: Planifica una tienda online o por redes.
- **validador-de-ideas**: Prueba ideas de negocio, productos o proyectos antes de invertir.
- **write-seo-geo-content**: Escribe artículos para Google y para IA a la vez.
- **youtube-seo**: Títulos, descripción y capítulos para YouTube.

### Aprendizaje (25)

- **academic-paper**: Escribir artículos académicos de punta a punta.
- **aprender-a-programar**: Guía a principiantes a aprender a programar desde cero con proyectos de su vida.
- **deep-research**: Investigación profunda con fuentes verificadas.
- **defuddle**: Extrae el texto limpio de una página web en Markdown.
- **examen-preparado**: Prepara exámenes escolares, universitarios, de admisión o de certificación.
- **explicador-feynman**: Explica cualquier tema complejo en palabras simples con analogías propias, de menos a más, para distintas edades o niveles, y detecta….
- **exploratory-data-analysis**: Análisis exploratorio de datos.
- **graphify**: Responde preguntas sobre un código o proyecto usando un grafo de sus archivos y relaciones.
- **historia-viva**: Enseña historia, geografía y cultura conectándolas con lugares, objetos, comidas y personas reales.
- **idiomas-con-vida**: Ayuda a aprender idiomas con situaciones de la propia vida.
- **json-canvas**: Crea y edita lienzos visuales .canvas (de Obsidian) con nodos y conexiones.
- **lector-profundo**: Ayuda a leer libros y textos largos con provecho.
- **mapa-mental**: Organiza ideas, temas, proyectos o problemas en mapas mentales y diagramas claros (Mermaid, texto con sangría o SVG).
- **matematicas-sin-miedo**: Ayuda a entender y practicar matemáticas de colegio, universidad o de la vida diaria (porcentajes, intereses, proporciones, estadística….
- **obsidian-bases**: Crea vistas tipo base de datos en Obsidian con filtros y fórmulas.
- **obsidian-cli**: Maneja notas de Obsidian desde la terminal.
- **obsidian-headless**: Sincroniza y publica bóvedas de Obsidian sin la app de escritorio.
- **obsidian-markdown**: Escribe Markdown con la sintaxis de Obsidian.
- **orientacion-vocacional**: Acompaña a elegir carrera o camino de estudio.
- **plan-de-estudio**: Diseña planes para aprender cualquier tema o habilidad.
- **scientific-visualization**: Gráficos de calidad para publicar.
- **statistical-analysis**: Pruebas estadísticas bien elegidas.
- **tarjetas-de-memoria**: Convierte apuntes, libros, clases o vocabulario en tarjetas de repaso espaciado bien hechas (una idea por tarjeta, preguntas activas,….
- **tutor-socratico**: Enseña con preguntas.
- **yfinance-data**: Datos de bolsa con yfinance.

### Dinero (10)

- **comparador-de-compras**: Compara opciones antes de comprar algo importante (tecnología, electrodomésticos, auto, curso, servicio).
- **deudas-en-orden**: Ordena deudas personales.
- **finanzas-en-pareja**: Ayuda a parejas o familias a hablar y organizar el dinero juntos.
- **fondo-de-emergencia**: Ayuda a construir un fondo de emergencia.
- **gastos-hormiga**: Detecta gastos pequeños que suman mucho (suscripciones, delivery, comisiones, compras impulsivas), calcula su costo anual y propone….
- **ingresos-extra**: Explora formas realistas y legales de generar ingresos extra con lo que el usuario sabe, tiene y le gusta.
- **metas-de-ahorro**: Planifica metas de ahorro concretas (viaje, estudios, equipo, emergencia, regalo).
- **papeles-en-orden**: Organiza documentos personales y financieros.
- **presupuesto-vivo**: Crea y mantiene un presupuesto personal o familiar que se adapta al mes.
- **recortar-cuentas-fijas**: Revisa y baja las cuentas fijas (luz, agua, internet, celular, cable, seguros, suscripciones, gimnasio).

### Salud y hábitos (8)

- **arquitecto-de-habitos**: Ayuda a crear o dejar hábitos con un diseño realista.
- **botiquin-en-orden**: Organiza el botiquín y los medicamentos de la casa.
- **chequeos-preventivos**: Organiza un calendario general de chequeos preventivos de la familia (consultas de control, dentista, vista, vacunas según indique el….
- **cita-medica-preparada**: Prepara citas médicas, odontológicas o de especialistas.
- **cocina-de-la-semana**: Planifica las comidas de la semana con lo que hay, el presupuesto y los gustos de la casa.
- **descanso-reparador**: Ayuda a mejorar hábitos generales de descanso y sueño.
- **pausas-activas**: Diseña pausas activas para el trabajo o el estudio frente a pantallas.
- **rutina-de-movimiento**: Propone rutinas generales de actividad física y movilidad según tiempo, espacio y gustos (caminar, estiramientos, ejercicios con peso….

### Mente y bienestar (10)

- **celebrar-logros**: Ayuda a reconocer y celebrar logros propios y de otros.
- **despedidas-y-duelo**: Acompaña con cuidado tras una pérdida.
- **diario-reflexivo**: Acompaña la escritura de un diario personal.
- **estres-en-orden**: Ayuda a manejar el estrés cotidiano de forma general.
- **lista-de-vida**: Ayuda a crear y cumplir una lista de cosas por vivir (bucket list).
- **pantallas-con-medida**: Ayuda a equilibrar el uso de pantallas y redes.
- **respiracion-y-calma**: Enseña técnicas generales de respiración, relajación y atención plena para momentos de tensión, antes de dormir, de un examen o de….
- **revision-semanal**: Guía una revisión semanal de la vida y el trabajo.
- **rituales-de-paso**: Diseña rituales personales y familiares para cerrar y abrir etapas.
- **valores-y-proposito**: Ayuda a descubrir valores personales, a escribir una visión de vida y a alinear metas y decisiones con ellos, con ejercicios reflexivos….

### Hogar (16)

- **ahorro-de-energia**: Reduce el consumo de luz, gas y agua en casa.
- **auto-al-dia**: Organiza todo lo del vehículo.
- **buscar-vivienda**: Organiza la búsqueda de casa o departamento para alquilar o comprar.
- **chef-de-autor**: Crea platos y menús de autor para ocasiones especiales.
- **compras-del-mercado**: Organiza las compras del hogar.
- **cuidado-de-la-ropa**: Enseña a lavar, secar, planchar, quitar manchas y guardar ropa según tela y etiqueta, con rutina de lavandería de la casa y trucos para….
- **decoracion-con-historia**: Diseña espacios del hogar con identidad propia.
- **hogar-seguro**: Revisa la seguridad cotidiana de la casa.
- **huerto-en-casa**: Planifica huertos y plantas en casa, balcón o azotea.
- **limpieza-por-zonas**: Crea rutinas de limpieza compartidas por zonas y días, con tareas repartidas entre quienes viven en casa, tiempos cortos, productos….
- **mantenimiento-de-casa**: Crea un calendario de mantenimiento del hogar.
- **mascotas-al-dia**: Organiza el cuidado de mascotas.
- **mudanza-sin-caos**: Planifica mudanzas.
- **orden-del-hogar**: Ordena la casa por zonas con un plan realista.
- **plan-de-emergencia**: Prepara a la familia para emergencias (sismos, incendios, cortes de luz y agua, inundaciones).
- **reparaciones-guiadas**: Guía reparaciones sencillas del hogar (grifo que gotea, bisagras, desagües, pintura, muebles, enchufes sin tensión según profesional)….

### Relaciones y familia (14)

- **adolescentes-en-casa**: Ayuda a madres, padres o cuidadores con adolescentes.
- **amistades-vivas**: Ayuda a cuidar amistades y vínculos.
- **arbol-genealogico**: Ayuda a reconstruir la historia familiar.
- **boda-organizada**: Organiza bodas y matrimonios civiles o religiosos.
- **celebraciones**: Organiza celebraciones (cumpleaños, aniversarios, baby showers, graduaciones, reuniones familiares, despedidas).
- **cita-especial**: Diseña citas y planes en pareja originales según gustos, presupuesto y ciudad.
- **conversaciones-dificiles**: Prepara conversaciones difíciles con pareja, familia, amigos, jefes o vecinos.
- **crianza-con-juego**: Propone actividades, juegos y rutinas para niños según su edad e intereses.
- **cuidado-de-mayores**: Ayuda a organizar el cuidado de padres o familiares mayores.
- **llegada-del-bebe**: Organiza la llegada de un bebé en lo práctico.
- **mediador-familiar**: Ayuda a resolver desacuerdos en familia o en la convivencia (tareas, dinero, visitas, herencias de objetos, decisiones comunes).
- **mensajes-para-ocasiones**: Escribe mensajes cortos y personales para ocasiones.
- **pareja-en-equipo**: Ayuda a parejas a funcionar como equipo.
- **regalo-con-sentido**: Encuentra regalos con significado para cada persona.

### Viajes (9)

- **documentos-de-viaje**: Prepara la lista de documentos y requisitos para viajar.
- **itinerario-con-alma**: Diseña viajes con carácter propio.
- **maleta-inteligente**: Arma la lista de equipaje según destino, clima, duración, actividades y límites de la aerolínea.
- **ruta-por-carretera**: Planifica viajes por carretera.
- **turista-en-tu-ciudad**: Ayuda a redescubrir la propia ciudad como turista.
- **viajar-con-mascotas**: Organiza viajes con mascotas.
- **viajar-con-ninos**: Planifica viajes con niños o bebés.
- **viaje-con-presupuesto**: Planifica viajes económicos.
- **vivir-en-otro-pais**: Organiza la mudanza a otro país para estudiar, trabajar o vivir.

### Juegos y ocio (26)

- **blender-export-pipelines**: Exportar modelos de Blender a Unity, Unreal, Godot o web.
- **cineclub-casero**: Arma ciclos de películas y series a la medida.
- **coleccionista**: Organiza colecciones (cartas, figuras, monedas, vinilos, libros, plantas).
- **deporte-en-equipo**: Ayuda a entrenar o dirigir equipos amateurs o de niños (fútbol, vóley, básquet y otros).
- **disenador-de-juegos**: Diseña juegos originales (videojuegos, juegos de mesa, de cartas, de fiesta o educativos).
- **engine-guide**: Guía para crear juegos completos con Godot.
- **entrenador-competitivo**: Ayuda a mejorar en juegos competitivos y deportes electrónicos (por ejemplo MOBA como Mobile Legends, shooters o juegos de lucha).
- **escape-room-casero**: Diseña escape rooms, búsquedas del tesoro y acertijos en casa o al aire libre.
- **explorador-de-naturaleza**: Planifica salidas a la naturaleza y aficiones de observación.
- **game-feel**: Sensación de juego.
- **gamedev-craft-concept**: Convertir una idea en concepto de juego.
- **gamedev-craft-playtesting**: Planear y leer pruebas con jugadores.
- **godot-gdscript**: Programar en GDScript para Godot.
- **hobby-nuevo**: Ayuda a encontrar y empezar un pasatiempo.
- **itch-publish**: Publicar el juego en itch.io.
- **level-design**: Diseño de niveles y flujo del jugador.
- **librero-personal**: Recomienda lecturas a la medida (libros, cómics, mangas, audiolibros) según gustos, ánimo y tiempo, arma retos y rutas de lectura, y….
- **maestro-de-mesa**: Prepara partidas y campañas de rol de mesa.
- **noche-de-juegos**: Organiza noches de juegos, fiestas temáticas o reuniones divertidas.
- **organizador-de-torneos**: Organiza torneos de videojuegos, deportes o juegos de mesa.
- **phaser-core**: Juegos web 2D con Phaser.
- **prototype-fast**: Prototipar una mecánica en horas.
- **retos-creativos**: Inventa retos y ejercicios creativos diarios o semanales (dibujo, escritura, foto, música, código, cocina) con restricciones originales….
- **state-machine**: Máquinas de estados en Godot.
- **taller-manual**: Guía proyectos hechos a mano (manualidades, carpintería sencilla, cerámica en casa, encuadernación, macramé, reciclaje creativo).
- **trucos-de-magia**: Enseña trucos de magia sencillos con cartas, monedas y objetos cotidianos, con presentación, guion y práctica, para fiestas, niños o….

### Comunidad y trámites (7)

- **consumo-consciente**: Ayuda a consumir de forma más sostenible sin culpa.
- **contratos-entendidos**: Explica contratos y documentos legales cotidianos en palabras simples (alquiler, trabajo, servicios, compras, términos de apps).
- **evento-comunitario**: Organiza eventos de barrio, colegio, iglesia, club o comunidad (ferias, colectas, limpiezas, torneos, reuniones vecinales).
- **reclamos-efectivos**: Ayuda a reclamar como consumidor.
- **tramites-en-orden**: Ordena trámites personales o familiares (documentos de identidad, licencias, registros, certificados, servicios).
- **vecinos-y-condominio**: Ayuda con la vida en edificio o condominio.
- **voluntariado**: Ayuda a encontrar y organizar voluntariado o ayuda a la comunidad según causas, tiempo y habilidades.

### Tecnología personal (8)

- **celular-a-punto**: Optimiza el celular.
- **copias-de-seguridad**: Diseña copias de seguridad de fotos, documentos y proyectos con la regla 3-2-1 (tres copias, dos medios, una fuera de casa), con lo que….
- **ia-como-aliada**: Enseña a usar asistentes de IA en la vida diaria con criterio.
- **orden-digital**: Ordena la vida digital.
- **privacidad-personal**: Ayuda a reducir la huella de datos personales.
- **seguridad-digital**: Revisa la seguridad digital personal en general.
- **soporte-para-la-familia**: Ayuda a explicar y resolver tecnología para familiares (padres, abuelos, niños).
- **wifi-de-casa**: Mejora la red de internet de casa.

### Estilo y cuidado personal (3)

- **armario-capsula**: Ordena y diseña el armario.
- **costura-basica**: Enseña arreglos y costura básica.
- **cuidado-personal**: Arma rutinas generales de cuidado personal e imagen (higiene, cabello, piel en términos básicos, afeitado o maquillaje, uñas) según….
