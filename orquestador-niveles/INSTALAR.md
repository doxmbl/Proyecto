# Orquestador por niveles para Claude Code

Una skill (`/orquestador`), diez agentes en seis niveles de modelo y esfuerzo, y sus guías.

| Agente | Modelo | Esfuerzo | Hace |
|---|---|---|---|
| `haiku-bajo` | Haiku 5.5 | bajo | Busca archivos y comandos; prepara las preguntas de arranque. |
| `haiku-bajo-lecciones` | Haiku 5.5 | bajo | Anota lecciones al cerrar y avisa de skills con versión nueva. |
| `haiku-medio` | Haiku 5.5 | medio | Lee y resume el proyecto; investiga el rubro en la web. |
| `sonnet-medio` | Sonnet 5.6 | medio | Escribe cambios sencillos. |
| `sonnet-alto` | Sonnet 5.6 | alto | Escribe funcionalidades y arregla bugs. |
| `sonnet-alto-revisor` | Sonnet 5.6 | alto | Revisa y corrige solo el código que cambió, con la lista de seguridad. |
| `sonnet-medio-qa` | Sonnet 5.6 | medio | Control de calidad final: funciona, móvil, velocidad. No edita. |
| `opus-medio` | Opus 5.6 | medio | Planifica tareas medianas y grandes. |
| `opus-alto` | Opus 5.6 | alto | Revisa solo lo grande o delicado (auth, pagos, datos) y lo grave. |
| `opus-alto-diseno` | Opus 5.6 | alto | Inventa una dirección de arte propia y la aplica, o rediseña pantallas enteras. |

| Guía | Para qué |
|---|---|
| `DISENO.md` | Método para que nada salga genérico: investigación del rubro, brief con concepto, tres direcciones, ejes de variedad, paleta nueva en cada proyecto con contraste comprobado, registro anti-repetición, banco de fuentes, gráficas con el estilo del proyecto, responsive, rendimiento, 3D ligero y extras (accesibilidad, SEO). |
| `PERFILES.md` | Perfiles por tipo de negocio; el diseñador lee solo el que toca. |
| `PLANTILLAS.md` | Los encargos para cada agente; el coordinador los lee solo cuando delega. |
| `SEGURIDAD.md` | Contra inyecciones y fallos comunes: SQL parametrizado, XSS, validación en servidor, CSRF, permisos, subidas, secretos, cabeceras y dependencias. Se revisa en cada entrega. |
| `SKILLS.md` | Skills recomendadas por tipo de proyecto (oficiales de Anthropic primero) y reglas para instalarlas solo con tu permiso. |

## Flujo

1. **Arranque:** lee las lecciones de trabajos anteriores y avisa si tus skills tienen versión
   nueva. En proyectos nuevos y rediseños, preguntas cortas sobre tu negocio si faltan datos, y
   propuesta de skills útiles para instalar si dices que sí.
2. **Leer e investigar:** Haiku lee el proyecto e investiga el rubro.
3. **Planificar:** Opus medio, solo en tareas medianas y grandes.
4. **Escribir:** Sonnet medio o alto según la dificultad.
5. **Revisar el código que cambió:** Sonnet alto, hasta 3 vueltas. Opus alto solo si es grande,
   delicado o grave.
6. **Diseño:** Opus alto, con la guía. Pule la pantalla entera tras un cambio, o rediseña todas
   las pantallas que pidas aunque el código esté bien.
7. **Control de calidad:** Sonnet medio comprueba que todo funciona, se ve bien en móvil y carga
   rápido; lo que falla vuelve a su paso.

8. **Cierre:** Haiku anota en `.orquestador/lecciones.md` qué funcionó y qué no. El orquestador
   te propone mejoras para sí mismo; no se reescribe solo.

Las tareas pequeñas se saltan pasos, cada encargo va al nivel más barato que lo haga bien y
ninguna revisión de código relee todo el proyecto.

## Instalar

Copia la carpeta `.claude/` de aquí en la raíz de tu repositorio (se junta con la tuya), o copia
`agents/*.md` a `~/.claude/agents/` y `skills/orquestador/` a `~/.claude/skills/` para usarlo en
todos tus proyectos. Compruébalo con `/agents`.

Los nombres no chocan con los agentes de tu doxeombl-skill, así que pueden convivir.

Añade `.orquestador/` a tu `.gitignore` si no quieres versionar los planes, el registro de diseños ni las lecciones.

## Prueba rápida (en una copia de tu repo)

1. Abre Claude Code en la copia y escribe `/agents`: deben salir los diez agentes con su modelo.
2. `/orquestador ¿dónde se crea el cliente de Supabase?` → debe usar solo `haiku-bajo` y responder.
3. `/orquestador cambia el texto del botón principal de la portada` → tamaño XS: solo `sonnet-medio`.
4. Pide a `haiku-bajo-lecciones` que escriba en `README.md`: el candado debe bloquearlo.

## Usar

```
/orquestador añade un formulario de contacto con validación
/orquestador rediseña el dashboard de ventas, se ve feo
/orquestador haz 10 webs de tiendas gaming de rubros distintos
```

## Cosas a saber

- Los agentes usan los alias `opus`, `sonnet` y `haiku`, que hoy apuntan a Opus 5.6, Sonnet 5.6
  y Haiku 5.5 y se actualizan solos. Para fijar la versión, cambia el alias por el ID completo.
- Opus 5.6 y Sonnet 5.6 necesitan Claude Code v2.1.354 o posterior.
- La variable `CLAUDE_CODE_EFFORT_LEVEL` anula el esfuerzo de todos los agentes, y
  `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1` anula su modelo. Quítalas para que se respeten los niveles.
- La investigación del rubro y la medición con Lighthouse necesitan búsqueda web y un navegador o
  Lighthouse disponibles; si no los hay, el orquestador sigue y lo dice.
- Los agentes no te hablan directamente: las preguntas de arranque y las propuestas te las hace la
  sesión principal.
