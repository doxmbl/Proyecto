# Lotus Rose: guía para usar tu página

Esta guía está pensada para quien nunca ha publicado una página. Este archivo es **público**
(cualquiera puede abrirlo en tu web), así que no escribas aquí nada privado.

El único archivo que necesitas tocar en el día a día es **`contenido.js`**.

## 1. Qué hay en cada sitio

```
lotus-rose/
  contenido.js      TUS DATOS: directo, horario, videos, donadores, redes (el que editas)
  index.html        la página
  404.html          la página de "no encontrado"
  LEEME.md          esta guía
  LICENCIAS.md      de dónde sale cada cosa
  _headers          reglas de seguridad para Cloudflare (no lo toques)
  robots.txt        permiso para que los buscadores la lean
  arte/             los dibujos de cada paisaje, separados en piezas para que se muevan
  imagenes/         icono y la imagen que se ve al compartir el enlace
  fuentes/          las dos letras de la página
  css/              colores, tamaños y animaciones
  js/               el funcionamiento (el caballo, los árboles, el loto, la música...)
  modelos/          aquí va el caballo 3D si algún día lo añades
  vendor/           la librería del caballo 3D opcional (no la toques)
```

## 2. Publicar gratis en Cloudflare Pages

Cloudflare tiene un plan gratuito para páginas como esta. Los nombres de los botones pueden
cambiar un poco con el tiempo.

1. Crea una cuenta en https://dash.cloudflare.com/sign-up y confirma tu correo.
2. En el menú, entra en **Workers & Pages** y pulsa **Create**.
3. Elige **Pages** (a veces es un enlace pequeño, "Looking to deploy Pages?") y luego
   **Connect to Git**.
4. Autoriza a Cloudflare a leer tu GitHub y elige el repositorio donde está la página. El
   repositorio **puede ser privado**.
5. En la configuración pon exactamente esto:
   - **Production branch** (rama de producción): la rama donde está la página terminada. Hoy el
     repositorio no tiene rama `main`; la web está en `claude/amazing-ramanujan-ho4ws5`. Si más
     adelante la juntan en `main`, cambia aquí la rama.
   - **Framework preset**: `None`
   - **Build command**: déjalo vacío
   - **Build output directory**: `lotus-rose`
6. Pulsa **Save and Deploy**. Al terminar te da una dirección como
   `https://algo.pages.dev`. Esa es tu página.

Desde ahora, **cada cambio que guardes en esa rama se publica solo** en unos minutos.

Si un cambio sale mal, en Cloudflare (**Deployments**) puedes volver a una publicación anterior.

## 3. Editar `contenido.js` desde el celular

1. Abre https://github.com en el navegador del celular (no en la app) e inicia sesión.
2. Entra en tu repositorio. Arriba a la izquierda elige la **misma rama** del paso 2.
3. Abre la carpeta `lotus-rose` y luego `contenido.js`.
4. Pulsa el **lápiz** (editar). Si no lo ves, pide en el navegador "ver como computadora".
5. Cambia solo lo que está entre comillas `"así"` o los números.
6. Pulsa **Commit changes** y deja marcado "Commit directly to the ... branch". Confirma.
7. Espera unos minutos y recarga tu página.

Para no romper nada: usa comillas rectas `"` (el celular a veces pone `“ ”`), y no borres las
comas del final de cada línea. Si algo queda mal escrito, la página te avisa arriba con la línea.
Abre tu dirección con `?revisar=1` al final para ver qué datos no se entendieron.

## 4. Encender y apagar "EN VIVO" desde el celular

1. Abre `contenido.js` como en el paso 3.
2. Arriba, en `directo`, cambia `enVivo: false,` por `enVivo: true,`
3. Guarda con **Commit changes**. En unos minutos la página muestra que estás en directo.
4. **Al terminar**, vuelve a ponerlo en `false` y guarda otra vez.

La página no detecta tu directo sola: se enciende y se apaga con esa palabra.

## 5. Lo que hace tu página

- **El caballo** acompaña a quien visita de arriba a abajo: camina, trota o galopa según lo rápido
  que se baje, da la vuelta al subir y se tumba bajo el árbol de la noche. Si lo tocan, relincha; si
  tocan el suelo, va hasta ahí.
- **Los árboles** se mueven por partes al tocarlos: ramas, copa y racimos, y sueltan sus hojas.
- **El loto** de la cabecera: cada lugar guarda un pétalo de luz en su árbol. Con los cinco, el loto
  florece y el árbol de la noche muestra **tu mensaje**. Cámbialo en `contenido.js`, en
  `loto: { mensaje: "..." }`. El avance se guarda solo en el teléfono de cada visitante.
- **Si a alguien le sale todo quieto**, es que su teléfono tiene activado "reducir movimiento" o el
  ahorro de batería. La página lo avisa y ofrece el botón "Despertarlo".

## 6. El caballo 3D (opcional)

La página ya trae un caballo dibujado. Si quieres un modelo en 3D, son tres pasos:

1. **Descarga** el paquete "Ultimate Animated Animals" de Quaternius (https://quaternius.com) y
   comprueba que trae un caballo.
2. **Confirma la licencia** en lo que descargaste: debe decir **CC0** (uso libre, también
   comercial). Si no lo dice, no lo uses. Anótalo en `LICENCIAS.md`.
3. Guarda el caballo como `modelos/caballo.glb` y, en `contenido.js`, pon `caballo3D: true,`

Lo que la página admite de verdad:

- Archivo **`.glb`** de **menos de 1 MB** y que cargue en menos de 10 segundos. Si la descarga
  viene en `.gltf` o `.fbx`, hay que convertirlo (por ejemplo con el programa gratuito Blender). Si
  pesa más, al exportarlo deja solo las animaciones de abajo.
- **Sin** compresión Draco ni Meshopt.
- **Sin texturas**: la página lo pinta entero de color perla.
- Mirando hacia **+Z** (lo normal al exportar a glTF).
- Las animaciones se reconocen por su nombre, en español o en inglés: `reposo` o `Idle`, `paso` o
  `Walk`, `galope` o `Gallop` (también `Run`), y `tumbado` o `Lying`. Tienen que ser "en el sitio":
  el caballo mueve las patas sin avanzar; de llevarlo por la pantalla se encarga la página.
- Con ellas reposa, camina o galopa según lo rápido que se baje la página, como el dibujado (sin
  trotar, saltar ni oler las flores: eso solo lo hace el dibujo).
  Si solo trae la de caminar o la de galopar, usa esa para las dos; si no trae ninguna, se queda en
  su sitio. Sin la de tumbarse, por la noche descansa de pie.

Esto se ha probado con un modelo sencillo hecho para las pruebas, no con el de Quaternius. Cuando
pongas el tuyo, míralo en la página antes de compartirla.

Si no cumple algo, se sigue viendo el caballo dibujado. Abre la página con `?revisar=1` para
ver el motivo.

## 7. Datos de muestra que faltan por completar

Todo lo que dice **EJEMPLO** es inventado. En `contenido.js`:

- `directo`: plataforma, usuario y enlace.
- `perfil`: frase, usuario de TikTok y mensaje de gracias.
- `loto`: el mensaje para quien junta los cinco pétalos.
- `seguidores`: cifra, meta, hitos, y al final `ejemplo: false`.
- `horario`: tus días y horas, y `ejemplo: false`.
- `videos`: el título y el enlace largo de cada video de TikTok.
- `moneda` y `rangos`: los montos de cada rango.
- `donadores`: quítalos o pon los tuyos.
- `redes`: usuario y enlace de cada una.

Lo que dejes en `""` o como lista vacía `[]` no se muestra.

## 8. Donadores: con permiso y con alias

`contenido.js` es público. Antes de poner a alguien, **pídele permiso** y usa un **alias**.
Nunca escribas nombres completos, teléfonos, correos ni datos de pago. Si alguien te pide que
lo quites, bórralo y guarda.

## 9. Después de publicar: la vista previa al compartir

Cuando ya tengas tu dirección, abre `index.html` (como en el paso 3) y, cerca del principio:

1. En `<meta property="og:image" content="imagenes/compartir.jpg">` pon la dirección completa,
   por ejemplo `https://tu-pagina.pages.dev/imagenes/compartir.jpg`.
2. Verás dos líneas comentadas (`canonical` y `og:url`). Quita `<!--` y `-->` y cambia
   `TU-PAGINA.pages.dev` por tu dirección.

Sin esto, WhatsApp, TikTok o Discord pueden no mostrar la imagen al compartir.

## 10. Recursos externos y licencias

El detalle está en [LICENCIAS.md](LICENCIAS.md). En resumen: las letras (Italiana y Figtree) y la
librería three.js se sirven desde tu propia página; los dibujos, las animaciones y la música se
hicieron para ella. Los reproductores de TikTok, Kick, Twitch, YouTube y Facebook solo se
conectan cuando el visitante los toca.
