/*
  Piezas compartidas de la escena: ruido pintado, texturas desde lienzos, cintas y materiales.

  Las capas planas (agua, sauce, neblina, luz) se colocan en píxeles CSS del lienzo, con el
  origen arriba a la izquierda, para que coincidan con el dibujo de la base. Solo los lotos
  usan la cámara en perspectiva.
*/
import * as THREE from '../../vendor/three/0.188.0/three.mjs';

export { THREE };

export const GLSL_PANTALLA = /* glsl */`
uniform vec2 uTam;
vec4 aPantalla(vec2 p) { return vec4(p.x / uTam.x * 2.0 - 1.0, 1.0 - p.y / uTam.y * 2.0, 0.0, 1.0); }
`;

/* Azar con semilla: el mismo dibujo en cada visita. */
export function azarCon(semilla) {
  let s = semilla % 2147483647 || 1;
  const azar = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  azar.entre = (a, b) => a + azar() * (b - a);
  return azar;
}

export const suave = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/* "rgb(1, 2, 3)" o "#010203" a un Vector3 en sRGB: los shaders pintan sin convertir. */
export function aColor(texto, destino = new THREE.Vector3()) {
  if (texto.startsWith('#')) {
    const n = parseInt(texto.slice(1), 16);
    return destino.set(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
  }
  const [r, g, b] = texto.match(/\d+/g).map(Number);
  return destino.set(r / 255, g / 255, b / 255);
}

/* Ruido repetible de tres octavas en dos canales: es la "pincelada" de agua, niebla y corteza. */
export function texturaRuido(lado = 128) {
  const datos = new Uint8Array(lado * lado * 4);
  const canal = (semilla) => {
    const azar = azarCon(semilla);
    const rejilla = [8, 16, 32].map((n) => ({ n, v: Array.from({ length: n * n }, azar) }));
    return (x, y) => rejilla.reduce((suma, { n, v }, o) => {
      const gx = (x / lado) * n;
      const gy = (y / lado) * n;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = suave(0, 1, gx - ix);
      const fy = suave(0, 1, gy - iy);
      const en = (a, b) => v[((b % n) * n) + (a % n)];
      const arriba = en(ix, iy) + (en(ix + 1, iy) - en(ix, iy)) * fx;
      const abajo = en(ix, iy + 1) + (en(ix + 1, iy + 1) - en(ix, iy + 1)) * fx;
      return suma + (arriba + (abajo - arriba) * fy) * [0.57, 0.29, 0.14][o];
    }, 0);
  };
  const r = canal(11);
  const g = canal(97);
  for (let y = 0; y < lado; y += 1) {
    for (let x = 0; x < lado; x += 1) {
      const i = (y * lado + x) * 4;
      datos[i] = r(x, y) * 255;
      datos[i + 1] = g(x, y) * 255;
      datos[i + 3] = 255;
    }
  }
  const textura = new THREE.DataTexture(datos, lado, lado, THREE.RGBAFormat);
  textura.wrapS = THREE.RepeatWrapping;
  textura.wrapT = THREE.RepeatWrapping;
  textura.magFilter = THREE.LinearFilter;
  textura.minFilter = THREE.LinearMipmapLinearFilter;
  textura.generateMipmaps = true;
  textura.needsUpdate = true;
  return textura;
}

export function lienzo(ancho, alto) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(ancho));
  c.height = Math.max(1, Math.round(alto));
  return c;
}

export function texturaDe(canvas) {
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.NoColorSpace;
  textura.generateMipmaps = false;
  textura.minFilter = THREE.LinearFilter;
  return textura;
}

/* Material propio: transparente, a doble cara y sin profundidad salvo que se pida. */
export function material(opciones) {
  return new THREE.ShaderMaterial(Object.assign({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
  }, opciones));
}

export function malla(geometria, mat, orden) {
  const objeto = new THREE.Mesh(geometria, mat);
  objeto.renderOrder = orden;
  objeto.frustumCulled = false;
  return objeto;
}

export function geometria(atributos, indices) {
  const g = new THREE.BufferGeometry();
  Object.keys(atributos).forEach((nombre) => {
    const { datos, tam } = atributos[nombre];
    g.setAttribute(nombre, new THREE.Float32BufferAttribute(datos, tam));
  });
  g.setIndex(indices);
  return g;
}

/* Cambia la geometría de una malla liberando la anterior. */
export function cambiarGeometria(objeto, nueva) {
  objeto.geometry.dispose();
  objeto.geometry = nueva;
}

/*
  Cintas en píxeles a partir de líneas con grosor: ramas, hilos, tallos, pasto.
  Cada tira: { puntos: [[x, y]], ancho: u => px, dato: [a, b] }.
  aCinta = (lado -1..1, avance 0..1, dato a, dato b).
*/
export function cintas(tiras) {
  const pos = [];
  const cinta = [];
  const indices = [];
  tiras.forEach(({ puntos, ancho, dato = [0, 0] }) => {
    const base = pos.length / 3;
    const ultimo = puntos.length - 1;
    puntos.forEach(([x, y], i) => {
      const antes = puntos[Math.max(0, i - 1)];
      const despues = puntos[Math.min(ultimo, i + 1)];
      const dx = despues[0] - antes[0];
      const dy = despues[1] - antes[1];
      const largo = Math.hypot(dx, dy) || 1;
      const u = i / ultimo;
      const medio = ancho(u) / 2;
      pos.push(x - (dy / largo) * medio, y + (dx / largo) * medio, 0, x + (dy / largo) * medio, y - (dx / largo) * medio, 0);
      cinta.push(-1, u, dato[0], dato[1], 1, u, dato[0], dato[1]);
      if (i < ultimo) {
        const a = base + i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    });
  });
  return geometria({ position: { datos: pos, tam: 3 }, aCinta: { datos: cinta, tam: 4 } }, indices);
}

/* Puntos de una curva cúbica (cuatro puntos de control). */
export function cubica(p, pasos) {
  return Array.from({ length: pasos + 1 }, (_, i) => {
    const u = i / pasos;
    const v = 1 - u;
    return [0, 1].map((k) => v * v * v * p[0][k] + 3 * v * v * u * p[1][k] + 3 * v * u * u * p[2][k] + u * u * u * p[3][k]);
  });
}

/* Cuadrados en píxeles: cada uno { x, y, w, h, dato }. aUv va de 0 a 1 dentro del cuadrado. */
export function cuadros(lista) {
  const pos = [];
  const uv = [];
  const dato = [];
  const indices = [];
  lista.forEach((q, k) => {
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([u, v]) => {
      pos.push(q.x + q.w * u, q.y + q.h * v, 0);
      uv.push(u, v);
      dato.push(q.dato || 0);
    });
    const a = k * 4;
    indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  });
  return geometria({ position: { datos: pos, tam: 3 }, aUv: { datos: uv, tam: 2 }, aDato: { datos: dato, tam: 1 } }, indices);
}
