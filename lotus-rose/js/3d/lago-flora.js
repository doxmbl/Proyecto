/*
  Plano medio y primer plano: lotos de pétalos curvados, hojas de nenúfar, la orilla del caballo,
  pasto, juncos, tallos y pétalos que flotan. Los lotos viven en perspectiva (la cámara mira en
  horizontal y el horizonte coincide con el del dibujo); lo demás se coloca en píxeles.
*/
import {
  THREE, GLSL_PANTALLA, material, malla, geometria, cuadros, cintas, cambiarGeometria,
  lienzo, texturaDe, azarCon,
} from './comun.js';

/* ───── Lotos ───── */
const VERTICE_LOTO = /* glsl */`
attribute vec3 aCentro;
attribute vec4 aDatos; // largo, azimut, corona (0 fuera, 1 dentro, 2 estambres), cuál
uniform vec3 uAbre;
uniform float uEspejo, uTiempo;
varying vec3 vN, vPos;
varying vec2 vPetalo;
varying vec2 vDatos; // corona, azimut

vec3 punto(float u, float v, float abre) {
  float largo = aDatos.x;
  float az = aDatos.y;
  float corona = aDatos.z;
  vec3 fuera = vec3(cos(az), 0.0, sin(az));
  vec3 lado = vec3(-sin(az), 0.0, cos(az));
  float inicio, curva, radio, alto, ancho, tramo;
  if (corona < 0.5) {
    inicio = mix(1.30, 0.20, abre); curva = mix(0.95, 1.05, abre); radio = 0.10; alto = 0.0; ancho = 0.34; tramo = 1.0;
  } else if (corona < 1.5) {
    inicio = mix(1.42, 0.60, abre); curva = mix(0.55, 0.80, abre); radio = 0.06; alto = 0.05; ancho = 0.25; tramo = 0.78;
  } else {
    inicio = mix(1.55, 1.05, abre); curva = 0.4; radio = 0.05; alto = 0.16; ancho = 0.04; tramo = mix(0.24, 0.40, abre);
  }
  float medio = inicio + curva * u * u / 3.0;
  float giro = inicio + curva * u * u;
  float a = ancho * pow(max(sin(3.14159265 * pow(u, 0.72)), 0.0), 0.8) + (corona < 1.5 ? 0.08 * (1.0 - u) : 0.02);
  a *= mix(0.86, 1.0, abre);
  vec3 dentro = -sin(giro) * fuera + vec3(0.0, cos(giro), 0.0);
  vec3 p = fuera * (radio + tramo * u * cos(medio)) + vec3(0.0, alto + tramo * u * sin(medio), 0.0);
  p += lado * v * a + dentro * v * v * a * 0.55;
  return p * largo;
}

void main() {
  float u = position.x;
  float v = position.y;
  float abre = aDatos.w < 0.5 ? uAbre.x : (aDatos.w < 1.5 ? uAbre.y : uAbre.z);
  vec3 p = punto(u, v, abre);
  float uu = clamp(u, 0.02, 0.97);
  vec3 base = punto(uu, v, abre);
  vec3 alU = punto(uu + 0.02, v, abre) - base;
  vec3 alV = punto(uu, v + 0.04, abre) - base;
  vN = cross(alV, alU); // apunta hacia la cara interior
  vec3 mundo = aCentro + p;
  mundo.y += sin(uTiempo * 0.9 + aCentro.x * 3.0) * 0.012 * aDatos.x;
  if (uEspejo > 0.5) {
    mundo.y = -mundo.y * 0.9;
    mundo.x += sin(uTiempo * 1.6 + mundo.y * 14.0) * 0.03 * aDatos.x;
  }
  vPos = mundo;
  vPetalo = vec2(u, v);
  vDatos = aDatos.zy;
  gl_Position = projectionMatrix * viewMatrix * vec4(mundo, 1.0);
}
`;

const FRAGMENTO_LOTO = /* glsl */`
uniform float uEspejo, uBrillo;
uniform vec3 uTinte, uSuelo;
uniform sampler2D uRuido;
varying vec3 vN, vPos;
varying vec2 vPetalo;
varying vec2 vDatos;

void main() {
  float u = vPetalo.x;
  float v = vPetalo.y;
  vec3 n = normalize(vN);
  vec3 vista = normalize(cameraPosition - vPos);
  bool interior = dot(n, vista) > 0.0;
  if (!interior) n = -n;
  float luz = dot(n, normalize(vec3(0.75, 0.62, 0.34))) * 0.5 + 0.5;

  vec3 c;
  if (vDatos.x > 1.5) {
    c = mix(vec3(0.93, 0.70, 0.34), vec3(1.0, 0.93, 0.66), smoothstep(0.55, 0.95, u));
  } else {
    if (interior) {
      c = mix(vec3(1.0, 0.94, 0.90), vec3(0.98, 0.74, 0.83), smoothstep(0.08, 0.55, u));
      c = mix(c, vec3(0.90, 0.47, 0.66), smoothstep(0.62, 1.0, u));
    } else {
      c = mix(vec3(0.93, 0.57, 0.73), vec3(0.97, 0.68, 0.77), smoothstep(0.0, 0.5, u));
      c = mix(c, vec3(0.76, 0.36, 0.60), smoothstep(0.55, 1.0, u));
    }
    /* Venas y nervio central, como pinceladas claras. */
    float venas = pow(0.5 + 0.5 * cos(v * 17.0 + u * 2.0), 10.0) * smoothstep(0.12, 0.35, u) * (1.0 - u);
    c = mix(c, vec3(1.0, 0.94, 0.95), venas * 0.45 + (1.0 - smoothstep(0.0, 0.09, abs(v))) * (1.0 - u) * 0.3);
    if (interior) c = mix(c, vec3(1.0, 0.85, 0.56), (1.0 - smoothstep(0.04, 0.50, u)) * 0.72);
  }

  /* Tres tonos: sombra lila, medio y luz cálida del lado del sol. */
  c = mix(c * vec3(0.72, 0.60, 0.86), c, smoothstep(0.22, 0.62, luz));
  c = mix(c, vec3(1.0, 0.93, 0.86), smoothstep(0.74, 1.0, luz) * 0.42);
  c = mix(c, vec3(1.0, 0.91, 0.93), smoothstep(0.74, 1.0, abs(v)) * 0.6 * step(vDatos.x, 1.5));
  c += vec3(1.0, 0.78, 0.45) * uBrillo * (1.0 - u) * (interior ? 0.6 : 0.16);
  c *= 0.93 + 0.14 * texture(uRuido, vec2(v * 0.23 + vDatos.y * 0.19, u * 0.55)).r;
  c *= uTinte;

  float alfa = 1.0;
  if (uEspejo > 0.5) {
    if (vDatos.x > 1.5) discard; // los estambres no se reflejan: parecían una mancha
    c = mix(c, uSuelo, 0.42);
    alfa = 0.26 * (1.0 - smoothstep(0.0, 0.85, -vPos.y));
  }
  gl_FragColor = vec4(c, alfa);
}
`;

function geometriaLotos(lotos) {
  const U = 12;
  const V = 6;
  const pos = [];
  const centro = [];
  const datos = [];
  const indices = [];
  lotos.forEach(({ x, y, z, largo, cual, estambres }) => {
    const coronas = [[0, 7, Math.PI / 2], [1, 7, Math.PI / 2 + Math.PI / 7]];
    if (estambres) coronas.push([2, 11, 0.2]);
    coronas.forEach(([corona, cuantos, desfase]) => {
      for (let i = 0; i < cuantos; i += 1) {
        const az = desfase + (i * Math.PI * 2) / cuantos;
        const base = pos.length / 3;
        for (let a = 0; a <= U; a += 1) {
          for (let b = 0; b <= V; b += 1) {
            pos.push(a / U, (b / V) * 2 - 1, 0);
            centro.push(x, y, z);
            datos.push(largo, az, corona, cual);
            if (a < U && b < V) {
              const k = base + a * (V + 1) + b;
              indices.push(k, k + 1, k + V + 1, k + 1, k + V + 2, k + V + 1);
            }
          }
        }
      }
    });
  });
  return geometria({
    position: { datos: pos, tam: 3 }, aCentro: { datos: centro, tam: 3 }, aDatos: { datos, tam: 4 },
  }, indices);
}

/* ───── Hojas de nenúfar ───── */
const VERTICE_HOJA = /* glsl */`
attribute vec3 aLocal; // x, z dentro del disco y fase
uniform float uTiempo;
varying vec3 vLocal;
void main() {
  vLocal = aLocal;
  vec3 p = position;
  p.y += sin(uTiempo * 0.8 + aLocal.z) * 0.008;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENTO_HOJA = /* glsl */`
uniform vec3 uTinte;
uniform sampler2D uRuido;
varying vec3 vLocal;
void main() {
  float r = length(vLocal.xy);
  float a = atan(vLocal.y, vLocal.x);
  float grano = texture(uRuido, vLocal.xy * 0.34 + vLocal.z).r;
  vec3 c = mix(vec3(0.27, 0.43, 0.44), vec3(0.50, 0.68, 0.56), smoothstep(0.05, 0.95, r + (grano - 0.5) * 0.6));
  float vena = pow(abs(cos(a * 6.0 + vLocal.z)), 40.0) * smoothstep(0.08, 0.3, r) * (1.0 - smoothstep(0.65, 0.95, r));
  c = mix(c, vec3(0.70, 0.83, 0.70), vena * 0.6);
  c = mix(c, vec3(0.78, 0.88, 0.72), smoothstep(0.86, 0.99, r) * (0.35 + 0.5 * smoothstep(-0.2, 0.9, vLocal.x)));
  c *= mix(0.74, 1.0, smoothstep(0.0, 0.42, r));
  gl_FragColor = vec4(c * uTinte, 1.0);
}
`;

function geometriaHojas(hojas) {
  const PUNTOS = 30;
  const azar = azarCon(31);
  const pos = [];
  const local = [];
  const indices = [];
  hojas.forEach(({ x, z, radio, muesca }, k) => {
    const base = pos.length / 3;
    const fase = k * 1.9;
    pos.push(x, 0.012, z);
    local.push(0, 0, fase);
    for (let i = 0; i <= PUNTOS; i += 1) {
      const a = muesca + 0.24 + (i / PUNTOS) * (Math.PI * 2 - 0.48);
      const r = 1 + Math.sin(a * 5 + k) * 0.035 + azar.entre(-0.02, 0.02);
      pos.push(x + Math.cos(a) * r * radio, 0.012 + radio * 0.02, z + Math.sin(a) * r * radio);
      local.push(Math.cos(a) * r, Math.sin(a) * r, fase);
      if (i) indices.push(base, base + i, base + i + 1);
    }
  });
  return geometria({ position: { datos: pos, tam: 3 }, aLocal: { datos: local, tam: 3 } }, indices);
}

/* ───── Orilla, pasto, juncos y tallos ───── */
const VERTICE_ORILLA = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aUv;
varying vec2 vUv;
void main() { vUv = aUv; gl_Position = aPantalla(position.xy); }
`;
const FRAGMENTO_ORILLA = /* glsl */`
uniform sampler2D uMapa, uRuido;
uniform vec3 uTinte;
varying vec2 vUv;
void main() {
  vec4 c = texture(uMapa, vec2(vUv.x, 1.0 - vUv.y));
  float grano = texture(uRuido, vUv * vec2(1.6, 0.6)).r;
  /* Flores un tono por debajo del loto y con volumen: acompañan, no compiten. */
  float flor = smoothstep(0.10, 0.24, c.r - c.g);
  vec3 t = mix(c.rgb, mix(vec3(0.93, 0.66, 0.74), vec3(0.62, 0.40, 0.58), smoothstep(0.30, 0.75, vUv.y + (grano - 0.5) * 0.5)), flor * 0.8);
  /* Canto encendido por la luz rasante y borde de abajo deshecho en el agua. */
  float canto = c.a - texture(uMapa, vec2(vUv.x - 0.004, 1.0 - vUv.y + 0.026)).a;
  t = mix(t, vec3(0.98, 0.84, 0.62), clamp(canto, 0.0, 1.0) * (1.0 - flor) * (0.15 + 0.7 * smoothstep(0.35, 0.65, grano)));
  float abajo = 1.0 - smoothstep(0.62, 0.90, vUv.y + (grano - 0.5) * 0.35);
  float punta = 1.0 - smoothstep(0.88, 0.99, vUv.x + (grano - 0.5) * 0.12);
  gl_FragColor = vec4(t * uTinte * (0.80 + 0.40 * grano), c.a * abajo * punta);
}
`;

const VERTICE_PASTO = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta;
uniform float uTiempo, uViento;
varying vec4 vCinta;
void main() {
  vCinta = aCinta;
  vec2 p = position.xy;
  float flexible = aCinta.z > 2.5 ? 0.0 : 1.0; // los tallos no se mueven
  p.x += sin(uTiempo * 1.5 + aCinta.w + p.x * 0.03) * aCinta.y * aCinta.y * (1.4 + 4.0 * uViento) * flexible;
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_PASTO = /* glsl */`
uniform vec3 uTinte;
varying vec4 vCinta;
void main() {
  vec3 c = vCinta.z < 0.5 ? vec3(0.56, 0.68, 0.58) : (vCinta.z < 1.5 ? vec3(0.43, 0.60, 0.54)
    : (vCinta.z < 2.5 ? vec3(0.75, 0.87, 0.75) : vec3(0.42, 0.29, 0.47)));
  c *= mix(0.6, 1.08, vCinta.y) * (1.0 + 0.14 * vCinta.x);
  gl_FragColor = vec4(c * uTinte, 1.0);
}
`;

/* Una brizna desde (x, y), de la altura y la inclinación dadas. Colores 0-2 se mecen; 3 es tallo quieto. */
function brizna(x, y, alto, inclina, grueso, color, fase) {
  const puntos = Array.from({ length: 7 }, (_, i) => {
    const u = i / 6;
    return [x + inclina * u * u, y - alto * u * (1 - 0.12 * u * Math.abs(inclina) / (alto || 1))];
  });
  return { puntos, ancho: (u) => grueso * (1 - u * 0.92), dato: [color, fase] };
}

function briznas(plano) {
  const azar = azarCon(53);
  const tiras = [];
  const { orilla, sauce, capullos, W, loto } = plano;

  /* Sobre la orilla, el mismo reparto que el dibujo. */
  const sx = orilla.w / 420;
  const sy = orilla.h / 110;
  for (let i = 0; i < 46; i += 1) {
    const x = azar.entre(24, 396);
    const y = 36 + Math.abs(x - 210) * 0.1 + azar.entre(0, 30);
    tiras.push(brizna(orilla.x + x * sx, orilla.y + y * sy, azar.entre(9, 20) * sy, azar.entre(-7, 8) * sx,
      2.4 * sx, Math.floor(azar.entre(0, 3)), azar.entre(0, 6)));
  }
  /* Juncos al pie del sauce y en el borde derecho: primer plano. */
  const s = sauce.w / 420;
  const macizo = (cx, cy, cuantas, alto, abre) => {
    for (let i = 0; i < cuantas; i += 1) {
      tiras.push(brizna(cx + azar.entre(-abre, abre), cy + azar.entre(-4, 6), azar.entre(0.5, 1) * alto,
        azar.entre(-0.45, 0.45) * alto * 0.7, azar.entre(2.2, 4.2), i % 3, azar.entre(0, 6)));
    }
  };
  macizo(sauce.x + 16 * s, sauce.y + sauce.h, 22, 62 * Math.max(0.7, s), 30 * s + 8);
  macizo(W - 6, loto.y + loto.h + 14, 14, loto.h * 0.55, 16);

  /* Tallos de los capullos, del agua a la flor. */
  const c = capullos.w / 260;
  [[52, 92, 54, 58], [204, 96, 204, 84]].forEach(([x0, y0, x1, y1]) => {
    const puntos = Array.from({ length: 6 }, (_, i) => {
      const u = i / 5;
      return [capullos.x + (x0 + (x1 - x0) * u - Math.sin(u * Math.PI) * 5) * c, capullos.y + (y0 + (y1 - y0) * u) * c];
    });
    tiras.push({ puntos, ancho: () => 3.4 * Math.max(0.7, c), dato: [3, 0] });
  });
  return cintas(tiras);
}

/* ───── Pétalos que flotan ───── */
const VERTICE_FLOTANTE = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aEsquina;
attribute vec4 aFlota; // x, y, tamaño, fase
uniform float uTiempo;
varying vec2 vUv;
void main() {
  vUv = aEsquina;
  float x = mod(aFlota.x + uTiempo * (5.0 + mod(aFlota.w * 7.0, 6.0)) + 24.0, uTam.x + 48.0) - 24.0;
  float y = aFlota.y + sin(uTiempo * 0.7 + aFlota.w) * 2.0;
  float g = aFlota.w + sin(uTiempo * 0.35 + aFlota.w) * 0.8;
  vec2 l = mat2(cos(g), sin(g), -sin(g), cos(g)) * (aEsquina * aFlota.z);
  gl_Position = aPantalla(vec2(x, y) + l * vec2(1.0, 0.45));
}
`;
const FRAGMENTO_FLOTANTE = /* glsl */`
uniform vec3 uTinte;
varying vec2 vUv;
void main() {
  float borde = (1.0 - vUv.x * vUv.x) * 0.62 - abs(vUv.y - vUv.x * vUv.x * 0.2);
  if (borde <= 0.0) discard;
  vec3 c = mix(vec3(0.88, 0.52, 0.70), vec3(1.0, 0.84, 0.89), smoothstep(-0.8, 0.9, vUv.x));
  gl_FragColor = vec4(c * uTinte, smoothstep(0.0, 0.1, borde) * 0.95);
}
`;

function geometriaFlotantes(plano, cuantos) {
  const azar = azarCon(71);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Array(12).fill(0), 3));
  g.setAttribute('aEsquina', new THREE.Float32BufferAttribute([-1, -1, 1, -1, -1, 1, 1, 1], 2));
  g.setIndex([0, 1, 2, 1, 3, 2]);
  const datos = [];
  const desde = plano.nombre.y1 + 46;
  const hasta = Math.min(plano.H * 0.86, plano.loto.y + plano.loto.h + 30);
  for (let i = 0; i < cuantos; i += 1) {
    const u = azar();
    datos.push(azar.entre(0, plano.W), desde + u * (hasta - desde), 4 + u * 6, azar.entre(0, 6.28));
  }
  g.setAttribute('aFlota', new THREE.InstancedBufferAttribute(new Float32Array(datos), 4));
  g.instanceCount = cuantos;
  return g;
}

export function crearFlora(ctx) {
  const { comunes } = ctx;
  const comun = { uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uTinte: comunes.uTinte, uRuido: comunes.uRuido };

  const mapaOrilla = { value: null };
  const orilla = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE_ORILLA, fragmentShader: FRAGMENTO_ORILLA, uniforms: Object.assign({ uMapa: mapaOrilla }, comun),
  }), 3);
  const pasto = malla(new THREE.BufferGeometry(), material({ vertexShader: VERTICE_PASTO, fragmentShader: FRAGMENTO_PASTO, uniforms: comun }), 4);
  const hojas = malla(new THREE.BufferGeometry(), material({ vertexShader: VERTICE_HOJA, fragmentShader: FRAGMENTO_HOJA, uniforms: comun }), 5);

  const uAbre = { value: new THREE.Vector3(0.1, 0.1, 0.45) };
  const uBrillo = { value: 0 };
  const uniformesLoto = (espejo) => ({
    uAbre, uBrillo, uEspejo: { value: espejo }, uTiempo: comunes.uTiempo, uTinte: comunes.uTinte,
    uSuelo: comunes.uSuelo, uRuido: comunes.uRuido,
  });
  const reflejo = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE_LOTO, fragmentShader: FRAGMENTO_LOTO, uniforms: uniformesLoto(1),
  }), 6);
  /* "transparent" para que respete el orden de pintado; escribe profundidad como un sólido. */
  const lotos = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE_LOTO, fragmentShader: FRAGMENTO_LOTO, uniforms: uniformesLoto(0), depthTest: true, depthWrite: true,
  }), 7);

  const flotantes = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE_FLOTANTE, fragmentShader: FRAGMENTO_FLOTANTE, uniforms: comun,
  }), 8);
  const piezas = [orilla, pasto, hojas, reflejo, lotos, flotantes];
  ctx.grupo.add(...piezas);

  let cuantosFlotantes = 0;

  return {
    uAbre,
    uBrillo,
    medir(P) {
      const { enAgua } = P;

      const escala = Math.min(2, window.devicePixelRatio || 1);
      const dibujo = lienzo(P.orilla.w * escala, P.orilla.h * escala);
      dibujo.getContext('2d').drawImage(ctx.imagenes.orilla, 0, 0, dibujo.width, dibujo.height);
      if (mapaOrilla.value) mapaOrilla.value.dispose();
      mapaOrilla.value = texturaDe(dibujo);
      cambiarGeometria(orilla, cuadros([{ x: P.orilla.x, y: P.orilla.y, w: P.orilla.w, h: P.orilla.h }]));
      cambiarGeometria(pasto, briznas(P));

      /* Mismas posiciones que arte/a/loto.webp y capullos.webp. */
      const s = P.loto.w / 260;
      const c = P.capullos.w / 260;
      const lista = [];
      const enLoto = (x, y, r, muesca) => {
        const p = enAgua(P.loto.x + x * s, P.loto.y + y * s);
        lista.push({ x: p.x, z: p.z, radio: r * s * p.porPx, muesca });
      };
      const enCapullo = (x, y, r, muesca) => {
        const p = enAgua(P.capullos.x + x * c, P.capullos.y + y * c);
        lista.push({ x: p.x, z: p.z, radio: r * c * p.porPx, muesca });
      };
      enCapullo(60, 92, 44, -0.4);
      enCapullo(194, 96, 54, 2.6);
      enLoto(132, 132, 66, -1.9);
      enLoto(52, 140, 50, 0.3);
      enLoto(208, 142, 46, 3.5);
      enLoto(140, 160, 32, -0.9);
      cambiarGeometria(hojas, geometriaHojas(lista));

      const central = enAgua(P.base.x, P.base.y);
      const flores = [{ x: central.x, y: 0.02, z: central.z, largo: P.loto.w * 0.45 * central.porPx, cual: 0, estambres: true }];
      [[54, 58, 92, 40, 1], [204, 84, 96, 50, 2]].forEach(([x, y, agua, largo, cual]) => {
        const p = enAgua(P.capullos.x + x * c, P.capullos.y + agua * c);
        flores.push({ x: p.x, y: (agua - y) * c * p.porPx, z: p.z, largo: largo * c * 1.15 * p.porPx, cual });
      });
      lotos.geometry.dispose();
      lotos.geometry = geometriaLotos(flores);
      reflejo.geometry = lotos.geometry;

      cuantosFlotantes = ctx.movil ? 5 : 14;
      cambiarGeometria(flotantes, geometriaFlotantes(P, cuantosFlotantes));
    },
    calidad(nivel) {
      reflejo.visible = nivel.reflejo;
      flotantes.geometry.instanceCount = Math.ceil(cuantosFlotantes * nivel.particulas);
    },
    destruir() {
      if (mapaOrilla.value) mapaOrilla.value.dispose();
      piezas.forEach((p) => { p.geometry.dispose(); p.material.dispose(); });
    },
  };
}
