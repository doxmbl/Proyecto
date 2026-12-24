/* Variantes de contenido.js. Todos los datos son de prueba y los dominios, simulados. */
export const base = () => ({
  directo: { enVivo: false, plataforma: 'kick', usuario: 'canal_de_prueba', enlace: 'https://kick.com/canal_de_prueba' },
  perfil: {
    nombre: 'Lotus Rose', juegos: ['Mobile Legends', 'Free Fire'], frase: 'EJEMPLO frase: ¿vienes? ¡Pasa, niña!',
    usuarioTikTok: 'EJEMPLO @usuario', gracias: 'Gracias por caminar conmigo.',
  },
  seguidores: { cifra: 1000, meta: 5000, hitos: [2000, 3000, 4000], ejemplo: true },
  horario: { zona: 'America/Lima', ejemplo: true, dias: [{ dia: 'sábado', inicio: '18:00', fin: '21:00' }] },
  videos: [
    { titulo: 'Prueba larga', enlace: 'https://www.tiktok.com/@prueba/video/1234567890123456789' },
    { titulo: 'Prueba corta', enlace: 'https://vm.tiktok.com/ZZprueba/' },
    { titulo: 'EJEMPLO video', enlace: 'EJEMPLO link de TikTok' },
  ],
  moneda: 'S/',
  rangos: [{ nombre: 'Brote', desde: 1 }, { nombre: 'Flor', desde: 50 }],
  donadores: donadores(3),
  redes: [
    { red: 'TikTok', usuario: 'EJEMPLO @usuario', enlace: 'EJEMPLO enlace' },
    { red: 'Instagram', usuario: '@prueba', enlace: 'https://example.com/prueba' },
    { red: 'Otra red', usuario: '', enlace: 'https://example.org/prueba' },
  ],
  musica: false,
  caballo3D: false,
});

export function donadores(cuantos) {
  return Array.from({ length: cuantos }, (_, i) => ({
    nombre: `EJEMPLO Donador ${i + 1}`, monto: (cuantos - i) * 10, mensaje: 'EJEMPLO mensaje con ñ y tildes: cariño',
  }));
}

export const comoArchivo = (datos) => `window.CONTENIDO = ${JSON.stringify(datos, null, 2)};\n`;

/* Falta la coma al final de la línea 3: el navegador se detiene en la 4. */
export const ROTO = [
  'window.CONTENIDO = {',
  '  directo: { enVivo: false },',
  '  perfil: { frase: "hola" }',
  '  videos: [],',
  '};',
].join('\n');

export async function usar(page, cambios) {
  const datos = typeof cambios === 'function' ? cambios(base()) || base() : null;
  const cuerpo = datos ? comoArchivo(datos) : cambios;
  await page.route('**/contenido.js', (ruta) => ruta.fulfill({ contentType: 'text/javascript; charset=utf-8', body: cuerpo }));
}
