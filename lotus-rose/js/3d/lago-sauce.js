/*
  El sauce llorón: tronco y ramas como cintas curvas con corteza sombreada, y cortinas de hojas
  que el viento mece. Sigue las mismas curvas que arte/a/sauce.webp (caja de 420 x 720), para
  que al aparecer el 3D el árbol no cambie de sitio.
*/
import { THREE, GLSL_PANTALLA, material, malla, cintas, cubica, cambiarGeometria, azarCon } from './comun.js';
import { GLSL_SACUDIDA } from './clima-comun.js';

const GLSL_VIENTO = /* glsl */`
uniform float uTiempo, uViento, uAmp;
${GLSL_SACUDIDA}
float mecer(float u, float fase) {
  float onda = sin(uTiempo * 1.2 + fase + u * 2.4) * 0.65 + sin(uTiempo * 0.47 + fase * 1.7 + 1.0) * 0.35;
  return onda * u * u * (0.35 + uViento) * uAmp;
}
`;

/* Las hojas que cruzan el nombre quedan en silueta: es la sombra del sauce y las letras se leen. */
const GLSL_SILUETA = /* glsl */`
uniform vec4 uSombra;
varying vec2 vPx;
vec3 enSilueta(vec3 c) {
  vec2 q = abs(vPx - uSombra.xy) / max(uSombra.zw, vec2(1.0));
  float letras = (1.0 - smoothstep(1.0, 1.3, q.x)) * (1.0 - smoothstep(1.0, 1.5, q.y));
  return mix(c, vec3(0.26, 0.19, 0.37), letras * 0.82);
}
`;

const VERTICE_RAMA = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta;
varying vec4 vCinta;
varying vec2 vPx;
void main() { vCinta = aCinta; vPx = position.xy; gl_Position = aPantalla(position.xy); }
`;
const FRAGMENTO_RAMA = /* glsl */`
uniform vec3 uTinte;
uniform float uDia;
uniform sampler2D uRuido;
varying vec4 vCinta;
${GLSL_SILUETA}
void main() {
  float l = vCinta.x;
  float veta = texture(uRuido, vec2(l * 0.16 + vCinta.z * 0.13, vCinta.y * 2.6 + vCinta.z * 0.31)).r;
  vec3 c = mix(vec3(0.15, 0.09, 0.23), vec3(0.33, 0.21, 0.42), smoothstep(-0.9, 0.6, l + (veta - 0.5) * 1.6));
  c *= 0.78 + 0.44 * veta;
  c = mix(c, vec3(0.80, 0.55, 0.66), smoothstep(0.5, 1.0, l) * (0.18 + 0.5 * uDia));
  gl_FragColor = vec4(enSilueta(c * uTinte), 1.0);
}
`;

const VERTICE_HILO = /* glsl */`
${GLSL_PANTALLA}
${GLSL_VIENTO}
attribute vec4 aCinta; // lado, avance, fase, tono
varying vec4 vCinta;
varying vec2 vPx;
void main() {
  vCinta = aCinta;
  vec2 p = position.xy;
  p.x += mecer(aCinta.y, aCinta.z) + sacudida(p, uTiempo) * 11.0 * aCinta.y;
  vPx = p;
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_HILO = /* glsl */`
uniform vec3 uTinte;
varying vec4 vCinta;
${GLSL_SILUETA}
void main() {
  vec3 c = vCinta.w > 0.5 ? vec3(0.25, 0.33, 0.38) : vec3(0.37, 0.50, 0.46);
  gl_FragColor = vec4(enSilueta(c * uTinte), 0.9);
}
`;

const VERTICE_SAUCE = /* glsl */`
${GLSL_PANTALLA}
${GLSL_VIENTO}
attribute vec2 aAncla;
attribute vec4 aForma; // giro, largo, tono, avance en su hilo
attribute float aFase;
varying vec2 vHoja;
varying float vTono;
varying vec2 vPx;
void main() {
  vHoja = position.xy;
  vTono = aForma.z;
  float giro = aForma.x + sin(uTiempo * 1.7 + aFase * 3.0 + aForma.w * 9.0) * 0.16 * (0.4 + uViento);
  vec2 local = mat2(cos(giro), sin(giro), -sin(giro), cos(giro)) * (position.xy * aForma.y);
  vec2 p = aAncla + local + vec2(mecer(aForma.w, aFase) + sacudida(aAncla, uTiempo) * 11.0 * aForma.w, 0.0);
  vPx = p;
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_SAUCE = /* glsl */`
uniform vec3 uTinte;
uniform float uDia;
varying vec2 vHoja;
varying float vTono;
${GLSL_SILUETA}
void main() {
  vec3 c = vTono < 0.5 ? vec3(0.57, 0.70, 0.58) : (vTono < 1.5 ? vec3(0.38, 0.52, 0.49) : vec3(0.25, 0.33, 0.39));
  c *= vHoja.x < 0.0 ? 0.82 : 1.06;
  c *= mix(0.86, 1.12, vHoja.y);
  c = mix(c, vec3(0.80, 0.87, 0.70), (1.0 - smoothstep(0.0, 0.035, abs(vHoja.x))) * 0.35);
  c = mix(c, vec3(0.95, 0.80, 0.54), smoothstep(0.04, 0.22, vHoja.x) * step(vTono, 1.5) * uDia * 0.45);
  gl_FragColor = vec4(enSilueta(c * uTinte), 1.0);
}
`;

/* Curvas, grosor inicial y final: las del dibujo, más dos raíces. */
const RAMAS = [
  [[[-10, 720], [40, 500], [-14, 300], [26, 90]], 62, 30],
  [[[14, 130], [20, 20], [130, -10], [250, 24]], 30, 5],
  [[[10, 210], [60, 96], [120, 80], [190, 112]], 18, 3],
  [[[-4, 660], [22, 490], [2, 330], [20, 170]], 11, 3],
  [[[4, 668], [20, 694], [44, 702], [72, 712]], 22, 2],
  [[[96, 26], [130, 18], [150, 40], [160, 66]], 8, 2],
];

function repartir() {
  const azar = azarCon(29);
  const hilos = [];
  const hojas = [];
  for (let i = 0; i < 46; i += 1) {
    const fondo = i < 16;
    const x = i < 28 ? azar.entre(-6, 190) : azar.entre(30, 285);
    const y = azar.entre(-14, 80) + Math.max(0, x - 180) * 0.1;
    const largo = azar.entre(90, 390) * (1 - x / 520);
    const curva = azar.entre(6, 34);
    const fase = azar.entre(0, 6.28);
    const en = (u) => [x + 2 * (1 - u) * u * curva + u * u * curva * 0.55, y + 2 * (1 - u) * u * largo * 0.3 + u * u * largo];
    hilos.push({ en, fase, fondo });
    for (let u = 0.06; u < 1; u += 12 / largo) {
      const tono = fondo ? 2 : (azar() < 0.36 ? 0 : 1);
      hojas.push({ punto: en(u), u, fase, giro: azar.entre(-0.55, 0.55), largo: azar.entre(16, 26), tono });
    }
  }
  return { hilos, hojas };
}

export function crearSauce(ctx) {
  const { comunes } = ctx;
  const uAmp = { value: 6 };
  const uniforms = {
    uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte,
    uDia: comunes.uDia, uRuido: comunes.uRuido, uAmp, uSombra: ctx.sombra,
    uSacude: comunes.uSacude, uSacudeMas: comunes.uSacudeMas,
  };
  const ramas = malla(new THREE.BufferGeometry(), material({ vertexShader: VERTICE_RAMA, fragmentShader: FRAGMENTO_RAMA, uniforms }), 11);
  const hilos = malla(new THREE.BufferGeometry(), material({ vertexShader: VERTICE_HILO, fragmentShader: FRAGMENTO_HILO, uniforms }), 12);
  const hojas = malla(new THREE.InstancedBufferGeometry(), material({ vertexShader: VERTICE_SAUCE, fragmentShader: FRAGMENTO_SAUCE, uniforms }), 13);
  const piezas = [ramas, hilos, hojas];
  ctx.grupo.add(...piezas);

  let total = 0;

  return {
    medir({ sauce }) {
      const s = sauce.w / 420;
      const aqui = ([x, y]) => [sauce.x + x * s, sauce.y + y * s];
      uAmp.value = 22 * s;

      cambiarGeometria(ramas, cintas(RAMAS.map(([puntos, grueso, fino], k) => ({
        puntos: cubica(puntos.map(aqui), 28),
        ancho: (u) => (grueso + (fino - grueso) * u) * s * (1 + Math.sin(u * 19 + k) * 0.07),
        dato: [k, 0],
      }))));

      const reparto = repartir();
      cambiarGeometria(hilos, cintas(reparto.hilos.map(({ en, fase, fondo }) => ({
        puntos: Array.from({ length: 13 }, (_, i) => aqui(en(i / 12))),
        ancho: () => Math.max(0.8, 1.3 * s),
        dato: [fase, fondo ? 1 : 0],
      }))));

      /* Hoja almendrada, como abanico desde el tallo. */
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(
        [0, 0, 0, 0.2, 0.26, 0, 0.18, 0.62, 0, 0, 1.1, 0, -0.18, 0.62, 0, -0.2, 0.26, 0], 3));
      g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
      const anclas = [];
      const formas = [];
      const fases = [];
      /* Barajadas: al bajar la calidad se aclara toda la copa por igual. */
      const azar = azarCon(83);
      const lista = reparto.hojas.map((h) => [azar(), h]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      lista.forEach((h) => {
        anclas.push(...aqui(h.punto));
        formas.push(h.giro, h.largo * Math.max(s, 0.55), h.tono, h.u);
        fases.push(h.fase);
      });
      g.setAttribute('aAncla', new THREE.InstancedBufferAttribute(new Float32Array(anclas), 2));
      g.setAttribute('aForma', new THREE.InstancedBufferAttribute(new Float32Array(formas), 4));
      g.setAttribute('aFase', new THREE.InstancedBufferAttribute(new Float32Array(fases), 1));
      total = lista.length;
      g.instanceCount = total;
      cambiarGeometria(hojas, g);
    },
    calidad(nivel) {
      hojas.geometry.instanceCount = Math.ceil(total * (nivel.particulas < 0.5 ? 0.6 : 1));
    },
    destruir() {
      piezas.forEach((p) => { p.geometry.dispose(); p.material.dispose(); });
    },
  };
}
