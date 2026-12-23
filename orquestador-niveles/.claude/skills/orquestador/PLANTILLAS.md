# Plantillas de encargo del orquestador

Cada agente empieza sin ver la conversación: rellena la plantilla que toque con datos
concretos, no con "lo de antes".

## Escribir el código

```
Tarea: <palabras del usuario>
Paso(s): <texto completo del paso, no un resumen>
Criterios de aceptación: <lista>
Contexto: <archivos clave y convenciones>
Dirección visual: <la del plan, si hay interfaz>
Comandos: tests=<...> lint=<...> tipos=<...> build=<...>
Reglas: no hagas commits ni push; no añadas dependencias que el plan no pida.
```

## Revisar el código

```
Tarea: <palabras del usuario>
Criterios de aceptación: <lista>
Archivos cambiados: <lista del informe del programador> (revisa solo esto)
Comandos: tests=<...> lint=<...> tipos=<...> build=<...>
Informe del programador: <Hecho y Desvíos del plan>
```

## Pulir el diseño

```
Modo: pulido
Tarea: <palabras del usuario>
Pantallas o componentes afectados: <rutas> (revisa la pantalla completa donde está el cambio)
Dirección visual: <la del plan, si la hay>
Investigación del rubro: <resumen, si la hay>
Marca o estilo del usuario: <lo que haya dicho, o "ninguno">
Comandos: tests=<...> lint=<...> build=<...>
```

## Rediseño

```
Modo: rediseño
Tarea: <palabras del usuario>
Pantallas: <rutas>, enteras
Negocio y público: <del informe del lector>
Investigación del rubro: <resumen>
Marca o estilo del usuario: <lo que haya dicho, o "ninguno">
Sistema existente: <tokens, fuentes, componentes>
El usuario elige dirección: sí | no
Comandos: tests=<...> lint=<...> build=<...>
```

## Control de calidad

```
Tarea: <palabras del usuario>
Flujos a probar: <los principales de la tarea>
Pantallas: <rutas>
Comandos: tests=<...> lint=<...> tipos=<...> build=<...> servidor=<...>
```
