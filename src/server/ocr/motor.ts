import "server-only";
import os from "node:os";
import path from "node:path";
import { createWorker, OEM, PSM, type Worker } from "tesseract.js";

/** Idiomas: español principal, inglés como apoyo (marcas y productos). */
export const IDIOMAS = ["spa", "eng"];

let workerPromesa: Promise<Worker> | null = null;

/** Un único worker de Tesseract reutilizado entre peticiones (se reinicia si falla). */
export function obtenerWorker(): Promise<Worker> {
  if (!workerPromesa) {
    workerPromesa = (async () => {
      const w = await createWorker(IDIOMAS, OEM.LSTM_ONLY, {
        langPath: path.join(process.cwd(), "ocr-data"),
        cachePath: path.join(os.tmpdir(), "tesseract-cache"),
        gzip: true,
      });
      await w.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      });
      return w;
    })().catch((e) => {
      workerPromesa = null;
      throw e;
    });
  }
  return workerPromesa;
}

export type Palabra = { text: string; x0: number; x1: number; y0: number; y1: number };

/**
 * Reconstruye las filas del documento a partir de la posición de cada palabra.
 * Tesseract separa a veces las columnas de una tabla en bloques distintos; así cada fila
 * (descripción, cantidad, precio, importe) vuelve a quedar en una sola línea.
 */
export function reconstruirFilas(palabras: Palabra[]): string {
  const ps = palabras.filter((p) => p.text.trim()).sort((a, b) => (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2);
  if (!ps.length) return "";
  const alturaMedia = ps.reduce((s, p) => s + (p.y1 - p.y0), 0) / ps.length;
  const filas: Palabra[][] = [];
  for (const p of ps) {
    const cy = (p.y0 + p.y1) / 2;
    const fila = filas.find((f) => {
      const fy = f.reduce((s, q) => s + (q.y0 + q.y1) / 2, 0) / f.length;
      return Math.abs(fy - cy) < alturaMedia * 0.55;
    });
    if (fila) fila.push(p);
    else filas.push([p]);
  }
  filas.sort((a, b) => a[0].y0 - b[0].y0);
  return filas
    .map((f) => {
      f.sort((a, b) => a.x0 - b.x0);
      const anchoLetra = f.reduce((s, p) => s + (p.x1 - p.x0) / Math.max(1, p.text.length), 0) / f.length;
      let linea = f[0].text;
      for (let i = 1; i < f.length; i++) {
        const hueco = f[i].x0 - f[i - 1].x1;
        linea += (hueco > anchoLetra * 2.5 ? "  " : " ") + f[i].text;
      }
      return linea;
    })
    .join("\n");
}

export async function reconocer(img: Buffer): Promise<{ texto: string; confianza: number; palabras: Palabra[] }> {
  const w = await obtenerWorker();
  try {
    const { data } = await w.recognize(img, {}, { text: true, blocks: true });
    const palabras: Palabra[] = [];
    for (const b of data.blocks ?? [])
      for (const par of b.paragraphs)
        for (const l of par.lines)
          for (const wd of l.words) palabras.push({ text: wd.text, ...wd.bbox });
    const texto = palabras.length ? reconstruirFilas(palabras) : data.text ?? "";
    return { texto, confianza: Math.round(data.confidence ?? 0), palabras };
  } catch (e) {
    // Si el worker queda en mal estado, lo descartamos para la siguiente petición
    workerPromesa = null;
    await w.terminate().catch(() => {});
    throw e;
  }
}
