# Cómo evoluciona la colección

## Versiones

Versión semántica en `metadata.version` de cada SKILL.md:

- **PATCH** (1.0.0 → 1.0.1): redacción, ejemplos, aclaraciones.
- **MINOR** (1.0.1 → 1.1.0): pasos o reglas nuevas sin cambiar qué hace.
- **MAJOR** (1.1.0 → 2.0.0): cambia el flujo, el nombre, los argumentos o lo que entrega.

Cada cambio va al principio de `CHANGELOG.md` con fecha.

## Lecciones (`APRENDIZAJES.md`)

Una línea por lección: `- AAAA-MM-DD · lección · por qué`. Tipos:

| Tipo | Se convierte en |
|---|---|
| Corrección | Cambio de la regla o paso que fallaba |
| Preferencia tuya | Regla por defecto, en tus palabras |
| Técnica que funcionó | Opción o ejemplo |
| Caso raro | Nota, sin complicar el flujo |

Las skills nunca se reescriben solas: proponen la lección, tú dices sí, y `evolucionador` aplica los cambios con tu visto bueno.

## Memoria compartida (en tu computadora)

| Archivo | Quién lo usa |
|---|---|
| `~/.claude/orfebre/bitacora.md` | `el-orfebre`, `paleta-con-alma` y `tipografo`: gemas, paletas y tipografías ya usadas, para no repetir |
| `~/.claude/orfebre/vigia.md` | `vigia-de-skills`: qué se revisó y cuándo |
| `~/.claude/orfebre/brujula.md` | `brujula-de-vida`: pedidos sin skill; al tercero igual, se propone forjar una |
| `~/.claude/skills-respaldo/` | `evolucionador`: copias antes de cada cambio |

## Calendario sugerido

- Cada uso: una lección si la hay.
- Cada mes: `/evolucionador todas` para ver qué skills acumularon lecciones.
- Cada uno a tres meses: `/vigia-de-skills <área>` en las áreas que más usas.
- Cuando algo no tiene skill: `/forja-de-skills`.

## Retirar

Nada se borra: una skill que ya no se usa pasa a `coleccion/_archivo/` con una nota de por qué.

## Qué es automático y qué no

- **Automático en cada uso:** leer las lecciones al empezar y proponer una nueva al terminar (se guarda con tu sí).
- **Requiere ejecutar `/evolucionador`:** cambiar el texto de una skill y subir su versión. Ninguna skill se reescribe sola mientras nadie la usa.
- **Programable:** una tarea programada mensual puede correr el ciclo por ti:
  1. Revisa `APRENDIZAJES.md` de todas las skills y prepara las versiones nuevas.
  2. Corre `vigia-de-skills` en las dos áreas que más usas y anota ideas.
  3. Deja todo en una rama nueva del repo con un resumen de cambios.
  4. Tú lo revisas y decides qué se fusiona. Nada se aplica sin tu sí.
