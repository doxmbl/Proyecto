/* Crear nodos sin innerHTML: el texto de contenido.js entra siempre por textContent. */

const SVG_NS = 'http://www.w3.org/2000/svg';

function agregar(nodo, hijos) {
  (hijos || []).forEach((hijo) => {
    if (hijo === null || hijo === undefined || hijo === false) return;
    nodo.appendChild(typeof hijo === 'string' ? document.createTextNode(hijo) : hijo);
  });
  return nodo;
}

export function el(etiqueta, props = {}, hijos = []) {
  const nodo = document.createElement(etiqueta);
  Object.keys(props).forEach((clave) => {
    const valor = props[clave];
    if (valor === null || valor === undefined || valor === false) return;
    if (clave === 'clase') nodo.className = valor;
    else if (clave === 'texto') nodo.textContent = valor;
    else nodo.setAttribute(clave, valor === true ? '' : String(valor));
  });
  return agregar(nodo, hijos);
}

export function svg(etiqueta, props = {}, hijos = []) {
  const nodo = document.createElementNS(SVG_NS, etiqueta);
  Object.keys(props).forEach((clave) => {
    const valor = props[clave];
    if (valor === null || valor === undefined) return;
    nodo.setAttribute(clave === 'clase' ? 'class' : clave, String(valor));
  });
  return agregar(nodo, hijos);
}

export function vaciar(nodo) {
  while (nodo.firstChild) nodo.removeChild(nodo.firstChild);
  return nodo;
}

/* Icono del sprite propio. Es adorno: el nombre siempre va escrito al lado. */
export function icono(nombre) {
  return svg('svg', { clase: 'icono', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
    [svg('use', { href: `arte/iconos.svg#${nombre}` })]);
}

/* Devuelve la URL solo si es https; cualquier otra cosa (javascript:, data:, texto suelto) es null. */
export function urlSegura(texto) {
  if (typeof texto !== 'string') return null;
  const limpio = texto.trim();
  if (!/^https:\/\//i.test(limpio)) return null;
  try {
    const url = new URL(limpio);
    return url.protocol === 'https:' && url.hostname ? url.href : null;
  } catch (error) {
    return null;
  }
}

/* Enlace externo. Sin URL válida se pinta como texto, para que un ejemplo nunca navegue. */
export function enlace(url, props, hijos) {
  const segura = urlSegura(url);
  if (!segura) {
    const clase = `${(props && props.clase) || ''} sin-enlace`.trim();
    return el('span', Object.assign({}, props, { clase }), hijos);
  }
  return el('a', Object.assign({}, props, { href: segura, target: '_blank', rel: 'noopener noreferrer' }), hijos);
}
