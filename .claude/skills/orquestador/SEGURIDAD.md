# Seguridad del orquestador

La leen los programadores al escribir y los revisores (`sonnet-alto-revisor` y `opus-alto`) en
**cada entrega**, sobre el código que cambió. Autenticación, permisos, pagos y datos personales
siempre cuentan como delicados: ahí revisa `opus-alto`.

## 1. Inyecciones

- **SQL:** solo consultas parametrizadas, el ORM o el cliente oficial (por ejemplo `supabase-js`).
  Nunca construir SQL juntando texto con datos del usuario. En funciones de base de datos con SQL
  dinámico, usar `format()` con `%I` para nombres y `%L` para valores, o `EXECUTE ... USING`.
- **Comandos del sistema:** nunca pasar entrada del usuario a una shell. Si hace falta ejecutar
  algo, lista de argumentos sin shell y lista blanca de valores.
- **Rutas de archivos:** normalizar, comprobar que quedan dentro de la carpeta permitida, rechazar
  `..`, rutas absolutas y nombres raros.
- **Plantillas, NoSQL, LDAP, expresiones regulares:** no meter datos del usuario sin escapar;
  nada de `eval`, `new Function`, `setTimeout` con texto ni plantillas compiladas desde datos.
- **SSRF:** si el servidor pide una URL que da el usuario, lista blanca de dominios y bloqueo de
  direcciones internas.

## 2. XSS (inyección en la página)

- Mostrar datos con `textContent`, el escape automático del framework o nodos creados a mano.
  Nada de `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `v-html` ni
  `dangerouslySetInnerHTML` con datos del usuario.
- Si de verdad hace falta HTML del usuario, limpiarlo con una librería probada (por ejemplo DOMPurify).
- Enlaces y `src` con datos del usuario: solo `https:` (y `mailto:` o `tel:` si toca); nunca `javascript:`.
- Cabecera **Content-Security-Policy** que limite scripts a orígenes propios, sin `unsafe-inline`
  cuando se pueda.

## 3. Formularios y peticiones

- **Validar en el servidor o en la base de datos**, no solo en el navegador: tipo, longitud,
  formato, rango y lista blanca. Un esquema (por ejemplo zod, pydantic) mejor que validaciones sueltas.
- **CSRF:** cookies de sesión con `SameSite=Lax` o `Strict`, `Secure` y `HttpOnly`, y token CSRF o
  comprobación de `Origin` en acciones que cambian datos.
- **Abuso:** límite de intentos en login, registro, recuperación y formularios públicos; captcha
  o Turnstile y un campo trampa en formularios abiertos.
- **Subidas de archivos:** comprobar tipo por contenido (no por la extensión), tamaño máximo,
  nombre aleatorio, guardar fuera de la carpeta pública o en storage con políticas, nunca ejecutar.

## 4. Autenticación y permisos

- Comprobar permisos **en el servidor o en la base de datos** en cada petición (por ejemplo RLS
  activada con políticas por operación). Ocultar un botón no es seguridad.
- Evitar IDOR: que nadie pueda ver o cambiar datos de otro cambiando un id en la URL o la petición.
- Contraseñas solo con el proveedor de auth o con argon2 o bcrypt; nunca guardadas en claro.
- Sesiones que caducan; cerrar sesión de verdad.

## 5. Secretos y datos

- Ninguna clave, token ni contraseña en el código ni en el repositorio: variables de entorno y
  `.gitignore`. En el navegador solo claves públicas (por ejemplo la anon key de Supabase, nunca
  la `service_role`).
- Logs y mensajes de error sin datos personales, tokens ni detalles internos; al usuario, un
  mensaje claro y genérico.
- Solo pedir y guardar los datos personales que hacen falta.

## 6. Pagos

- El precio y el total se calculan en el servidor, nunca se aceptan del navegador.
- Webhooks con firma verificada y procesamiento idempotente.

## 7. Cabeceras y dependencias

- Cabeceras: `Content-Security-Policy`, `Strict-Transport-Security`, `X-Content-Type-Options:
  nosniff`, `Referrer-Policy`, `frame-ancestors` (o `X-Frame-Options`), y CORS solo para los
  orígenes que lo necesitan.
- Dependencias: archivo de bloqueo versionado, nada de paquetes desconocidos o abandonados,
  `npm audit`, `pip-audit` o el equivalente cuando exista, e `integrity` en scripts de CDN.
  Si existe la skill `supply-chain-risk-auditor`, úsala al añadir dependencias.

## Lista para cada entrega

- [ ] Ninguna consulta, comando o ruta construida con texto del usuario sin parametrizar o validar.
- [ ] Ningún dato del usuario pintado como HTML sin limpiar.
- [ ] Validación en servidor o base de datos de todo lo que entra.
- [ ] Permisos comprobados en servidor o base de datos; sin IDOR.
- [ ] CSRF y límite de intentos en lo que cambia datos o es público.
- [ ] Subidas controladas.
- [ ] Sin secretos en el código, en el cliente ni en los logs.
- [ ] Cabeceras de seguridad y dependencias revisadas si el cambio las toca.
