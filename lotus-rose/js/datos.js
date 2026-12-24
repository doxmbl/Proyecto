/*
  Valida y ordena window.CONTENIDO. Regla única: un dato ausente o vacío oculta su parte,
  y uno mal escrito también, pero queda anotado en `avisos` (se ven con ?revisar=1).
  Funciones puras: no tocan la página, así se pueden probar desde Node.
*/
import { urlSegura } from './dom.js';
import { PLATAFORMAS } from './plataformas.js';
import { DIAS, zonaValida, leerHora } from './horario.js';

export const esEjemplo = (texto) => /^EJEMPLO/.test(String(texto || '').trim());

const esObjeto = (valor) => valor !== null && typeof valor === 'object' && !Array.isArray(valor);

function texto(valor, maximo = 2000) {
  if (typeof valor !== 'string' && typeof valor !== 'number') return '';
  return String(valor).trim().slice(0, maximo);
}

function numero(valor) {
  if (typeof valor === 'number') return Number.isFinite(valor) && valor >= 0 ? valor : null;
  if (typeof valor === 'string' && /^\s*\d+([.,]\d{1,2})?\s*$/.test(valor)) {
    return Number(valor.trim().replace(',', '.'));
  }
  return null;
}

function lista(valor, nombre, avisos) {
  if (valor === undefined || valor === null || valor === '') return [];
  if (Array.isArray(valor)) return valor;
  avisos.push(`"${nombre}" debe ser una lista entre corchetes [ ].`);
  return [];
}

/* Enlace de una red, video o directo: https, o un EJEMPLO que se muestra sin navegar. */
function leerEnlace(valor, donde, avisos) {
  const crudo = texto(valor);
  if (!crudo || esEjemplo(crudo)) return { url: null, ejemplo: esEjemplo(crudo) };
  const url = urlSegura(crudo);
  if (!url) avisos.push(`El enlace de ${donde} no es válido. Debe empezar por https://`);
  return { url, ejemplo: false };
}

/* Los enlaces cortos (vm. y vt.) no traen el número del video. */
export function leerTikTok(enlace) {
  const url = urlSegura(enlace);
  if (!url) return null;
  const partes = new URL(url);
  const host = partes.hostname.toLowerCase();
  if (host !== 'tiktok.com' && !host.endsWith('.tiktok.com')) return null;
  const hallado = partes.pathname.match(/\/video\/(\d{8,25})(\/|$)/);
  return { url, id: host === 'vm.tiktok.com' || host === 'vt.tiktok.com' ? null : (hallado ? hallado[1] : null) };
}

function leerDirecto(crudo, avisos) {
  const d = esObjeto(crudo) ? crudo : {};
  const plataforma = texto(d.plataforma, 20).toLowerCase();
  const conocida = Object.prototype.hasOwnProperty.call(PLATAFORMAS, plataforma);
  if (plataforma && !conocida) {
    avisos.push(`La plataforma "${plataforma}" no se reconoce. Usa kick, twitch, youtube, facebook o tiktok.`);
  }
  let usuario = texto(d.usuario, 80);
  const ejemploUsuario = esEjemplo(usuario);
  if (ejemploUsuario) usuario = '';
  usuario = usuario.replace(/^@/, '');
  if (usuario && !/^[A-Za-z0-9_.-]{1,60}$/.test(usuario)) {
    avisos.push('El usuario del directo solo puede tener letras, números, punto, guion y guion bajo.');
    usuario = '';
  }
  const enlace = leerEnlace(d.enlace, 'tu directo', avisos);
  const enVivo = d.enVivo === true;
  if (d.enVivo !== undefined && typeof d.enVivo !== 'boolean') {
    avisos.push('enVivo debe ser true o false, sin comillas.');
  }
  return {
    enVivo,
    plataforma: conocida ? plataforma : null,
    usuario: usuario || null,
    enlace: enlace.url,
    ejemplo: ejemploUsuario || enlace.ejemplo,
  };
}

function leerSeguidores(crudo, avisos) {
  if (!esObjeto(crudo)) return null;
  if (crudo.cifra === undefined || crudo.cifra === '') return null;
  const cifra = numero(crudo.cifra);
  if (cifra === null) {
    avisos.push('La cifra de seguidores debe ser un número, sin puntos ni letras.');
    return null;
  }
  let meta = numero(crudo.meta);
  if (meta === null && crudo.meta !== undefined && crudo.meta !== '') {
    avisos.push('La meta de seguidores debe ser un número.');
  }
  if (meta !== null && meta <= 0) meta = null;
  const hitos = lista(crudo.hitos, 'hitos', avisos)
    .map(numero)
    .filter((hito) => hito !== null && meta !== null && hito > 0 && hito < meta);
  return { cifra: Math.round(cifra), meta: meta === null ? null : Math.round(meta), hitos, ejemplo: crudo.ejemplo === true };
}

function leerHorario(crudo, avisos) {
  const h = esObjeto(crudo) ? crudo : {};
  const zona = texto(h.zona, 60);
  const filas = lista(h.dias, 'dias', avisos);
  if (!zona || !filas.length) return null;
  if (!zonaValida(zona)) {
    avisos.push(`La zona horaria "${zona}" no existe. Para Perú es America/Lima.`);
    return null;
  }
  const dias = [];
  filas.forEach((fila, i) => {
    const f = esObjeto(fila) ? fila : {};
    const nombre = texto(f.dia, 20).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const dia = DIAS.indexOf(nombre);
    const inicio = leerHora(texto(f.inicio, 5));
    const fin = leerHora(texto(f.fin, 5));
    if (dia < 0 || inicio === null || (f.fin && fin === null)) {
      avisos.push(`El renglón ${i + 1} del horario tiene un día u hora mal escritos.`);
      return;
    }
    dias.push({ dia, inicio, fin });
  });
  return dias.length ? { zona, dias, ejemplo: h.ejemplo === true } : null;
}

function leerVideos(crudo, avisos) {
  const videos = [];
  lista(crudo, 'videos', avisos).forEach((fila, i) => {
    const f = esObjeto(fila) ? fila : { enlace: fila };
    const titulo = texto(f.titulo, 120);
    const enlace = texto(f.enlace);
    if (!enlace) return;
    if (esEjemplo(enlace)) {
      videos.push({ titulo: titulo || 'EJEMPLO video', url: null, id: null, ejemplo: true });
      return;
    }
    const video = leerTikTok(enlace);
    if (!video) {
      avisos.push(`El video ${i + 1} no es un enlace de TikTok que empiece por https://`);
      return;
    }
    videos.push({ titulo: titulo || `Video ${videos.length + 1}`, url: video.url, id: video.id, ejemplo: false });
  });
  return videos;
}

function leerRangos(crudo, avisos) {
  const rangos = [];
  lista(crudo, 'rangos', avisos).forEach((fila, i) => {
    const f = esObjeto(fila) ? fila : {};
    const nombre = texto(f.nombre, 40);
    const desde = numero(f.desde);
    if (!nombre) return;
    if (desde === null) {
      avisos.push(`El rango ${i + 1} necesita un número en "desde", sin letras ni símbolos.`);
      return;
    }
    rangos.push({ nombre, desde });
  });
  return rangos.sort((a, b) => a.desde - b.desde);
}

function leerDonadores(crudo, avisos) {
  const donadores = [];
  lista(crudo, 'donadores', avisos).forEach((fila, i) => {
    const f = esObjeto(fila) ? fila : {};
    const nombre = texto(f.nombre, 60);
    const monto = numero(f.monto);
    if (!nombre) return;
    if (monto === null) {
      avisos.push(`El monto del donador ${i + 1} debe ser un número, sin letras ni símbolos.`);
      return;
    }
    donadores.push({ nombre, monto, mensaje: texto(f.mensaje, 1500), orden: i });
  });
  /* Empates: gana el que está antes en el archivo. */
  return donadores.sort((a, b) => b.monto - a.monto || a.orden - b.orden);
}

function leerRedes(crudo, avisos) {
  const redes = [];
  lista(crudo, 'redes', avisos).forEach((fila) => {
    const f = esObjeto(fila) ? fila : {};
    const red = texto(f.red, 30);
    if (!red || !texto(f.enlace)) return;
    const enlace = leerEnlace(f.enlace, red, avisos);
    if (!enlace.url && !enlace.ejemplo) return;
    redes.push({ red, usuario: texto(f.usuario, 60), url: enlace.url, ejemplo: enlace.ejemplo });
  });
  return redes;
}

function leerInterruptor(valor, nombre, avisos) {
  if (valor !== undefined && typeof valor !== 'boolean') avisos.push(`${nombre} debe ser true o false, sin comillas.`);
  return valor === true;
}

export function normalizar(crudo) {
  const avisos = [];
  const c = esObjeto(crudo) ? crudo : {};
  const perfil = esObjeto(c.perfil) ? c.perfil : {};
  return {
    perfil: {
      nombre: texto(perfil.nombre, 40) || 'Lotus Rose',
      juegos: lista(perfil.juegos, 'juegos', avisos).map((j) => texto(j, 40)).filter(Boolean),
      frase: texto(perfil.frase, 240),
      usuarioTikTok: texto(perfil.usuarioTikTok, 60),
      gracias: texto(perfil.gracias, 400),
    },
    directo: leerDirecto(c.directo, avisos),
    seguidores: leerSeguidores(c.seguidores, avisos),
    horario: leerHorario(c.horario, avisos),
    videos: leerVideos(c.videos, avisos),
    moneda: texto(c.moneda, 20),
    rangos: leerRangos(c.rangos, avisos),
    donadores: leerDonadores(c.donadores, avisos),
    redes: leerRedes(c.redes, avisos),
    loto: { mensaje: texto(esObjeto(c.loto) ? c.loto.mensaje : '', 280) },
    musica: leerInterruptor(c.musica, 'musica', avisos),
    caballo3D: leerInterruptor(c.caballo3D, 'caballo3D', avisos),
    avisos,
  };
}
