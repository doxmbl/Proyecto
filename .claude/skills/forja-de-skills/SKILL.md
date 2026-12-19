---
name: forja-de-skills
description: "Crea skills nuevas para la colección propia, con el mismo estilo y las mismas reglas: descripción clara de cuándo usarla, pasos concretos, reglas para que el resultado no salga genérico, versión, CHANGELOG y APRENDIZAJES para que evolucione. Comprueba que no repita una skill existente."
when_to_use: "Cuando el usuario escribe /forja-de-skills, pide crear una skill nueva, convertir algo que hace a menudo en una skill, o llenar un hueco que detectó evolucionador. Para mejorar una skill que ya existe, usa evolucionador."
argument-hint: "[qué debe hacer la skill nueva]"
metadata:
  version: "1.0.0"
  area: nucleo
---

# Forja de skills

Encargo: $ARGUMENTS

## 1. ¿Hace falta?

Lista las skills instaladas (`.claude/skills/` y `~/.claude/skills/`) y lee sus descripciones.
Si una ya cubre el encargo, dilo y propone mejorarla con `evolucionador` en vez de crear otra.

## 2. Entrevista corta

Pregunta, como mucho tres cosas a la vez:

- Qué pide el usuario en sus palabras cuando quiere esto (frases reales: servirán para la descripción).
- Qué entrega la skill al terminar (archivo, texto, plan, código) y con qué formato.
- Qué la haría mala o genérica (lo que no quiere ver).

Si ya hay una conversación donde el usuario hizo esto a mano, sácalo de ahí antes de preguntar.

## 3. Diseña

- **Nombre:** minúsculas con guiones, en español, que diga el oficio (`regalo-con-sentido`, no `regalos-helper`).
- **Descripción:** qué hace y cuándo usarla, con las palabras que el usuario usaría. Menos de 1024 caracteres.
- **when_to_use:** frases que la activan y cuándo no hace falta.
- **Cuerpo:** pasos numerados y concretos; una sección "Para que no salga genérico" con reglas propias del tema; el formato de entrega; reglas de seguridad si toca dinero, salud, datos de otras personas o publicar.
- **Progresión:** si pasa de unas 300 líneas, mueve el detalle a `references/` y enlázalo desde el SKILL.md.
- Sin scripts ni llamadas de red salvo que de verdad hagan falta; si hacen falta, explícalos y pide el sí del usuario.

## 4. Forja

Crea la carpeta con:

```
<nombre>/
  SKILL.md          (frontmatter con name, description, when_to_use, argument-hint, metadata.version "1.0.0" y metadata.area)
  CHANGELOG.md      (## 1.0.0 · AAAA-MM-DD · Primera versión)
  APRENDIZAJES.md   (vacío con sus secciones)
```

Termina el SKILL.md con la sección "Evolución" igual que las demás skills de la colección.
Si existe un `catalogo.json` o un README de la colección, añade la skill nueva ahí.

## 5. Prueba

Escribe tres peticiones de ejemplo: dos que deberían activarla y una parecida que no. Comprueba
mentalmente, o con el usuario, que la descripción distingue los casos. Ajusta y entrega con un
resumen de una línea por archivo.

## Ejemplo de uso

> Hazme una skill para planear los almuerzos del colegio de mis hijos.

## Evolución

- Al empezar, lee `APRENDIZAJES.md` junto a esta skill si existe: sus lecciones mandan sobre tus costumbres.
- Al terminar, si el usuario corrigió algo o algo funcionó especialmente bien, propón en una línea añadirlo a `APRENDIZAJES.md` (fecha, lección, por qué) y añádelo solo si dice que sí. Los cambios a este SKILL.md los hace la skill `evolucionador`, con su visto bueno.
