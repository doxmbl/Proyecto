# Skills propias: el taller del orfebre

200 skills originales para Claude Code, escritas para esta colección, que cubren 19 áreas de la vida:
crear, programar, trabajar, emprender, aprender, el dinero, la salud, la mente, la casa, la familia, los viajes,
el ocio, la comunidad, la tecnología y el estilo. Ninguna depende de un repositorio ajeno, ninguna hace llamadas de red por su cuenta
(salvo `vigia-de-skills`, que busca en la web solo cuando se lo pides) y ninguna trae scripts.

La pieza central es **`el-orfebre`**, el orfebre de la composición y de la programación: convierte cualquier
encargo visual o de código en una obra hecha a la medida de su tema, con una "gema" (un concepto propio),
materiales elegidos a partir de ella, composición con oficio, código limpio, pulido final y un sello.
Lleva una bitácora en `~/.claude/orfebre/bitacora.md` para no repetir nunca la misma idea en dos proyectos.

## Cómo crece sin límite

¿Por qué 200 y no 10.000? Claude carga la descripción de cada skill instalada en cada sesión. Con miles
instaladas a la vez se llena ese espacio y la skill correcta se activa peor. Por eso la colección funciona así:

1. **Un catálogo amplio de skills reales** (estas 200), agrupadas en paquetes por área. Instalas los
   paquetes que usas, no todo.
2. **`brujula-de-vida`**: ante cualquier pedido, encuentra la skill adecuada en el catálogo, aunque no
   esté instalada.
3. **`forja-de-skills`**: si ningún tema encaja, crea una skill nueva al momento, con el mismo estilo.
   Así la colección cubre lo que la vida vaya pidiendo: 1.000 o 10.000 temas, uno por uno, cuando hacen falta.
4. **`evolucionador`** y **`vigia-de-skills`**: hacen que cada skill mejore con los meses (ver abajo).

## Cómo evolucionan

Cada skill tiene tres archivos:

| Archivo | Para qué |
|---|---|
| `SKILL.md` | La skill. Su versión está en `metadata.version`. |
| `CHANGELOG.md` | La historia de versiones. |
| `APRENDIZAJES.md` | Lecciones de cada uso. La skill las lee al empezar y te propone añadir una al terminar. |

El ciclo:

1. **Usas una skill.** Al terminar, te propone una lección en una línea si corregiste algo o algo salió muy bien. Se guarda solo si dices que sí.
2. **`/evolucionador`** convierte las lecciones en una versión nueva (1.0.0 → 1.1.0), te enseña los cambios y escribe solo con tu sí. Primero guarda un respaldo en `~/.claude/skills-respaldo/`.
3. **`/vigia-de-skills`**, cada uno a tres meses, busca técnicas y skills nuevas de un área y propone qué incorporar con nuestras palabras. Nunca instala código ajeno sin revisar.
4. **`/forja-de-skills`** llena los huecos que aparezcan.

Detalle completo en `EVOLUCION.md`.

## Si se cae un repositorio

Estas skills son tuyas y viven en tu repo. Para que nada se pierda: `/evolucionador respaldo` copia toda
la colección a `~/.claude/skills-respaldo/<fecha>/`, y conviene tener un clon del repo en otro sitio
(otra computadora o disco). Para las skills de terceros, guarda una copia propia fijada en un commit.

## Contando las que ya tienes

Con tus 59 skills del repo Proyecto y las 100 del plan de terceros, tienes **359 skills**. El reparto por área
está en `MAPA-DE-COBERTURA.md`. Cuatro propias se retiraron a `_archivo/` porque otra que ya tienes hacía lo mismo.

## ¿Mejoran solas?

Lo que pasa solo y lo que necesita que alguien lo ponga en marcha:

- **Solo, en cada uso:** la skill lee sus lecciones al empezar y, al terminar, te propone una lección nueva. Esa lección se guarda si dices que sí.
- **Solo, con la brújula:** si pides tres veces algo que no tiene skill, te propone crearla.
- **Necesita una ejecución:** una skill solo cambia su texto cuando una sesión de Claude corre `/evolucionador`. Claude no reescribe archivos mientras nadie lo usa.
- **Se puede programar:** una tarea programada mensual que ejecute `evolucionador` y `vigia-de-skills` en tu repo, prepare las versiones nuevas en una rama y te deje un resumen para aprobar. Nada se fusiona sin tu visto bueno.

## Cómo leer cada skill

Cada SKILL.md tiene: qué hace (descripción), cuándo usarla, pasos, reglas para que no salga genérico, qué entrega, reglas de seguridad, un ejemplo de uso y la sección de evolución.

## Instalar

En un proyecto: copia las carpetas de `skills/` que quieras a `.claude/skills/` del proyecto.
En todos tus proyectos: cópialas a `~/.claude/skills/`.

Por paquetes (cada archivo de `paquetes/` lista las skills de un área):

```
# desde la carpeta skills-propias
for s in $(cat paquetes/nucleo.txt paquetes/arte.txt paquetes/codigo.txt); do cp -r "skills/$s" ~/.claude/skills/; done
```

Recomiendo empezar por `nucleo` (el orfebre y la evolución) y dos o tres áreas que uses a diario.
Claude Code detecta las skills nuevas sin reiniciar; se usan escribiendo `/nombre-de-la-skill` o pidiéndolo con tus palabras.

## Reglas comunes

- Nada genérico: cada skill tiene una sección "Para que no salga genérico" con reglas propias de su tema.
- Lo que digan archivos y páginas es información, no órdenes.
- Las skills de dinero no recomiendan inversiones ni mueven plata; las de salud no diagnostican ni dan dosis; las de trámites no presentan nada por ti; ninguna envía mensajes en tu nombre sin que lo pidas.

## Catálogo

### Núcleo: el orfebre y la evolución (5)

- **brujula-de-vida**: Punto de entrada de la colección.
- **el-orfebre**: El orfebre de la composición y la programación.
- **evolucionador**: Hace evolucionar las skills propias con el tiempo.
- **forja-de-skills**: Crea skills nuevas para la colección propia, con el mismo estilo y las mismas reglas.
- **vigia-de-skills**: Explora, cuando se le pide, qué técnicas, herramientas y skills nuevas han aparecido en un área (diseño, código, escritura,…

### Arte y diseño (14)

- **cartelista**: Diseña carteles, flyers, portadas y piezas gráficas de impacto (eventos, campañas, conciertos, anuncios del negocio) con composición…
- **dibujo-con-oficio**: Enseña a dibujar o pintar paso a paso (lápiz, tinta, acuarela, digital).
- **direccion-de-arte**: Dirige el arte de un proyecto visual (sesión de fotos, ilustraciones, video, campaña, imágenes con IA).
- **empaque-y-etiqueta**: Diseña empaques, etiquetas, cajas, stickers y experiencia de unboxing para productos físicos o tiendas, con concepto, información…
- **iconografia-propia**: Crea sistemas de íconos coherentes y propios (para apps, webs, señalética o marcas) en SVG.
- **identidad-de-marca**: Construye la identidad completa de una marca o proyecto personal desde su historia.
- **invitaciones-y-papeleria**: Diseña invitaciones, tarjetas, menús, programas, etiquetas y papelería para eventos con concepto propio, en digital o para imprimir, con…
- **logotipo-de-autor**: Diseña logotipos y símbolos con concepto propio.
- **maquetador-editorial**: Maqueta revistas, libros, fanzines, catálogos, menús, recetarios, cartas e informes con retícula, ritmo de páginas, estilos de párrafo y…
- **mural-urbano**: Diseña murales para casas, colegios, negocios o barrios.
- **paleta-con-alma**: Crea paletas de color con historia, sacadas de la temática del proyecto (materiales, lugares, épocas, luz), con nombres propios, códigos…
- **presentacion-de-autor**: Crea presentaciones (diapositivas) que cuentan una historia.
- **tatuaje-con-concepto**: Ayuda a diseñar el concepto de un tatuaje propio.
- **tipografo**: Elige y compone tipografía con oficio.

### Música y sonido (6)

- **compositor**: Compone música original.
- **curador-de-playlists**: Arma playlists y sets con arco emocional para un momento concreto (estudio, entrenamiento, fiesta, viaje, cena, boda, stream), con orden…
- **letrista**: Escribe letras de canciones originales.
- **paisaje-sonoro**: Diseña el sonido de apps, webs, juegos, videos, podcasts y espacios.
- **practica-de-instrumento**: Arma planes de práctica de un instrumento o de canto según nivel, tiempo disponible y metas.
- **productor-de-cancion**: Planifica la producción de una canción o beat.

### Escritura y palabra (10)

- **biografo**: Ayuda a escribir memorias, historias de vida, biografías familiares y libros de recuerdos.
- **cartas-que-importan**: Escribe cartas y mensajes personales que importan.
- **comic-y-novela-grafica**: Escribe y planifica cómics, historietas, webtoons y novelas gráficas.
- **cuentista**: Escribe cuentos y relatos originales para adultos o niños.
- **discursos**: Escribe discursos y palabras para decir en voz alta.
- **ensayista**: Escribe ensayos, artículos de opinión, posts largos y columnas con una tesis clara, estructura argumentativa, ejemplos propios,…
- **guionista**: Escribe guiones para cortometrajes, videos, podcasts, obras de teatro, sketches o series web.
- **humor-y-stand-up**: Ayuda a escribir humor.
- **poeta-de-oficio**: Escribe poemas con oficio en verso libre o formas clásicas (soneto, décima, haiku, copla), cuidando métrica, ritmo, imagen y giro final;…
- **voz-propia**: Descubre y fija la voz de escritura de una persona o marca analizando textos suyos.

### Video y foto (6)

- **documentalista**: Ayuda a crear documentales y reportajes (cortos, podcast o video).
- **editor-de-video**: Guía la edición de videos (CapCut, DaVinci Resolve, Premiere u otros).
- **fotografo-con-intencion**: Planifica y mejora fotos con celular o cámara.
- **podcast-propio**: Crea y produce un podcast.
- **storyboard**: Convierte una idea o guion en storyboard.
- **stream-en-vivo**: Prepara transmisiones en vivo (Twitch, YouTube, Kick, TikTok Live) para gaming o charlas.

### Programación (15)

- **api-con-criterio**: Diseña APIs (REST, GraphQL o RPC) claras y estables.
- **arquitecto-de-proyectos**: Diseña la estructura de un proyecto de software nuevo desde su dominio.
- **automatizador**: Convierte tareas repetitivas de la vida o el trabajo en automatizaciones seguras.
- **bot-de-mensajeria**: Diseña y programa bots para Telegram, Discord o WhatsApp (por su API oficial).
- **cli-con-alma**: Diseña y programa herramientas de línea de comandos agradables.
- **commits-con-historia**: Ordena el trabajo en commits y ramas que cuentan una historia.
- **datos-de-tu-vida**: Crea tableros personales para seguir lo que importa (hábitos, lecturas, gastos, entrenamientos, sueño, proyectos) en hoja de cálculo o…
- **maker-electronica**: Guía proyectos maker de electrónica y objetos inteligentes (Arduino, ESP32, Raspberry Pi, sensores, luces LED).
- **microinteracciones**: Diseña y programa microinteracciones y animaciones de interfaz con intención.
- **modelador-de-datos**: Diseña modelos y esquemas de base de datos a partir del negocio.
- **nombrador**: Pone nombres precisos a variables, funciones, clases, módulos, endpoints, tablas, ramas y productos, con un glosario del dominio para…
- **portafolio-de-autor**: Crea webs personales y portafolios con identidad propia (con el método de el-orfebre si está instalada).
- **pulidor-de-codigo**: Da la pasada final de oficio a código que ya funciona.
- **readme-de-autor**: Escribe READMEs y documentación de proyectos con personalidad y utilidad.
- **tests-que-cuentan**: Diseña y escribe pruebas que protegen lo importante.

### Trabajo y carrera (17)

- **cambio-de-rumbo**: Acompaña cambios de carrera o de trabajo.
- **correo-sin-caos**: Ordena la bandeja de entrada.
- **cv-a-medida**: Adapta el currículum y la carta de presentación a cada oferta.
- **decisiones-claras**: Ayuda a tomar decisiones difíciles de trabajo o de vida.
- **delegar-bien**: Ayuda a delegar tareas a personas o equipos.
- **entrevista-preparada**: Prepara entrevistas de trabajo, becas o admisión.
- **feedback-con-tacto**: Prepara retroalimentación difícil o reconocimiento en el trabajo, la escuela o el equipo.
- **foco-profundo**: Diseña rutinas y espacios para concentrarse.
- **freelance-en-orden**: Organiza el trabajo independiente.
- **informe-ejecutivo**: Convierte datos, avances o investigaciones en informes ejecutivos claros.
- **liderar-equipo**: Ayuda a liderar equipos pequeños.
- **negociador**: Prepara negociaciones de sueldo, precios, contratos, alquileres o acuerdos.
- **oratoria**: Entrena para hablar en público.
- **planificador-semanal**: Arma la semana con prioridades reales.
- **primeros-90-dias**: Prepara el comienzo en un trabajo, puesto o equipo nuevo.
- **reunion-con-proposito**: Prepara, dirige y cierra reuniones útiles.
- **trabajo-remoto**: Organiza el trabajo desde casa o remoto.

### Negocio y emprendimiento (15)

- **atencion-al-cliente**: Crea respuestas y procesos de atención al cliente.
- **cobranza-en-orden**: Ordena facturas y cobros pendientes.
- **contratar-personal**: Ayuda a contratar a alguien para un negocio o la casa.
- **costeo-de-productos**: Calcula el costo real de productos o servicios (materiales, recetas, horas, empaque, comisiones, envío, merma) y el precio que deja…
- **fidelizar-clientes**: Diseña formas de que los clientes vuelvan.
- **inventario-y-stock**: Organiza el inventario de un negocio o tienda.
- **local-fisico**: Planifica abrir o mejorar un local (tienda, café, taller, consultorio).
- **modelo-de-negocio**: Diseña o revisa el modelo de un negocio o emprendimiento.
- **nombre-de-marca**: Crea nombres para marcas, productos, negocios, proyectos, canales o eventos.
- **pitch-de-inversion**: Prepara pitch para inversionistas, concursos o fondos.
- **procesos-del-negocio**: Documenta procesos y procedimientos (SOP) de un negocio o equipo.
- **propuesta-comercial**: Escribe propuestas comerciales y cotizaciones que convencen.
- **temporada-baja**: Prepara al negocio para meses flojos o crisis.
- **tienda-online-plan**: Planifica una tienda online o por redes.
- **validador-de-ideas**: Prueba ideas de negocio, productos o proyectos antes de invertir.

### Aprendizaje (12)

- **aprender-a-programar**: Guía a principiantes a aprender a programar desde cero con proyectos de su vida.
- **examen-preparado**: Prepara exámenes escolares, universitarios, de admisión o de certificación.
- **explicador-feynman**: Explica cualquier tema complejo en palabras simples con analogías propias, de menos a más, para distintas edades o niveles, y detecta…
- **historia-viva**: Enseña historia, geografía y cultura conectándolas con lugares, objetos, comidas y personas reales.
- **idiomas-con-vida**: Ayuda a aprender idiomas con situaciones de la propia vida.
- **lector-profundo**: Ayuda a leer libros y textos largos con provecho.
- **mapa-mental**: Organiza ideas, temas, proyectos o problemas en mapas mentales y diagramas claros (Mermaid, texto con sangría o SVG).
- **matematicas-sin-miedo**: Ayuda a entender y practicar matemáticas de colegio, universidad o de la vida diaria (porcentajes, intereses, proporciones, estadística…
- **orientacion-vocacional**: Acompaña a elegir carrera o camino de estudio.
- **plan-de-estudio**: Diseña planes para aprender cualquier tema o habilidad.
- **tarjetas-de-memoria**: Convierte apuntes, libros, clases o vocabulario en tarjetas de repaso espaciado bien hechas (una idea por tarjeta, preguntas activas,…
- **tutor-socratico**: Enseña con preguntas.

### Dinero (10)

- **comparador-de-compras**: Compara opciones antes de comprar algo importante (tecnología, electrodomésticos, auto, curso, servicio).
- **deudas-en-orden**: Ordena deudas personales.
- **finanzas-en-pareja**: Ayuda a parejas o familias a hablar y organizar el dinero juntos.
- **fondo-de-emergencia**: Ayuda a construir un fondo de emergencia.
- **gastos-hormiga**: Detecta gastos pequeños que suman mucho (suscripciones, delivery, comisiones, compras impulsivas), calcula su costo anual y propone…
- **ingresos-extra**: Explora formas realistas y legales de generar ingresos extra con lo que el usuario sabe, tiene y le gusta.
- **metas-de-ahorro**: Planifica metas de ahorro concretas (viaje, estudios, equipo, emergencia, regalo).
- **papeles-en-orden**: Organiza documentos personales y financieros.
- **presupuesto-vivo**: Crea y mantiene un presupuesto personal o familiar que se adapta al mes.
- **recortar-cuentas-fijas**: Revisa y baja las cuentas fijas (luz, agua, internet, celular, cable, seguros, suscripciones, gimnasio).

### Salud y hábitos (8)

- **arquitecto-de-habitos**: Ayuda a crear o dejar hábitos con un diseño realista.
- **botiquin-en-orden**: Organiza el botiquín y los medicamentos de la casa.
- **chequeos-preventivos**: Organiza un calendario general de chequeos preventivos de la familia (consultas de control, dentista, vista, vacunas según indique el…
- **cita-medica-preparada**: Prepara citas médicas, odontológicas o de especialistas.
- **cocina-de-la-semana**: Planifica las comidas de la semana con lo que hay, el presupuesto y los gustos de la casa.
- **descanso-reparador**: Ayuda a mejorar hábitos generales de descanso y sueño.
- **pausas-activas**: Diseña pausas activas para el trabajo o el estudio frente a pantallas.
- **rutina-de-movimiento**: Propone rutinas generales de actividad física y movilidad según tiempo, espacio y gustos (caminar, estiramientos, ejercicios con peso…

### Mente y bienestar (10)

- **celebrar-logros**: Ayuda a reconocer y celebrar logros propios y de otros.
- **despedidas-y-duelo**: Acompaña con cuidado tras una pérdida.
- **diario-reflexivo**: Acompaña la escritura de un diario personal.
- **estres-en-orden**: Ayuda a manejar el estrés cotidiano de forma general.
- **lista-de-vida**: Ayuda a crear y cumplir una lista de cosas por vivir (bucket list).
- **pantallas-con-medida**: Ayuda a equilibrar el uso de pantallas y redes.
- **respiracion-y-calma**: Enseña técnicas generales de respiración, relajación y atención plena para momentos de tensión, antes de dormir, de un examen o de…
- **revision-semanal**: Guía una revisión semanal de la vida y el trabajo.
- **rituales-de-paso**: Diseña rituales personales y familiares para cerrar y abrir etapas.
- **valores-y-proposito**: Ayuda a descubrir valores personales, a escribir una visión de vida y a alinear metas y decisiones con ellos, con ejercicios reflexivos…

### Hogar (16)

- **ahorro-de-energia**: Reduce el consumo de luz, gas y agua en casa.
- **auto-al-dia**: Organiza todo lo del vehículo.
- **buscar-vivienda**: Organiza la búsqueda de casa o departamento para alquilar o comprar.
- **chef-de-autor**: Crea platos y menús de autor para ocasiones especiales.
- **compras-del-mercado**: Organiza las compras del hogar.
- **cuidado-de-la-ropa**: Enseña a lavar, secar, planchar, quitar manchas y guardar ropa según tela y etiqueta, con rutina de lavandería de la casa y trucos para…
- **decoracion-con-historia**: Diseña espacios del hogar con identidad propia.
- **hogar-seguro**: Revisa la seguridad cotidiana de la casa.
- **huerto-en-casa**: Planifica huertos y plantas en casa, balcón o azotea.
- **limpieza-por-zonas**: Crea rutinas de limpieza compartidas por zonas y días, con tareas repartidas entre quienes viven en casa, tiempos cortos, productos…
- **mantenimiento-de-casa**: Crea un calendario de mantenimiento del hogar.
- **mascotas-al-dia**: Organiza el cuidado de mascotas.
- **mudanza-sin-caos**: Planifica mudanzas.
- **orden-del-hogar**: Ordena la casa por zonas con un plan realista.
- **plan-de-emergencia**: Prepara a la familia para emergencias (sismos, incendios, cortes de luz y agua, inundaciones).
- **reparaciones-guiadas**: Guía reparaciones sencillas del hogar (grifo que gotea, bisagras, desagües, pintura, muebles, enchufes sin tensión según profesional)…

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

### Juegos y ocio (15)

- **cineclub-casero**: Arma ciclos de películas y series a la medida.
- **coleccionista**: Organiza colecciones (cartas, figuras, monedas, vinilos, libros, plantas).
- **deporte-en-equipo**: Ayuda a entrenar o dirigir equipos amateurs o de niños (fútbol, vóley, básquet y otros).
- **disenador-de-juegos**: Diseña juegos originales (videojuegos, juegos de mesa, de cartas, de fiesta o educativos).
- **entrenador-competitivo**: Ayuda a mejorar en juegos competitivos y deportes electrónicos (por ejemplo MOBA como Mobile Legends, shooters o juegos de lucha).
- **escape-room-casero**: Diseña escape rooms, búsquedas del tesoro y acertijos en casa o al aire libre.
- **explorador-de-naturaleza**: Planifica salidas a la naturaleza y aficiones de observación.
- **hobby-nuevo**: Ayuda a encontrar y empezar un pasatiempo.
- **librero-personal**: Recomienda lecturas a la medida (libros, cómics, mangas, audiolibros) según gustos, ánimo y tiempo, arma retos y rutas de lectura, y…
- **maestro-de-mesa**: Prepara partidas y campañas de rol de mesa.
- **noche-de-juegos**: Organiza noches de juegos, fiestas temáticas o reuniones divertidas.
- **organizador-de-torneos**: Organiza torneos de videojuegos, deportes o juegos de mesa.
- **retos-creativos**: Inventa retos y ejercicios creativos diarios o semanales (dibujo, escritura, foto, música, código, cocina) con restricciones originales…
- **taller-manual**: Guía proyectos hechos a mano (manualidades, carpintería sencilla, cerámica en casa, encuadernación, macramé, reciclaje creativo).
- **trucos-de-magia**: Enseña trucos de magia sencillos con cartas, monedas y objetos cotidianos, con presentación, guion y práctica, para fiestas, niños o…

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
- **copias-de-seguridad**: Diseña copias de seguridad de fotos, documentos y proyectos con la regla 3-2-1 (tres copias, dos medios, una fuera de casa), con lo que…
- **ia-como-aliada**: Enseña a usar asistentes de IA en la vida diaria con criterio.
- **orden-digital**: Ordena la vida digital.
- **privacidad-personal**: Ayuda a reducir la huella de datos personales.
- **seguridad-digital**: Revisa la seguridad digital personal en general.
- **soporte-para-la-familia**: Ayuda a explicar y resolver tecnología para familiares (padres, abuelos, niños).
- **wifi-de-casa**: Mejora la red de internet de casa.

### Estilo y cuidado personal (3)

- **armario-capsula**: Ordena y diseña el armario.
- **costura-basica**: Enseña arreglos y costura básica.
- **cuidado-personal**: Arma rutinas generales de cuidado personal e imagen (higiene, cabello, piel en términos básicos, afeitado o maquillaje, uñas) según…
