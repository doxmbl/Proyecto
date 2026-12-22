# doxeombl skill: orquestador para Claude Code

Una skill (`/doxeombl-skill`) y seis subagentes que reparten el trabajo por modelo:

| Subagente | Modelo | Esfuerzo | Hace |
|---|---|---|---|
| `explorador` | Haiku 5.5 (`claude-haiku-5-5`) | medio | Lee código, docs y web. No cambia nada. |
| `planificador` | Opus 5.6 (`claude-opus-5-6`) | medio | Arma el plan por pasos. No cambia nada. |
| `disenador` | Opus 5.6 (`claude-opus-5-6`) | alto | Diseña y escribe la parte visual, y la comprueba con capturas. |
| `programador` | Sonnet 5.6 (`claude-sonnet-5-6`) | medio | Escribe el código. |
| `probador` | Sonnet 5.6 (`claude-sonnet-5-6`) | medio | Escribe y ejecuta los tests, y prueba en el navegador. |
| `revisor` | Opus 5.6 (`claude-opus-5-6`) | alto | Revisa y corrige: corrección, diseño, tests y seguridad. |

## Instalar

**Solo en un proyecto:** copia la carpeta `.claude/` de aquí a la raíz del repositorio
(se junta con tu `.claude/` actual; no pisa tus otras skills).

```
.claude/
  agents/explorador.md
  agents/planificador.md
  agents/disenador.md
  agents/probador.md
  agents/programador.md
  agents/revisor.md
  skills/doxeombl-skill/SKILL.md
```

**En todos tus proyectos:** copia `agents/*.md` a `~/.claude/agents/` y
`skills/doxeombl-skill/` a `~/.claude/skills/doxeombl-skill/`.

Claude Code detecta los agentes nuevos sin reiniciar. Compruébalo con `/agents`.

Opcional: añade `.orquestador/` a tu `.gitignore` si no quieres versionar los planes y el mapa
del proyecto que guarda en tareas medianas y grandes.

## Usar

```
/doxeombl-skill añade inicio de sesión con email y contraseña usando Supabase
```

También puedes pedirlo con tus palabras ("usa el orquestador para...") o llamar a un agente
suelto con `@agent-revisor revisa mis cambios`.

El orquestador mide la tarea y se salta pasos cuando no hacen falta:

- **Pregunta:** solo explora y responde.
- **XS** (un typo, un texto): solo programa.
- **S:** programa, prueba y revisa.
- **M:** explora, planifica, programa, prueba y revisa.
- **L:** explora en paralelo, planifica, te pide aprobar el plan y luego programa, prueba y revisa por fases.

Si la tarea toca la interfaz, el `disenador` entra antes del programador y vuelve a mirar el
resultado después. Si es solo visual, no hace falta programador. En pantallas nuevas o rediseños te
enseña dos o tres propuestas para que elijas.

La revisión se repite hasta 3 vueltas: el revisor arregla lo pequeño él mismo y devuelve lo
grande al programador. Nunca hace commits ni push si no se lo pides.

## Cosas a saber

- **Más calidad:** si el programador falla mucho en tareas difíciles, sube su `effort` a `high`.
- El diseñador usa tus skills de diseño si existen en `.claude/skills/` (`frontend-design`,
  `el-orfebre`, `refactoring-ui`, `color-system`, `tipografo`...).
- **La sesión principal también cuenta.** El coordinador es el modelo con el que abres Claude
  Code. Solo reparte trabajo, así que Sonnet basta para coordinar; los agentes usan su propio
  modelo igual.
- **Variables que lo anulan:** si tienes definida `CLAUDE_CODE_EFFORT_LEVEL`, manda sobre el
  esfuerzo de todos los agentes. Si tienes `CLAUDE_CODE_SUBAGENT_MODEL_FORCE=1`, se ignora el
  modelo de los agentes. Quítalas para que se respete este reparto.
- **Fuera de la API de Anthropic** (Bedrock, Vertex), cambia los ID de modelo por los de tu
  proveedor, o pon los alias `opus`, `sonnet` y `haiku`.
- **Para que siga siempre a la última versión** en vez de quedarse en una versión fija, cambia
  `model: claude-opus-5-6` por `model: opus` (y lo mismo con sonnet y haiku).
- **Coste:** el revisor y el diseñador, en Opus alto, son la parte más cara. Si quieres ahorrar,
  baja su `effort` a `medium` en `revisor.md` o `disenador.md`.
- El revisor usa tus skills de revisión si existen en `.claude/skills/` (`differential-review`,
  `sharp-edges`, `supply-chain-risk-auditor`, `verification-before-completion`).
