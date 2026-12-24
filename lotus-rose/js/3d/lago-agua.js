/*
  El agua: franjas pintadas en perspectiva, sombra fija del sauce bajo el nombre, ondas al tocar y
  reflejo. El reflejo es una textura invertida (montes, sauce y nombre) pintada una sola vez,
  que las ondas hacen temblar: no hay un segundo render de la escena.
*/
import { THREE, GLSL_PANTALLA, material, malla, cuadros, cambiarGeometria, lienzo, texturaDe } from './comun.js';

export const MAX_ONDAS = 6;

const VERTICE = /* glsl */`
${GLSL_PANTALLA}
varying vec2 vPx;
void main() { vPx = position.xy; gl_Position = aPantalla(position.xy); }
`;

const FRAGMENTO = /* glsl */`
uniform vec2 uTam;
uniform float uHor, uF, uAltura, uTiempo, uDia, uReflejo, uSolX;
uniform vec3 uSuelo, uHorizonte, uMedio, uCenit;
uniform vec4 uSombra;
uniform vec4 uOndas[${MAX_ONDAS}];
uniform sampler2D uRuido, uAtlas;
varying vec2 vPx;

const vec3 SOMBRA = vec3(0.290, 0.208, 0.400); // #4A3566, la sombra del sauce

void main() {
  float dy = max(vPx.y - uHor, 0.5);
  float d = uF * uAltura / dy;
  vec2 mundo = vec2((vPx.x - uTam.x * 0.5) * d / uF, d);
  float k = clamp((vPx.y - uHor) / (uTam.y - uHor), 0.0, 1.0);

  float onda = 0.0;
  float empuje = 0.0;
  for (int i = 0; i < ${MAX_ONDAS}; i++) {
    vec4 o = uOndas[i];
    float edad = uTiempo - o.z;
    if (o.w <= 0.0 || edad < 0.0 || edad > 4.0) continue;
    float dist = distance(mundo, o.xy);
    float r = edad * 0.55 + 0.1;
    float a = exp(-edad * 0.95) * o.w * smoothstep(0.0, 0.15, edad);
    onda += (exp(-pow((dist - r) * 16.0, 2.0)) + 0.7 * exp(-pow((dist - r * 0.55) * 20.0, 2.0))) * a;
    empuje += sin((dist - r) * 22.0) * exp(-pow((dist - r) * 6.0, 2.0)) * a;
  }

  float n1 = texture(uRuido, vec2(mundo.x / 7.0 + uTiempo * 0.004, mundo.y / 2.1 - uTiempo * 0.006)).r;
  float n2 = texture(uRuido, vec2(mundo.x / 2.6 - uTiempo * 0.012, mundo.y / 0.75)).g;

  vec3 cielo = mix(uHorizonte, uMedio, smoothstep(0.0, 0.45, k));
  cielo = mix(cielo, uCenit, smoothstep(0.4, 1.0, k));
  vec3 agua = mix(uSuelo, cielo, mix(0.72, 0.2, smoothstep(0.0, 0.34, k)));
  agua = mix(agua, mix(uSuelo, uHorizonte, 0.5), smoothstep(0.5, 1.0, k));

  /* Dos pinceladas: la clara recoge el cielo; la oscura, el fondo. */
  float claro = smoothstep(0.55, 0.64, n1 * 0.62 + n2 * 0.38);
  float oscuro = smoothstep(0.45, 0.35, n1 * 0.45 + n2 * 0.55);
  agua = mix(agua, mix(mix(cielo, uHorizonte, 0.55), vec3(1.0, 0.92, 0.88), 0.3), claro * (0.34 + 0.18 * uDia));
  agua = mix(agua, uSuelo * 0.7, oscuro * 0.42);

  /* Sombra del sauce: fija bajo el nombre y unida al árbol por la izquierda. */
  vec2 q = (vPx - uSombra.xy) / max(uSombra.zw, vec2(1.0));
  float norma = length(q * q) * (1.0 + (n2 - 0.5) * 0.7);
  float mascara = 1.0 - smoothstep(2.0, 4.2, norma);
  /* La caja justa de las letras: ahí no entra nada claro, ni reflejo ni brillo del horizonte. */
  float letras = (1.0 - smoothstep(1.0, 1.25, abs(q.x))) * (1.0 - smoothstep(1.0, 1.25, abs(q.y)));
  float brazo = (1.0 - smoothstep(0.5, 2.2, abs(q.y - 0.4 + (n1 - 0.5) * 1.6))) * (1.0 - smoothstep(-1.0, 0.8, q.x));
  /* Al salir el sol la sombra se aclara un punto: sigue bajo el nombre, sin parecer una franja. */
  vec3 sombra = mix(SOMBRA, vec3(0.350, 0.243, 0.440), uDia);
  agua = mix(agua, sombra * (1.0 - oscuro * 0.2 + claro * 0.03), max(mascara, brazo * 0.75));

  /* Reflejo invertido, cortado en franjas y movido por las ondas. */
  vec2 uv = vPx / uTam;
  float temblor = texture(uRuido, vec2(vPx.x / 190.0, vPx.y / 26.0 + uTiempo * 0.11)).r - 0.5;
  uv.x += temblor * (8.0 + 26.0 * k) / uTam.x + empuje * 0.018;
  uv.y += empuje * 0.012;
  vec4 reflejo = texture(uAtlas, vec2(uv.x, 1.0 - uv.y));
  float raya = smoothstep(0.34, 0.56, texture(uRuido, vec2(vPx.x / 460.0, vPx.y / 9.0 - uTiempo * 0.16)).g);
  agua = mix(agua, reflejo.rgb, reflejo.a * uReflejo * (0.35 + 0.65 * raya) * (1.0 - letras * 0.7));

  /* Camino de luz del sol, a la derecha. */
  float columna = exp(-pow((vPx.x - uSolX) / (34.0 + k * 110.0), 2.0));
  float destello = smoothstep(0.6, 0.72, texture(uRuido, vec2(mundo.x / 1.1 + uTiempo * 0.028, mundo.y / 0.34)).g);
  agua += vec3(1.0, 0.82, 0.55) * columna * destello * (0.36 + 0.3 * uDia) * (1.0 - k * 0.6) * (1.0 - mascara);

  agua = mix(agua, vec3(1.0, 0.91, 0.90), clamp(onda, 0.0, 1.0) * 0.7 * (1.0 - mascara * 0.78));
  agua = mix(agua, uHorizonte, (1.0 - smoothstep(0.0, 9.0, dy)) * 0.75 * (1.0 - letras));

  gl_FragColor = vec4(agua, smoothstep(0.0, 2.5, vPx.y - uHor));
}
`;

/* Dibuja una imagen como la pone object-fit: cover, anclada abajo y al centro. */
function cubrir(g, img, caja) {
  const escala = Math.max(caja.w / img.naturalWidth, caja.h / img.naturalHeight);
  const w = img.naturalWidth * escala;
  const h = img.naturalHeight * escala;
  g.drawImage(img, caja.x + (caja.w - w) / 2, caja.y + caja.h - h, w, h);
}

/* Lo que se ve reflejado, ya invertido y en su sitio: solo cambia al cambiar el tamaño. */
function pintarAtlas(plano, imagenes) {
  const { W, H, hor, nombre, montes, sauce } = plano;
  const escala = Math.min(1, 720 / W);
  const atlas = lienzo(W * escala, H * escala);
  const g = atlas.getContext('2d');
  const invertido = (eje, alfa, dibujar) => {
    g.save();
    g.setTransform(escala, 0, 0, -escala, 0, 2 * eje * escala);
    g.globalAlpha = alfa;
    dibujar();
    g.restore();
  };

  invertido(hor, 0.6, () => cubrir(g, imagenes.montes, montes));
  invertido(sauce.y + sauce.h - 3, 0.62, () => g.drawImage(imagenes.sauce, sauce.x, sauce.y, sauce.w, sauce.h));

  /* El nombre, escrito también sobre el agua. Es adorno: el texto real está en el h1. */
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  nombre.palabras.forEach(({ texto, x, w, base }) => {
    g.font = `400 ${nombre.em}px Italiana, serif`;
    invertido(base + nombre.em * 0.13, 0.72, () => {
      g.fillStyle = '#FBF7F4';
      g.shadowColor = 'rgba(232, 199, 126, 0.8)';
      g.shadowBlur = 10;
      g.fillText(texto, x + w / 2, base);
    });
  });

  /* El reflejo se apaga hacia el fondo de la pantalla. */
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  const borrar = g.createLinearGradient(0, (nombre.y1 + nombre.em * 0.45) * escala, 0, (nombre.y1 + nombre.em * 1.25) * escala);
  borrar.addColorStop(0, 'rgba(0,0,0,0)');
  borrar.addColorStop(1, 'rgba(0,0,0,0.85)');
  g.fillStyle = borrar;
  g.fillRect(sauce.w * escala * 0.55, (nombre.y1 + nombre.em * 0.45) * escala, atlas.width, H * escala);
  return atlas;
}

export function crearAgua(ctx) {
  const uniforms = {
    uTam: ctx.comunes.uTam,
    uTiempo: ctx.comunes.uTiempo,
    uDia: ctx.comunes.uDia,
    uRuido: ctx.comunes.uRuido,
    uSuelo: ctx.comunes.uSuelo,
    uHorizonte: ctx.comunes.uHorizonte,
    uMedio: ctx.comunes.uMedio,
    uCenit: ctx.comunes.uCenit,
    uHor: { value: 0 },
    uF: { value: 600 },
    uAltura: { value: 3 },
    uReflejo: { value: 0.55 },
    uSolX: { value: 0 },
    uSombra: { value: new THREE.Vector4(0, 0, 1, 1) },
    uOndas: { value: Array.from({ length: MAX_ONDAS }, () => new THREE.Vector4()) },
    uAtlas: { value: null },
  };
  const plano = malla(new THREE.BufferGeometry(), material({ vertexShader: VERTICE, fragmentShader: FRAGMENTO, uniforms }), 0);
  ctx.grupo.add(plano);

  let medidas = null;
  let siguiente = 0;
  let ondas = 0;

  return {
    medir(P) {
      medidas = P;
      cambiarGeometria(plano, cuadros([{ x: 0, y: P.hor - 1, w: P.W, h: P.H - P.hor + 1 }]));
      uniforms.uHor.value = P.hor;
      uniforms.uF.value = P.f;
      uniforms.uAltura.value = P.altura;
      uniforms.uSolX.value = P.solX;
      const { nombre } = P;
      uniforms.uSombra.value.set((nombre.x0 + nombre.x1) / 2, (nombre.y0 + nombre.y1) / 2,
        (nombre.x1 - nombre.x0) / 2 + 14, (nombre.y1 - nombre.y0) / 2 + 8);
      if (uniforms.uAtlas.value) uniforms.uAtlas.value.dispose();
      uniforms.uAtlas.value = texturaDe(pintarAtlas(P, ctx.imagenes));
    },
    /* Una onda en el punto (x, y) de la pantalla, si cae en el agua. */
    tocar(x, y, fuerza = 1) {
      if (!medidas || y < medidas.hor + 6) return false;
      const d = (medidas.f * medidas.altura) / (y - medidas.hor);
      uniforms.uOndas.value[siguiente].set(((x - medidas.W / 2) * d) / medidas.f, d, ctx.comunes.uTiempo.value, fuerza);
      siguiente = (siguiente + 1) % MAX_ONDAS;
      ondas += 1;
      return true;
    },
    ondas: () => ondas,
    calidad(nivel) {
      uniforms.uReflejo.value = nivel.reflejo ? 0.55 : 0;
    },
    destruir() {
      if (uniforms.uAtlas.value) uniforms.uAtlas.value.dispose();
      plano.geometry.dispose();
      plano.material.dispose();
    },
  };
}
