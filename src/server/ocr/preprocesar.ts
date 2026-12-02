import "server-only";
import sharp from "sharp";

const LADO_MAX = 3200;
/** Altura de palabra (px) con la que Tesseract lee mejor: ~30-35 px. */
export const ALTURA_OBJETIVO = 34;

/** Corrige la orientación EXIF, pasa a escala de grises y limita el tamaño (sin ampliar). */
export async function normalizar(entrada: Buffer): Promise<Buffer> {
  const img = sharp(entrada, { failOn: "none", limitInputPixels: 80_000_000 }).rotate();
  const meta = await img.metadata();
  let w = meta.autoOrient?.width ?? meta.width ?? 0;
  let h = meta.autoOrient?.height ?? meta.height ?? 0;
  if (!w || !h) throw new Error("Imagen sin dimensiones");
  const escala = Math.max(w, h) > LADO_MAX ? LADO_MAX / Math.max(w, h) : 1;
  w = Math.round(w * escala);
  h = Math.round(h * escala);
  return img.resize(w, h, { kernel: "lanczos3" }).flatten({ background: "#ffffff" }).grayscale().png().toBuffer();
}

/** Gira la imagen un ángulo (en grados, sentido horario) con fondo blanco. */
export async function girar(img: Buffer, grados: number): Promise<Buffer> {
  if (!grados) return img;
  return sharp(img).rotate(grados, { background: "#ffffff" }).png().toBuffer();
}

/** Versión reducida para pruebas rápidas de orientación. */
export async function miniatura(img: Buffer, ancho = 1000): Promise<Buffer> {
  return sharp(img).resize({ width: ancho, height: ancho, fit: "inside", withoutEnlargement: true }).png().toBuffer();
}

/**
 * Estima la inclinación del texto (grados) maximizando la varianza del perfil de proyección horizontal.
 * Funciona bien para inclinaciones de hasta ±10°.
 */
export async function estimarInclinacion(img: Buffer): Promise<number> {
  const base = await sharp(img).resize({ width: 700, withoutEnlargement: true }).threshold(160).negate().png().toBuffer();
  const puntuar = async (ang: number) => {
    const { data, info } = await sharp(base).rotate(ang, { background: "#000000" }).raw().toBuffer({ resolveWithObject: true });
    const filas = new Float64Array(info.height);
    for (let y = 0; y < info.height; y++) {
      let s = 0;
      const off = y * info.width * info.channels;
      for (let x = 0; x < info.width; x++) s += data[off + x * info.channels];
      filas[y] = s;
    }
    let media = 0;
    for (const v of filas) media += v;
    media /= filas.length;
    let varz = 0;
    for (const v of filas) varz += (v - media) ** 2;
    return varz / filas.length;
  };
  let mejor = 0;
  let mejorP = await puntuar(0);
  for (let a = -10; a <= 10; a += 1) {
    if (a === 0) continue;
    const p = await puntuar(a);
    if (p > mejorP) { mejorP = p; mejor = a; }
  }
  // Afinar en pasos de 0,25°
  const centro = mejor;
  for (let a = centro - 0.75; a <= centro + 0.75; a += 0.25) {
    if (a === centro) continue;
    const p = await puntuar(a);
    if (p > mejorP) { mejorP = p; mejor = a; }
  }
  return Math.abs(mejor) < 0.3 ? 0 : mejor;
}

/** Mejora para OCR: contraste, eliminación de ruido y nitidez. */
export async function mejorar(img: Buffer): Promise<Buffer> {
  return sharp(img)
    .normalise({ lower: 1, upper: 99 })
    .median(3)
    .sharpen({ sigma: 1, m1: 0.5, m2: 2 })
    .png()
    .toBuffer();
}

/** Reescala para que la altura media de las palabras quede cerca de la ideal para Tesseract. */
export async function escalarATexto(img: Buffer, alturaPalabra: number): Promise<{ img: Buffer; escala: number }> {
  if (!alturaPalabra) return { img, escala: 1 };
  let escala = ALTURA_OBJETIVO / alturaPalabra;
  if (escala > 0.8 && escala < 1.3) return { img, escala: 1 };
  const meta = await sharp(img).metadata();
  escala = Math.min(escala, 3, 4500 / Math.max(meta.width ?? 1, meta.height ?? 1));
  escala = Math.max(escala, 0.4);
  const out = await sharp(img).resize(Math.round((meta.width ?? 1) * escala), Math.round((meta.height ?? 1) * escala), { kernel: "lanczos3" }).png().toBuffer();
  return { img: out, escala };
}
