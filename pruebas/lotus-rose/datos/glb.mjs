/* Un GLB mínimo de prueba: un triángulo visto de lado (mira hacia +Z) con una animación "reposo". */
export function glbDePrueba(relleno = 0) {
  const binario = Buffer.alloc(36 + 36 + 8 + 24 + relleno);
  const escribir = (desde, valores) => valores.forEach((v, i) => binario.writeFloatLE(v, desde + i * 4));
  escribir(0, [0, 0, 1, 0, 0, -1, 0, 1.6, 0]); // posiciones
  escribir(36, [1, 0, 0, 1, 0, 0, 1, 0, 0]); // normales
  escribir(72, [0, 2]); // tiempos
  escribir(80, [0, 0, 0, 0, 0.02, 0]); // desplazamientos

  const vista = (byteOffset, byteLength) => ({ buffer: 0, byteOffset, byteLength });
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 } }] }],
    animations: [{ name: 'reposo', samplers: [{ input: 2, output: 3 }], channels: [{ sampler: 0, target: { node: 0, path: 'translation' } }] }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, -1], max: [0, 1.6, 1] },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [2] },
      { bufferView: 3, componentType: 5126, count: 2, type: 'VEC3' },
    ],
    bufferViews: [vista(0, 36), vista(36, 36), vista(72, 8), vista(80, 24)],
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
