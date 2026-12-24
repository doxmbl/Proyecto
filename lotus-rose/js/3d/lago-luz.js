/*
  Aire y luz: resplandor del sol, neblina dorada en láminas, luciérnagas mates y el momento de la
  portada, en el que la hebra sale del loto y escribe el nombre. El brillo son texturas y sumas de
  color: no hay posprocesado.
*/
import {
  THREE, GLSL_PANTALLA, material, malla, cuadros, cintas, cambiarGeometria, lienzo, texturaDe, azarCon, suave,
} from './comun.js';

const VERTICE = /* glsl */`
${GLSL_PANTALLA}
attribute vec2 aUv;
attribute float aDato;
varying vec2 vUv, vPx;
varying float vDato;
void main() { vUv = aUv; vPx = position.xy; vDato = aDato; gl_Position = aPantalla(position.xy); }
`;

const FRAGMENTO_SOL = /* glsl */`
uniform float uDia;
uniform vec4 uSombra;
varying vec2 vUv, vPx;
void main() {
  float d = length((vUv - 0.5) * 2.0);
  vec3 c = mix(vec3(1.0, 0.87, 0.64), vec3(0.98, 0.66, 0.70), smoothstep(0.0, 0.8, d));
  /* El resplandor rodea el nombre, no lo lava. */
  vec2 q = (vPx - uSombra.xy) / max(uSombra.zw, vec2(1.0));
  float fuera = smoothstep(0.9, 3.6, length(q * q));
  /* Sobre los montes (mitad de arriba) la luz entra entera: ahí se ve que amanece. */
  fuera = max(fuera, 1.0 - smoothstep(0.40, 0.50, vUv.y));
  gl_FragColor = vec4(c, pow(max(0.0, 1.0 - d), 1.7) * (0.58 + 0.24 * uDia) * mix(0.08, 1.0, fuera));
}
`;

const FRAGMENTO_NIEBLA = /* glsl */`
uniform float uTiempo, uViento, uDia;
uniform vec3 uNiebla;
uniform vec4 uSombra;
uniform sampler2D uRuido;
varying vec2 vUv, vPx;
varying float vDato;
void main() {
  float deriva = uTiempo * (0.006 + vDato * 0.0035);
  float n = texture(uRuido, vec2(vPx.x / 620.0 - deriva, vPx.y / 120.0 + vDato * 0.37)).r;
  float n2 = texture(uRuido, vec2(vPx.x / 260.0 + deriva * 1.6, vPx.y / 55.0 + vDato * 0.71)).g;
  float banda = pow(sin(3.14159265 * clamp(vUv.y + (n2 - 0.5) * 0.35, 0.0, 1.0)), 1.6);
  float fuerza = vDato < 0.5 ? 0.95 : (vDato < 1.5 ? 0.34 : 0.26);
  float a = banda * smoothstep(vDato < 0.5 ? 0.12 : 0.30, 0.68, n * 0.7 + n2 * 0.3) * fuerza;
  /* Ni una nube delante del nombre. */
  vec2 q = (vPx - uSombra.xy) / max(uSombra.zw, vec2(1.0));
  float libre = smoothstep(1.1, 2.4, length(q * q));
  /* La lámina del horizonte sigue entera por encima de las letras y se corta antes de tocarlas. */
  if (vDato < 0.5) libre = max(libre, 1.0 - smoothstep(-13.0, 2.0, vPx.y - (uSombra.y - uSombra.w + 8.0)));
  a *= libre;
  vec3 c = mix(uNiebla, vec3(0.98, 0.79, 0.55), 0.42 + 0.12 * uDia);
  gl_FragColor = vec4(c, a * (0.80 + 0.20 * uDia));
}
`;

const VERTICE_LUCIERNAGA = /* glsl */`
${GLSL_PANTALLA}
attribute float aFase;
uniform float uTiempo, uVisible, uDensidad;
varying float vLuz;
void main() {
  float t = uTiempo * 0.55;
  vec2 p = position.xy + vec2(sin(t + aFase) * 14.0 + sin(t * 0.47 + aFase * 3.0) * 11.0,
                              cos(t * 0.8 + aFase * 2.0) * 9.0);
  vLuz = uVisible * (0.45 + 0.55 * smoothstep(-0.5, 0.9, sin(uTiempo * 1.5 + aFase * 5.0)));
  gl_PointSize = (7.0 + mod(aFase * 5.0, 4.0)) * uDensidad;
  gl_Position = aPantalla(p);
}
`;
const FRAGMENTO_LUCIERNAGA = /* glsl */`
varying float vLuz;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float nucleo = 1.0 - smoothstep(0.32, 0.55, r);
  float borde = pow(max(0.0, 1.0 - r), 2.0) * 0.7;
  vec3 c = mix(vec3(0.91, 0.78, 0.49), vec3(1.0, 0.95, 0.74), nucleo);
  gl_FragColor = vec4(c, max(nucleo, borde) * vLuz);
}
`;

/* Luz del nombre: se descubre de izquierda a derecha siguiendo la punta de la hebra. */
const FRAGMENTO_HALO = /* glsl */`
uniform sampler2D uMapa;
uniform float uRevela, uFuerza;
varying vec2 vUv, vPx;
void main() {
  float a = texture(uMapa, vec2(vUv.x, 1.0 - vUv.y)).a;
  float escrito = 1.0 - smoothstep(uRevela - 22.0, uRevela + 22.0, vPx.x);
  float punta = exp(-pow((vPx.x - uRevela) / 26.0, 2.0));
  gl_FragColor = vec4(mix(vec3(1.0, 0.84, 0.52), vec3(1.0, 0.95, 0.80), punta), a * escrito * uFuerza * (1.0 + punta * 0.8));
}
`;

const VERTICE_HEBRA = /* glsl */`
${GLSL_PANTALLA}
attribute vec4 aCinta;
varying vec4 vCinta;
void main() { vCinta = aCinta; gl_Position = aPantalla(position.xy); }
`;
const FRAGMENTO_HEBRA = /* glsl */`
uniform float uCabeza, uSuelta, uUnion;
varying vec4 vCinta;
void main() {
  float u = vCinta.y;
  if (u > uCabeza) discard;
  float punta = smoothstep(uCabeza - 0.14, uCabeza, u) * (1.0 - step(0.999, uCabeza));
  float centro = 1.0 - abs(vCinta.x);
  vec3 c = mix(vec3(0.91, 0.78, 0.49), vec3(1.0, 0.97, 0.90), max(centro * 0.5, punta));
  /* Al terminar, el tramo que viene del loto se desvanece y queda el subrayado. */
  float a = mix(1.0 - uSuelta, 1.0, smoothstep(uUnion - 0.015, uUnion + 0.07, u));
  gl_FragColor = vec4(c, a * smoothstep(0.0, 0.55, centro + punta * 0.4));
}
`;

const FRAGMENTO_DESTELLO = /* glsl */`
uniform float uFuerza;
uniform vec3 uTono;
varying vec2 vUv;
void main() {
  float d = length((vUv - 0.5) * 2.0);
  gl_FragColor = vec4(uTono, pow(max(0.0, 1.0 - d), 2.2) * uFuerza);
}
`;

/* Puntos de una curva suave que pasa por los dados. */
function suavizar(puntos, pasos) {
  const salida = [];
  for (let i = 0; i < puntos.length - 1; i += 1) {
    const p0 = puntos[Math.max(0, i - 1)];
    const p1 = puntos[i];
    const p2 = puntos[i + 1];
    const p3 = puntos[Math.min(puntos.length - 1, i + 2)];
    for (let j = 0; j < pasos; j += 1) {
      const u = j / pasos;
      salida.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * u + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u * u +
        (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u * u * u)));
    }
  }
  salida.push(puntos[puntos.length - 1]);
  return salida;
}

/* La hebra sale del loto, sube hasta el principio del nombre y lo subraya de un trazo. */
function trazarHebra({ nombre, salida, W }) {
  const izq = nombre.x0;
  const der = nombre.x1;
  const ancho = der - izq;
  const y = nombre.y1 + 14;
  const inicio = Math.max(14, izq - 4);
  const alza = salida[1] - y;
  /* Sube en S desde el corazón de la flor: sin esquinas al empalmar con el subrayado. */
  const subida = [salida, [salida[0] - 34, salida[1] - alza * 0.3], [inicio + 2, y + alza * 0.34], [inicio, y + 3]];
  const raya = [
    [izq + ancho * 0.14, y - 4], [izq + ancho * 0.36, y + 4], [izq + ancho * 0.6, y - 2],
    [izq + ancho * 0.82, y + 6], [Math.min(W - 14, der + 2), y - 4], [Math.min(W - 10, der + 9), y - 17],
  ];
  const puntos = suavizar(subida.concat(raya), 16);
  const largos = [0];
  for (let i = 1; i < puntos.length; i += 1) {
    largos.push(largos[i - 1] + Math.hypot(puntos[i][0] - puntos[i - 1][0], puntos[i][1] - puntos[i - 1][1]));
  }
  const total = largos[largos.length - 1];
  return { puntos, largos: largos.map((l) => l / total), union: largos[3 * 16] / total };
}

function pintarHalo({ nombre }) {
  const margen = 46;
  const caja = { x: nombre.x0 - margen, y: nombre.y0 - margen, w: nombre.x1 - nombre.x0 + margen * 2, h: nombre.y1 - nombre.y0 + margen * 2 };
  const escala = Math.min(1.5, window.devicePixelRatio || 1);
  const dibujo = lienzo(caja.w * escala, caja.h * escala);
  const g = dibujo.getContext('2d');
  g.scale(escala, escala);
  g.textAlign = 'center';
  g.font = `400 ${nombre.em}px Italiana, serif`;
  /* Solo el resplandor: la letra se dibuja fuera del lienzo y se queda su sombra. */
  const lejos = 4000;
  g.shadowOffsetX = lejos * escala;
  g.shadowColor = '#FFE3A3';
  g.fillStyle = '#FFE3A3';
  [22, 9].forEach((desenfoque) => {
    g.shadowBlur = desenfoque * escala;
    nombre.palabras.forEach(({ texto, x, w, base }) => g.fillText(texto, x + w / 2 - caja.x - lejos, base - caja.y));
  });
  return { caja, dibujo };
}

export function crearLuz(ctx) {
  const { comunes } = ctx;
  const uSombra = ctx.sombra;

  const sol = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE, fragmentShader: FRAGMENTO_SOL, uniforms: { uTam: comunes.uTam, uDia: comunes.uDia, uSombra },
  }), 1);
  const niebla = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE, fragmentShader: FRAGMENTO_NIEBLA,
    uniforms: {
      uTam: comunes.uTam, uTiempo: comunes.uTiempo, uViento: comunes.uViento, uDia: comunes.uDia,
      uNiebla: comunes.uNiebla, uRuido: comunes.uRuido, uSombra,
    },
  }), 2);

  const uMapa = { value: null };
  const uRevela = { value: 0 };
  const uFuerzaHalo = { value: 0 };
  const halo = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE, fragmentShader: FRAGMENTO_HALO, blending: THREE.AdditiveBlending,
    uniforms: { uTam: comunes.uTam, uMapa, uRevela, uFuerza: uFuerzaHalo },
  }), 14);
  const uCabeza = { value: 0 };
  const uSuelta = { value: 0 };
  const uUnion = { value: 0.3 };
  const hebra = malla(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE_HEBRA, fragmentShader: FRAGMENTO_HEBRA, uniforms: { uTam: comunes.uTam, uCabeza, uSuelta, uUnion },
  }), 15);

  const destello = (tono, orden) => {
    const uniforms = { uTam: comunes.uTam, uFuerza: { value: 0 }, uTono: { value: new THREE.Vector3(...tono) } };
    const objeto = malla(new THREE.BufferGeometry(), material({
      vertexShader: VERTICE, fragmentShader: FRAGMENTO_DESTELLO, blending: THREE.AdditiveBlending, uniforms,
    }), orden);
    objeto.fuerza = uniforms.uFuerza;
    return objeto;
  };
  const corazon = destello([1.0, 0.80, 0.46], 9); // la luz del loto de la que nace el nombre
  const punta = destello([1.0, 0.93, 0.72], 16);

  const uVisible = { value: 1 };
  const uDensidad = { value: 1 };
  const luciernagas = new THREE.Points(new THREE.BufferGeometry(), material({
    vertexShader: VERTICE_LUCIERNAGA, fragmentShader: FRAGMENTO_LUCIERNAGA,
    uniforms: { uTam: comunes.uTam, uTiempo: comunes.uTiempo, uVisible, uDensidad },
  }));
  luciernagas.renderOrder = 17;
  luciernagas.frustumCulled = false;

  const piezas = [sol, niebla, corazon, halo, hebra, punta, luciernagas];
  ctx.grupo.add(...piezas);

  let cuantas = 0;
  let trazo = null;
  let lado = 30;

  return {
    medir(P) {
      const { W, hor, nombre, loto, base } = P;
      const lejos = Math.max(260, W * 0.5);
      cambiarGeometria(sol, cuadros([{ x: P.solX - lejos, y: hor - 220, w: lejos * 2, h: 440 }]));
      const medio = hor + (base.y - hor) * 0.46;
      cambiarGeometria(niebla, cuadros([
        { x: 0, y: hor - 46, w: W, h: 70, dato: 0 },
        { x: 0, y: medio - 34, w: W, h: 72, dato: 1 },
        { x: 0, y: base.y - 22, w: W, h: 84, dato: 2 },
      ]));

      const dibujo = pintarHalo(P);
      if (uMapa.value) uMapa.value.dispose();
      uMapa.value = texturaDe(dibujo.dibujo);
      cambiarGeometria(halo, cuadros([dibujo.caja]));

      P.salida = [base.x, base.y - loto.w * 0.24];
      trazo = trazarHebra(P);
      uUnion.value = trazo.union;
      cambiarGeometria(hebra, cintas([{ puntos: trazo.puntos, ancho: (u) => 3.4 * Math.min(1, 0.35 + (1 - u) * 6, 0.4 + u * 9) }]));
      /* La cinta reparte el avance por punto; aquí se cambia por longitud, para que corra pareja. */
      const atributo = hebra.geometry.getAttribute('aCinta');
      trazo.largos.forEach((l, i) => { atributo.setY(i * 2, l); atributo.setY(i * 2 + 1, l); });

      const r = loto.w * 0.5;
      cambiarGeometria(corazon, cuadros([{ x: base.x - r, y: base.y - loto.w * 0.2 - r, w: r * 2, h: r * 2 }]));
      lado = Math.max(22, nombre.em * 0.34);
      cambiarGeometria(punta, cuadros([{ x: -lado, y: -lado, w: lado * 2, h: lado * 2 }]));

      /* Entre el horizonte y la orilla, con más junto al sauce; nunca sobre el nombre. */
      const azar = azarCon(97);
      cuantas = ctx.movil ? 12 : 36;
      const pos = [];
      const fases = [];
      for (let i = 0; i < cuantas; i += 1) {
        const x = i % 3 === 0 ? azar.entre(10, P.sauce.w) : azar.entre(10, W - 10);
        let y = azar.entre(hor - 24, base.y + 40);
        if (y > nombre.y0 - 20 && y < nombre.y1 + 20 && x > nombre.x0 - 30 && x < nombre.x1 + 30) y = nombre.y1 + 34 + azar() * 60;
        pos.push(x, y, 0);
        fases.push(azar.entre(0, 6.28));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aFase', new THREE.Float32BufferAttribute(fases, 1));
      cambiarGeometria(luciernagas, g);
    },
    /* c: segundos desde que se ve la escena. brillo: 0 a 1, cuánto ilumina el corazón del loto. */
    actualizar(c, t, densidad) {
      uDensidad.value = densidad;
      /* Se apagan al llegar la luz. */
      uVisible.value = 1 - suave(0.02, 0.095, t);
      luciernagas.visible = uVisible.value > 0.01;

      const avance = Math.min(1, Math.max(0, (c - 1.2) / 2.6));
      const cabeza = avance * avance * (3 - 2 * avance) * 0.35 + avance * 0.65;
      uCabeza.value = cabeza;
      uSuelta.value = suave(4.0, 5.4, c);

      const { puntos, largos, union } = trazo;
      let i = 0;
      while (i < largos.length - 1 && largos[i] < cabeza) i += 1;
      const [x, y] = puntos[i];
      punta.fuerza.value = avance > 0 && avance < 1 ? 0.85 : 0;
      punta.visible = punta.fuerza.value > 0;
      /* Solo mientras escribe: después no se sube nada a la tarjeta gráfica. */
      if (punta.visible) {
        const atributo = punta.geometry.getAttribute('position');
        atributo.setXY(0, x - lado, y - lado);
        atributo.setXY(1, x + lado, y - lado);
        atributo.setXY(2, x - lado, y + lado);
        atributo.setXY(3, x + lado, y + lado);
        atributo.needsUpdate = true;
      }

      /* La luz sube a las letras a la vez que la hebra pasa por debajo, y luego se asienta. */
      uRevela.value = cabeza <= union ? -100 : (avance >= 1 ? 99999 : x);
      uFuerzaHalo.value = 0.62 - 0.54 * suave(3.9, 6.0, c);

      corazon.fuerza.value = suave(0.5, 1.5, c) * (0.8 - 0.62 * suave(2.2, 4.8, c));
      corazon.visible = corazon.fuerza.value > 0.005;
    },
    calidad(nivel) {
      luciernagas.geometry.setDrawRange(0, Math.ceil(cuantas * nivel.particulas));
    },
    destruir() {
      if (uMapa.value) uMapa.value.dispose();
      piezas.forEach((p) => { p.geometry.dispose(); p.material.dispose(); });
    },
  };
}
