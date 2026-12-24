/*
  Un GLB mínimo de prueba: un triángulo visto de lado (mira hacia +Z). `alturas`: sus animaciones por
  nombre y cuánto lo suben cada una, para reconocer en los píxeles cuál está sonando. `conHueso`: lo
  mueve un esqueleto, como en los animales de verdad, y no la propia malla.
*/
export function glbDePrueba(relleno = 0, alturas = { reposo: 0 }, conHueso = false) {
  const clips = Object.entries(alturas);
  const piel = 80 + 24 * clips.length;
  const binario = Buffer.alloc(piel + 12 + 48 + relleno);
  const escribir = (desde, valores) => valores.forEach((v, i) => binario.writeFloatLE(v, desde + i * 4));
  escribir(0, [0, 0, 1, 0, 0, -1, 0, 1.6, 0.8]); // posiciones: la punta, hacia delante
  escribir(36, [1, 0, 0, 1, 0, 0, 1, 0, 0]); // normales
  escribir(72, [0, 2]); // tiempos
  clips.forEach(([, sube], i) => escribir(80 + i * 24, [0, sube, 0, 0, sube + 0.02, 0])); // desplazamientos

  escribir(piel + 12, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]); // pesos: todo del único hueso (el 0)

  const vista = (byteOffset, byteLength) => ({ buffer: 0, byteOffset, byteLength });
  const deLaPiel = 3 + clips.length;
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: conHueso ? [{ mesh: 0, skin: 0, children: [1] }, { name: 'hueso' }] : [{ mesh: 0 }],
    ...(conHueso ? { skins: [{ joints: [1] }] } : {}),
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, ...(conHueso ? { JOINTS_0: deLaPiel, WEIGHTS_0: deLaPiel + 1 } : {}) } }] }],
    animations: clips.map(([name], i) => ({
      name, samplers: [{ input: 2, output: 3 + i }], channels: [{ sampler: 0, target: { node: conHueso ? 1 : 0, path: 'translation' } }],
    })),
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, -1], max: [0, 1.6, 1] },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [2] },
      ...clips.map((_, i) => ({ bufferView: 3 + i, componentType: 5126, count: 2, type: 'VEC3' })),
      { bufferView: deLaPiel, componentType: 5121, count: 3, type: 'VEC4' },
      { bufferView: deLaPiel + 1, componentType: 5126, count: 3, type: 'VEC4' },
    ],
    bufferViews: [vista(0, 36), vista(36, 36), vista(72, 8), ...clips.map((_, i) => vista(80 + i * 24, 24)), vista(piel, 12), vista(piel + 12, 48)],
    buffers: [{ byteLength: binario.length }],
  };
  let texto = Buffer.from(JSON.stringify(json));
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const cabecera = (...valores) => {
    const b = Buffer.alloc(valores.length * 4);
    valores.forEach((v, i) => b.writeUInt32LE(v, i * 4));
    return b;
  };
  return Buffer.concat([
    cabecera(0x46546c67, 2, 12 + 8 + texto.length + 8 + binario.length),
    cabecera(texto.length, 0x4e4f534a), texto,
    cabecera(binario.length, 0x004e4942), binario,
  ]);
}
