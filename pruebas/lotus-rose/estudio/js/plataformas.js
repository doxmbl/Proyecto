/*
  Reglas de cada plataforma, en un solo sitio y sin tocar la página.
  `reproductorDe` devuelve { src, minimo } o null cuando solo se puede ofrecer el enlace.
*/
export const PLATAFORMAS = {
  kick: 'Kick',
  twitch: 'Twitch',
  youtube: 'YouTube',
  facebook: 'Facebook',
  tiktok: 'TikTok',
};

/* Twitch exige un marco mínimo de 400 x 300. */
export const MINIMO_TWITCH = { ancho: 400, alto: 300 };

function idDeVideoYouTube(enlace) {
  if (!enlace) return null;
  const url = new URL(enlace);
  const host = url.hostname.replace(/^(www|m)\./, '');
  let id = null;
  if (host === 'youtu.be') id = url.pathname.slice(1);
  else if (host === 'youtube.com') {
    const ruta = url.pathname.match(/^\/(live|embed)\/([^/]+)/);
    id = ruta ? ruta[2] : url.searchParams.get('v');
  }
  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
}

function esVideoDeFacebook(enlace) {
  if (!enlace) return false;
  const url = new URL(enlace);
  const host = url.hostname.replace(/^(www|m|web)\./, '');
  if (host === 'fb.watch') return true;
  return host === 'facebook.com' && /\/videos?\/|\/watch|\/live/.test(url.pathname);
}

export function reproductorDe({ plataforma, usuario, enlace }, dominio) {
  if (plataforma === 'kick' && usuario) {
    return { src: `https://player.kick.com/${encodeURIComponent(usuario)}` };
  }
  if (plataforma === 'twitch' && usuario && dominio) {
    return {
      src: `https://player.twitch.tv/?channel=${encodeURIComponent(usuario)}&parent=${encodeURIComponent(dominio)}`,
      minimo: MINIMO_TWITCH,
    };
  }
  if (plataforma === 'youtube') {
    const id = idDeVideoYouTube(enlace);
    if (id) return { src: `https://www.youtube-nocookie.com/embed/${id}` };
    if (usuario && /^UC[A-Za-z0-9_-]{22}$/.test(usuario)) {
      return { src: `https://www.youtube.com/embed/live_stream?channel=${usuario}` };
    }
  }
  if (plataforma === 'facebook' && esVideoDeFacebook(enlace)) {
    return { src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(enlace)}&show_text=false` };
  }
  return null; // TikTok en directo no se puede incrustar.
}

/* Enlace directo para "Ver el directo": el que puso ella o, si no, el canal de la plataforma. */
export function paginaDe({ plataforma, usuario, enlace }) {
  if (enlace) return enlace;
  if (!usuario) return null;
  const nombre = encodeURIComponent(usuario);
  if (plataforma === 'kick') return `https://kick.com/${nombre}`;
  if (plataforma === 'twitch') return `https://www.twitch.tv/${nombre}`;
  if (plataforma === 'youtube') {
    return /^UC[A-Za-z0-9_-]{22}$/.test(usuario)
      ? `https://www.youtube.com/channel/${nombre}/live` : `https://www.youtube.com/@${nombre}/live`;
  }
  if (plataforma === 'facebook') return `https://www.facebook.com/${nombre}`;
  if (plataforma === 'tiktok') return `https://www.tiktok.com/@${nombre}/live`;
  return null;
}
