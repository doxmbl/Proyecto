// Generador mínimo de PDF, sin dependencias: hoja A4 vertical, letra Helvetica (una de las 14 fuentes que todo
// lector de PDF trae, así que no hay que incrustar ninguna) y codificación WinAnsi, que cubre el español.
// Se carga solo al descargar un reporte (import() en js/caja.js), para no pesar en la carga de la página.
//
//   const doc = new DocumentoPDF({ titulo: 'Reporte', subtitulo: 'Hoy, …', pie: 'Taller · …' });
//   doc.seccion('Gastos');
//   doc.tabla({ columnas: [{ titulo: 'Concepto', ancho: 3 }, { titulo: 'Monto', ancho: 1, alinear: 'der' }],
//               filas: [['Bolsa', 'S/ 3.00'], { celdas: ['Total', 'S/ 3.00'], tipo: 'total' }] });
//   descargarPDF('gastos.pdf', doc);
//
// El contenido va sin comprimir (texto plano dentro del PDF): los reportes son pequeños y así se pueden revisar.

/* Anchos de los caracteres WinAnsi 32…255 en milésimas del tamaño de letra. Tomados de las métricas AFM de Adobe
   para Helvetica y Helvetica-Bold (Core 14), que se pueden copiar y distribuir libremente. */
const ANCHOS = {
  normal: [
  278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,
  584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,
  944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,
  500,278,556,500,722,500,500,500,334,260,334,584,0,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,
  222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,
  333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,
  667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,
  556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
  negrita: [
  278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,
  584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,
  667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,
  333,611,556,778,556,556,500,389,280,389,584,0,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,
  278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,
  737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,
  667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,
  889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],
};

// Caracteres de Unicode que WinAnsi guarda entre 128 y 159.
const WIN_ANSI = new Map([
  [0x20ac, 128], [0x201a, 130], [0x0192, 131], [0x201e, 132], [0x2026, 133], [0x2020, 134], [0x2021, 135],
  [0x02c6, 136], [0x2030, 137], [0x0160, 138], [0x2039, 139], [0x0152, 140], [0x017d, 142], [0x2018, 145],
  [0x2019, 146], [0x201c, 147], [0x201d, 148], [0x2022, 149], [0x2013, 150], [0x2014, 151], [0x02dc, 152],
  [0x2122, 153], [0x0161, 154], [0x203a, 155], [0x0153, 156], [0x017e, 158], [0x0178, 159],
]);
// Lo que WinAnsi no tiene se cambia por algo parecido.
const PARECIDOS = new Map([[0x2212, 45], [0x2192, 62], [0x00a0, 32], [0x2009, 32], [0x202f, 32], [0x200b, -1]]);

/** Códigos WinAnsi de un texto (lo que no existe en WinAnsi queda como «?»). */
function codigos(texto) {
  const salida = [];
  for (const ch of String(texto ?? '').normalize('NFC')) {
    const cp = ch.codePointAt(0);
    let c;
    if (cp >= 32 && cp < 127) c = cp;
    else if (cp >= 160 && cp <= 255) c = cp;
    else if (WIN_ANSI.has(cp)) c = WIN_ANSI.get(cp);
    else if (PARECIDOS.has(cp)) c = PARECIDOS.get(cp);
    else if (cp === 9 || cp === 10 || cp === 13) c = 32;
    else c = 63;
    if (c >= 0) salida.push(c);
  }
  return salida;
}

const anchoCodigos = (cods, negrita, tam) =>
  cods.reduce((t, c) => t + (ANCHOS[negrita ? 'negrita' : 'normal'][c - 32] || 0), 0) * tam / 1000;

/** Ancho en puntos de un texto con la letra y el tamaño dados. */
export function anchoTexto(texto, { negrita = false, tam = 10 } = {}) {
  return anchoCodigos(codigos(texto), negrita, tam);
}

/** Cadena literal de PDF: ( … ) con los caracteres especiales escapados y lo que no es ASCII en octal. */
function literal(cods) {
  let s = '';
  for (const c of cods) {
    if (c === 40 || c === 41 || c === 92) s += `\\${String.fromCharCode(c)}`;
    else if (c < 32 || c > 126) s += `\\${c.toString(8).padStart(3, '0')}`;
    else s += String.fromCharCode(c);
  }
  return `(${s})`;
}

const n2 = (n) => (Math.round(n * 100) / 100).toString();
function color(hex) {
  const v = parseInt(hex.slice(1), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((x) => n2(x / 255)).join(' ');
}

const COLORES = {
  texto: '#16213a', suave: '#4f5d77', principal: '#1e40af', linea: '#d6deec', fondo: '#f1f4fb', cabeza: '#e3e9f8',
  rojo: '#b91c1c', verde: '#137333',
};

export class DocumentoPDF {
  static ANCHO = 595.28;
  static ALTO = 841.89;

  constructor({ titulo = 'Reporte', subtitulo = '', pie = '', margen = 40 } = {}) {
    this.titulo = titulo;
    this.subtitulo = subtitulo;
    this.pie = pie;
    this.margen = margen;
    this.paginas = [];
    this.nuevaPagina();
  }

  get anchoUtil() { return DocumentoPDF.ANCHO - 2 * this.margen; }
  get limite() { return DocumentoPDF.ALTO - this.margen - 24; } // deja sitio para el pie

  /* ---------- Primitivas (y = distancia desde arriba, en puntos) ---------- */
  op(s) { this.pagina.push(s); }

  texto(x, y, texto, { tam = 10, negrita = false, tono = 'texto', alinear = 'izq', ancho = null } = {}) {
    let cods = codigos(texto);
    if (ancho != null) cods = this.recortar(cods, negrita, tam, ancho);
    if (!cods.length) return;
    const w = anchoCodigos(cods, negrita, tam);
    const px = alinear === 'der' ? x - w : alinear === 'centro' ? x - w / 2 : x;
    this.op(`BT ${color(COLORES[tono] ?? tono)} rg /${negrita ? 'F2' : 'F1'} ${n2(tam)} Tf ${n2(px)} ${n2(DocumentoPDF.ALTO - y)} Td ${literal(cods)} Tj ET`);
  }

  /** Recorta con «…» lo que no cabe en `ancho` puntos. */
  recortar(cods, negrita, tam, ancho) {
    if (anchoCodigos(cods, negrita, tam) <= ancho) return cods;
    const puntos = anchoCodigos([133], negrita, tam);
    const salida = [...cods];
    while (salida.length && anchoCodigos(salida, negrita, tam) + puntos > ancho) salida.pop();
    return [...salida, 133];
  }

  rect(x, y, w, h, tono) {
    this.op(`${color(COLORES[tono] ?? tono)} rg ${n2(x)} ${n2(DocumentoPDF.ALTO - y - h)} ${n2(w)} ${n2(h)} re f`);
  }

  linea(x1, y, x2, { tono = 'linea', grosor = 0.6 } = {}) {
    const py = n2(DocumentoPDF.ALTO - y);
    this.op(`${color(COLORES[tono] ?? tono)} RG ${n2(grosor)} w ${n2(x1)} ${py} m ${n2(x2)} ${py} l S`);
  }

  /* ---------- Páginas ---------- */
  nuevaPagina() {
    this.pagina = [];
    this.paginas.push(this.pagina);
    const m = this.margen;
    if (this.paginas.length === 1) {
      this.texto(m, m + 16, this.titulo, { tam: 17, negrita: true, tono: 'principal', ancho: this.anchoUtil });
      this.y = m + 26;
      if (this.subtitulo) {
        this.texto(m, this.y + 10, this.subtitulo, { tam: 10, tono: 'suave', ancho: this.anchoUtil });
        this.y += 16;
      }
      this.linea(m, this.y + 4, DocumentoPDF.ANCHO - m, { tono: 'principal', grosor: 1.2 });
      this.y += 18;
    } else {
      this.texto(m, m + 8, [this.titulo, this.subtitulo].filter(Boolean).join(' · '), { tam: 8, tono: 'suave', ancho: this.anchoUtil });
      this.linea(m, m + 14, DocumentoPDF.ANCHO - m);
      this.y = m + 28;
    }
  }

  /** Pasa a otra página si no quedan `alto` puntos libres. */
  espacio(alto) {
    if (this.y + alto > this.limite) this.nuevaPagina();
  }

  /* ---------- Bloques ---------- */
  seccion(titulo, nota = '') {
    this.espacio(70); // el título no se queda solo al pie de una página
    if (this.y > this.margen + 40) this.y += 10;
    this.texto(this.margen, this.y + 12, titulo, { tam: 13, negrita: true, ancho: this.anchoUtil });
    this.y += 18;
    if (nota) {
      this.texto(this.margen, this.y + 8, nota, { tam: 8.5, tono: 'suave', ancho: this.anchoUtil });
      this.y += 13;
    }
    this.y += 4;
  }

  /** Párrafo con salto de línea automático. */
  parrafo(texto, { tam = 9, tono = 'suave', negrita = false } = {}) {
    const alto = tam * 1.4;
    let linea = '';
    const lineas = [];
    for (const palabra of String(texto).split(/\s+/).filter(Boolean)) {
      const prueba = linea ? `${linea} ${palabra}` : palabra;
      if (linea && anchoTexto(prueba, { negrita, tam }) > this.anchoUtil) { lineas.push(linea); linea = palabra; } else linea = prueba;
    }
    if (linea) lineas.push(linea);
    for (const l of lineas) {
      this.espacio(alto);
      this.texto(this.margen, this.y + tam, l, { tam, tono, negrita, ancho: this.anchoUtil });
      this.y += alto;
    }
    this.y += 4;
  }

  /** Recuadros con cifras: [{ etiqueta, valor, nota? }], hasta 4 por fila. */
  cifras(lista) {
    const porFila = Math.min(4, lista.length);
    if (!porFila) return;
    const sep = 8;
    const w = (this.anchoUtil - sep * (porFila - 1)) / porFila;
    const h = 44;
    for (let i = 0; i < lista.length; i += porFila) {
      this.espacio(h + 8);
      lista.slice(i, i + porFila).forEach((c, j) => {
        const x = this.margen + j * (w + sep);
        this.rect(x, this.y, w, h, 'fondo');
        this.texto(x + 8, this.y + 13, c.etiqueta, { tam: 8, tono: 'suave', ancho: w - 16 });
        // La cifra se achica (hasta 9 pt) antes de recortarse.
        let tam = 13;
        while (tam > 9 && anchoTexto(c.valor, { negrita: true, tam }) > w - 16) tam -= 0.5;
        this.texto(x + 8, this.y + 29, c.valor, { tam, negrita: true, tono: c.tono ?? 'texto', ancho: w - 16 });
        if (c.nota) this.texto(x + 8, this.y + 39, c.nota, { tam: 7, tono: 'suave', ancho: w - 16 });
      });
      this.y += h + 8;
    }
  }

  /** Filas etiqueta → valor, como el cierre del cuaderno: [{ etiqueta, valor, tipo?: 'total'|'resta'|'final' }]. */
  resumen(filas, { ancho = 280 } = {}) {
    const x1 = this.margen, x2 = this.margen + Math.min(ancho, this.anchoUtil);
    for (const f of filas) {
      const final = f.tipo === 'final';
      const alto = final ? 22 : 17;
      this.espacio(alto);
      if (f.tipo === 'total' || final) this.linea(x1, this.y + 1, x2, { tono: final ? 'texto' : 'linea', grosor: final ? 1 : 0.6 });
      const tam = final ? 11.5 : 10;
      const negrita = f.tipo === 'total' || final;
      const tono = f.tipo === 'resta' ? 'rojo' : final ? 'principal' : 'texto';
      this.texto(x1, this.y + tam + 3, f.etiqueta, { tam, negrita, tono, ancho: x2 - x1 - 90 });
      this.texto(x2, this.y + tam + 3, f.valor, { tam, negrita, tono, alinear: 'der' });
      this.y += alto;
    }
    this.y += 8;
  }

  /**
   * Tabla con cabecera que se repite en cada página.
   * columnas: [{ titulo, ancho (proporción), alinear: 'izq'|'der' }]
   * filas: arreglos de celdas, o { celdas, tipo: 'grupo'|'total' }
   */
  tabla({ columnas, filas, vacio = 'Sin datos.' }) {
    const total = columnas.reduce((t, c) => t + (c.ancho ?? 1), 0);
    const anchos = columnas.map((c) => this.anchoUtil * (c.ancho ?? 1) / total);
    const xs = anchos.map((_, i) => this.margen + anchos.slice(0, i).reduce((a, b) => a + b, 0));
    const pad = 4;
    const tam = 8.5;
    const celda = (texto, i, y, negrita, tono = 'texto') => {
      const der = columnas[i].alinear === 'der';
      this.texto(der ? xs[i] + anchos[i] - pad : xs[i] + pad, y, texto, { tam, negrita, tono, alinear: der ? 'der' : 'izq', ancho: anchos[i] - 2 * pad });
    };
    const cabecera = () => {
      this.rect(this.margen, this.y, this.anchoUtil, 18, 'cabeza');
      columnas.forEach((c, i) => celda(c.titulo, i, this.y + 12, true));
      this.y += 18;
    };

    this.espacio(18 + 16 * Math.min(3, Math.max(1, filas.length)));
    cabecera();
    if (!filas.length) {
      this.texto(this.margen + pad, this.y + 12, vacio, { tam, tono: 'suave', ancho: this.anchoUtil - 2 * pad });
      this.y += 22;
      return;
    }
    for (const f of filas) {
      const { celdas, tipo } = Array.isArray(f) ? { celdas: f, tipo: '' } : f;
      const alto = tipo === 'total' ? 18 : 15;
      if (this.y + alto > this.limite) { this.nuevaPagina(); cabecera(); }
      if (tipo === 'grupo') this.rect(this.margen, this.y, this.anchoUtil, alto, 'fondo');
      if (tipo === 'total') this.linea(this.margen, this.y + 1, this.margen + this.anchoUtil, { tono: 'texto', grosor: 0.9 });
      const negrita = tipo === 'grupo' || tipo === 'total';
      celdas.forEach((t, i) => { if (i < columnas.length && t !== null && t !== undefined && t !== '') celda(t, i, this.y + (tipo === 'total' ? 12.5 : 10.5), negrita); });
      if (!tipo) this.linea(this.margen, this.y + alto, this.margen + this.anchoUtil, { grosor: 0.4 });
      this.y += alto;
    }
    this.y += 10;
  }

  /* ---------- Archivo ---------- */
  /** Bytes del PDF. */
  bytes() {
    const paginas = this.paginas.length;
    const m = this.margen;
    this.paginas.forEach((ops, i) => {
      this.pagina = ops;
      const y = DocumentoPDF.ALTO - m + 6;
      if (this.pie) this.texto(m, y, this.pie, { tam: 7.5, tono: 'suave', ancho: this.anchoUtil - 80 });
      this.texto(DocumentoPDF.ANCHO - m, y, `Página ${i + 1} de ${paginas}`, { tam: 7.5, tono: 'suave', alinear: 'der' });
    });

    const objetos = [];
    const agregar = (contenido) => { objetos.push(contenido); return objetos.length; };
    const catalogo = agregar(null);
    const raiz = agregar(null);
    const f1 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const hijos = [];
    for (const ops of this.paginas) {
      const flujo = ops.join('\n');
      const contenido = agregar(`<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`);
      hijos.push(agregar(`<< /Type /Page /Parent ${raiz} 0 R /MediaBox [0 0 ${DocumentoPDF.ANCHO} ${DocumentoPDF.ALTO}] `
        + `/Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${contenido} 0 R >>`));
    }
    objetos[catalogo - 1] = `<< /Type /Catalog /Pages ${raiz} 0 R >>`;
    objetos[raiz - 1] = `<< /Type /Pages /Kids [${hijos.map((h) => `${h} 0 R`).join(' ')}] /Count ${hijos.length} >>`;
    const ahora = new Date();
    const fecha = `D:${ahora.getUTCFullYear()}${[ahora.getUTCMonth() + 1, ahora.getUTCDate(), ahora.getUTCHours(), ahora.getUTCMinutes(), ahora.getUTCSeconds()].map((x) => String(x).padStart(2, '0')).join('')}Z`;
    const info = agregar(`<< /Title ${textoUnicode(this.titulo)} /Producer (Taller) /CreationDate (${fecha}) >>`);

    // Todo es ASCII salvo la línea binaria del encabezado: 1 carácter = 1 byte, así las posiciones del xref cuadran.
    let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
    const posiciones = [];
    objetos.forEach((o, i) => { posiciones.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n${posiciones.map((p) => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}`;
    pdf += `trailer\n<< /Size ${objetos.length + 1} /Root ${catalogo} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i);
    return bytes;
  }

  blob() { return new Blob([this.bytes()], { type: 'application/pdf' }); }
}

/** Texto en UTF-16BE (para metadatos como el título del documento). */
function textoUnicode(texto) {
  let hex = 'FEFF';
  for (let i = 0; i < texto.length; i += 1) hex += texto.charCodeAt(i).toString(16).padStart(4, '0').toUpperCase();
  return `<${hex}>`;
}

/** Descarga el documento como archivo. */
export function descargarPDF(nombreArchivo, doc) {
  const url = URL.createObjectURL(doc.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = nombreArchivo;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
