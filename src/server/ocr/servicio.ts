import "server-only";
import { createHash } from "node:crypto";
import { extraerDatos } from "@/lib/ocr/extract";
import type { ResultadoOcr } from "@/lib/ocr/types";
import { reconocer, type Palabra } from "./motor";
import { pdfAImagenes } from "./pdf";
import sharp from "sharp";
import { escalarATexto, estimarInclinacion, girar, mejorar, miniatura, normalizar } from "./preprocesar";
import { ErrorOcr, validarArchivo } from "./validar";

/** Puntuación de una lectura: confianza de Tesseract ponderada por la cantidad de palabras reales. */
function puntuar(r: { texto: string; confianza: number }) {
  const palabras = (r.texto.match(/\p{L}{3,}/gu) ?? []).length;
  return r.confianza * Math.min(1, palabras / 25);
}

function mediana(xs: number[]) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
}

/** Proporción alto/ancho de las palabras largas: >1 indica texto en vertical (documento girado 90°). */
function verticalidad(palabras: Palabra[]) {
  return mediana(palabras.filter((p) => p.text.length >= 4).map((p) => (p.y1 - p.y0) / Math.max(1, p.x1 - p.x0)));
}

function alturaPalabras(palabras: Palabra[]) {
  return mediana(palabras.filter((p) => /\p{L}{2,}/u.test(p.text)).map((p) => p.y1 - p.y0));
}

async function procesarPagina(original: Buffer) {
  let img = await normalizar(original);

  // 1) Orientación: primera lectura y, si hace falta, pruebas a 90/270 o 180 grados
  let lectura = await reconocer(await miniatura(img, 1400));
  let orientacion = 0;
  const candidatos = verticalidad(lectura.palabras) > 1.2 ? [90, 270] : puntuar(lectura) < 55 ? [180] : [];
  if (candidatos.length) {
    let mejor = { grados: 0, r: lectura, p: candidatos.length === 2 ? -1 : puntuar(lectura) };
    for (const g of candidatos) {
      const r = await reconocer(await miniatura(await girar(img, g), 1400));
      if (puntuar(r) > mejor.p) mejor = { grados: g, r, p: puntuar(r) };
    }
    orientacion = mejor.grados;
    lectura = mejor.r;
    img = await girar(img, orientacion);
  }

  // 2) Escala: llevamos el texto a la altura que mejor lee Tesseract
  const meta = await miniaturaEscala(img);
  ({ img } = await escalarATexto(img, alturaPalabras(lectura.palabras) / meta));

  // 3) Inclinación
  const inclinacion = await estimarInclinacion(img);
  img = await girar(img, inclinacion);

  // 4) Lectura final; con imágenes pobres probamos también la versión mejorada (contraste, ruido, nitidez)
  let r = await reconocer(img);
  if (r.confianza < 85) {
    const r2 = await reconocer(await mejorar(img));
    if (puntuar(r2) > puntuar(r)) r = r2;
  }
  return { texto: r.texto, confianza: r.confianza, rotacion: Math.round((orientacion + inclinacion) * 100) / 100 };
}

/** Factor entre la miniatura usada en la primera lectura y la imagen completa. */
async function miniaturaEscala(img: Buffer) {
  const m = await sharp(img).metadata();
  const lado = Math.max(m.width ?? 1, m.height ?? 1);
  return lado > 1400 ? 1400 / lado : 1;
}

export async function procesarDocumento(buf: Buffer, nombreArchivo: string): Promise<ResultadoOcr> {
  const inicio = Date.now();
  const tipo = validarArchivo(buf);
  const hash = createHash("sha256").update(buf).digest("hex");
  let paginas: Buffer[];
  try {
    paginas = tipo === "pdf" ? await pdfAImagenes(buf) : [buf];
  } catch (e) {
    if (e instanceof ErrorOcr) throw e;
    throw new ErrorOcr("No se ha podido abrir el documento.");
  }

  const textos: string[] = [];
  const confianzas: number[] = [];
  const rotaciones: number[] = [];
  for (const p of paginas) {
    let r;
    try {
      r = await procesarPagina(p);
    } catch (e) {
      if (e instanceof ErrorOcr) throw e;
      console.error("[ocr] fallo procesando página", e);
      throw new ErrorOcr("No se ha podido procesar la imagen. Prueba con otra foto.", 422);
    }
    textos.push(r.texto);
    confianzas.push(r.confianza);
    rotaciones.push(r.rotacion);
  }
  const texto = textos.join("\n\n").trim();
  // confianza media ponderada por longitud de texto
  const pesos = textos.map((t) => Math.max(1, t.length));
  const confianzaOcr = Math.round(confianzas.reduce((s, c, i) => s + c * pesos[i], 0) / pesos.reduce((a, b) => a + b, 0));
  const letras = (texto.match(/\p{L}/gu) ?? []).length;
  const legible = confianzaOcr >= 35 && letras >= 20;

  const datos = extraerDatos(texto, { confianzaOcr });
  if (!legible) datos.avisos.unshift("El documento es ilegible o no contiene texto. Haz otra foto con más luz, de frente y sin sombras.");
  return {
    ...datos,
    legible,
    confianzaOcr,
    paginas: paginas.length,
    hash,
    nombreArchivo: nombreArchivo.slice(0, 120),
    tipoArchivo: tipo,
    texto,
    duracionMs: Date.now() - inicio,
    rotaciones,
  };
}
