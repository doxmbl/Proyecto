/*
  LOTUS ROSE · CONTENIDO DE LA PÁGINA
  Este es el ÚNICO archivo que necesitas editar.

  Cómo editarlo sin romperlo:
  1. Cambia solo lo que está entre comillas "así" o los números.
  2. Cada línea de una lista termina con una coma.
  3. Usa comillas rectas ("). El celular a veces pone comillas curvas (“ ”) y
     esas rompen el archivo. Si pasa, borra la comilla y escríbela otra vez.
  4. Si te equivocas, la página muestra arriba un aviso con la línea que debes revisar.
  5. Lo que dice EJEMPLO es de muestra. Cámbialo por tus datos o deja "" y esa parte se oculta.
  6. Para ver qué datos no se entendieron, abre tu página con ?revisar=1 al final
     de la dirección. Ejemplo: https://tu-pagina.pages.dev/?revisar=1
  7. Este archivo es público. Para los donadores usa solo alias y con su permiso.
     Nunca pongas teléfonos, correos ni nombres completos.
*/

window.CONTENIDO = {

  /* ---------- DIRECTO ----------
     enVivo: pon true cuando empieces a transmitir y false al terminar.
     plataforma: "kick", "twitch", "youtube", "facebook" o "tiktok".
     usuario: tu nombre de usuario en esa plataforma (sin la @).
       En YouTube es tu ID de canal (empieza por UC y tiene 24 letras y números).
     enlace: la dirección de tu directo o tu canal, empezando por https://
       En YouTube y Facebook puedes pegar aquí el enlace del video en vivo.
     Ejemplo para copiar:
       enVivo: true,
       plataforma: "kick",
       usuario: "tuusuario",
       enlace: "https://kick.com/tuusuario",
  */
  directo: {
    enVivo: false,
    plataforma: "kick", // EJEMPLO
    usuario: "EJEMPLO usuario",
    enlace: "EJEMPLO enlace del directo",
  },

  /* ---------- TU PERFIL ----------
     frase: la bienvenida que se lee al entrar.
     usuarioTikTok: tu @ de TikTok.
     gracias: el mensaje final para tu comunidad.
     Ejemplo para copiar:
       frase: "Bienvenida a mi valle, quédate un ratito",
       usuarioTikTok: "@tuusuario",
  */
  perfil: {
    nombre: "Lotus Rose",
    juegos: ["Mobile Legends", "Free Fire"],
    frase: "EJEMPLO: pasa, quédate un ratito en mi valle.",
    usuarioTikTok: "EJEMPLO @usuario",
    gracias: "EJEMPLO: gracias por caminar conmigo hasta la noche. Este valle es de ustedes.",
  },

  /* ---------- SEGUIDORES ----------
     cifra: cuántos tienes hoy. meta: cuántos quieres alcanzar.
     hitos: puntos intermedios que se marcan en la barra.
     Cuando sean tus números reales, cambia ejemplo: true por ejemplo: false.
     Ejemplo para copiar:
       cifra: 8500,
       meta: 10000,
       hitos: [2500, 5000, 7500],
       ejemplo: false,
  */
  seguidores: {
    cifra: 1000,
    meta: 5000,
    hitos: [2000, 3000, 4000],
    ejemplo: true,
  },

  /* ---------- HORARIO ----------
     zona: tu zona horaria. Para Perú es "America/Lima".
     dias: un renglón por cada día que transmites, con hora de 24 horas (20:00 son las 8 pm).
     Cuando sea tu horario real, cambia ejemplo: true por ejemplo: false.
     Ejemplo para copiar (una línea por día):
       { dia: "lunes", inicio: "20:00", fin: "23:00" },
  */
  horario: {
    zona: "America/Lima",
    ejemplo: true,
    dias: [
      { dia: "lunes", inicio: "20:00", fin: "23:00" },
      { dia: "miércoles", inicio: "20:00", fin: "23:00" },
      { dia: "sábado", inicio: "18:00", fin: "21:00" },
    ],
  },

  /* ---------- VIDEOS DE TIKTOK ----------
     Pega el enlace largo del video, el que tiene /video/ y un número:
       https://www.tiktok.com/@tuusuario/video/1234567890123456789
     El botón "Copiar enlace" de la app da uno corto (vm.tiktok.com). Con el corto
     el video no se puede ver dentro de la página, solo se abre en TikTok.
     Para sacar el largo: abre el corto en el navegador y copia la dirección de arriba.
     Si no quieres videos, deja la lista vacía: videos: [],
     Ejemplo para copiar:
       { titulo: "Mi mejor jugada", enlace: "https://www.tiktok.com/@tuusuario/video/1234567890123456789" },
  */
  videos: [
    { titulo: "EJEMPLO video 1", enlace: "EJEMPLO link de TikTok" },
    { titulo: "EJEMPLO video 2", enlace: "EJEMPLO link de TikTok" },
    { titulo: "EJEMPLO video 3", enlace: "EJEMPLO link de TikTok" },
  ],

  /* ---------- MONEDA ----------
     Cómo se escriben los montos: "S/", "$" o "diamantes".
  */
  moneda: "S/", // EJEMPLO

  /* ---------- RANGOS DE DONADOR ----------
     desde: el monto mínimo para tener ese rango. Van de menor a mayor.
     Cada rango tiene su insignia de flor. Se reconoce por el nombre (Brote, Capullo, Flor,
     Loto Dorado, Loto Eterno); si cambias un nombre, se elige por su lugar en la lista.
     Los montos de abajo son de EJEMPLO: pon los tuyos.
     Ejemplo para copiar:
       { nombre: "Brote", desde: 1 },
  */
  rangos: [
    { nombre: "Brote", desde: 1 },          // EJEMPLO de montos
    { nombre: "Capullo", desde: 20 },
    { nombre: "Flor", desde: 50 },
    { nombre: "Loto Dorado", desde: 100 },
    { nombre: "Loto Eterno", desde: 200 },
  ],

  /* ---------- DONADORES ----------
     La página los ordena por monto y elige sola los tres primeros.
     Usa un alias y pide permiso antes de poner a alguien.
     El mensaje es opcional. Si no hay donadores, deja: donadores: [],
     Ejemplo para copiar:
       { nombre: "AliasDelDonador", monto: 30, mensaje: "¡Sigue así!" },
  */
  donadores: [
    { nombre: "EJEMPLO Donador 1", monto: 200, mensaje: "EJEMPLO mensaje de apoyo" },
    { nombre: "EJEMPLO Donador 2", monto: 100, mensaje: "EJEMPLO mensaje: ¡qué bonito directo!" },
    { nombre: "EJEMPLO Donador 3", monto: 50, mensaje: "EJEMPLO mensaje con ñ y tildes: cariño" },
    { nombre: "EJEMPLO Donador 4", monto: 20, mensaje: "EJEMPLO mensaje corto" },
    { nombre: "EJEMPLO Donador 5", monto: 10, mensaje: "" },
  ],

  /* ---------- REDES SOCIALES ----------
     red: el nombre que se ve. Con TikTok, Instagram, YouTube, Discord, Facebook,
     Twitch o Kick sale su dibujo; con otro nombre sale un dibujo de enlace.
     enlace: la dirección completa, empezando por https://
     Ejemplo para copiar:
       { red: "Instagram", usuario: "@tuusuario", enlace: "https://www.instagram.com/tuusuario" },
  */
  redes: [
    { red: "TikTok", usuario: "EJEMPLO @usuario", enlace: "EJEMPLO enlace" },
    { red: "Instagram", usuario: "EJEMPLO @usuario", enlace: "EJEMPLO enlace" },
    { red: "YouTube", usuario: "EJEMPLO canal", enlace: "EJEMPLO enlace" },
    { red: "Discord", usuario: "EJEMPLO servidor", enlace: "EJEMPLO enlace" },
  ],

  /* ---------- EL LOTO ----------
     Cada árbol de la página guarda un pétalo de luz. Quien los toca y junta los cinco ve florecer
     el loto y, en el árbol de la noche, lee este mensaje tuyo. Con "" solo se ve la luz.
     Ejemplo para copiar:
       mensaje: "Encontraste los cinco pétalos. Gracias por mirar mi valle con calma.",
  */
  loto: {
    mensaje: "EJEMPLO: encontraste los cinco pétalos. Este árbol brilla por ti.",
  },

  /* ---------- MÚSICA Y CABALLO 3D ----------
     musica: true pone arriba, junto al menú, un botón de flor para escuchar música suave. La música
       nunca suena sola: empieza apagada y cada visitante decide. Con false no hay botón.
     caballo3D: déjalo en false. Pon true solo después de guardar tu modelo como
       modelos/caballo.glb (menos de 1 MB y con permiso de uso comercial).
       Si no se puede usar, se sigue viendo el caballo dibujado; el motivo
       aparece al abrir la página con ?revisar=1
  */
  musica: true,
  caballo3D: false,

};
