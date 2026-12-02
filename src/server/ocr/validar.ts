import "server-only";

export const TAMANO_MAXIMO = 15 * 1024 * 1024; // 15 MB
export const PAGINAS_MAXIMAS = 10;

export type TipoArchivo = "jpeg" | "png" | "webp" | "tiff" | "gif" | "pdf";

export class ErrorOcr extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Detecta el tipo real por los primeros bytes (no nos fiamos de la extensión ni del MIME del navegador). */
export function detectarTipo(buf: Buffer): TipoArchivo | "heic" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  if (buf.toString("ascii", 0, 5) === "%PDF-") return "pdf";
  if (buf.toString("ascii", 0, 3) === "GIF") return "gif";
  if ((buf[0] === 0x49 && buf[1] === 0x49 && buf[2] === 0x2a && buf[3] === 0) || (buf[0] === 0x4d && buf[1] === 0x4d && buf[2] === 0 && buf[3] === 0x2a)) return "tiff";
  const ftyp = buf.toString("ascii", 4, 12);
  if (/^ftyp(heic|heix|hevc|mif1|msf1)/.test(ftyp)) return "heic";
  return null;
}

export function validarArchivo(buf: Buffer): TipoArchivo {
  if (!buf.length) throw new ErrorOcr("El archivo está vacío.");
  if (buf.length > TAMANO_MAXIMO) throw new ErrorOcr(`El archivo supera el máximo de ${TAMANO_MAXIMO / 1024 / 1024} MB.`, 413);
  const tipo = detectarTipo(buf);
  if (tipo === "heic") throw new ErrorOcr("Las fotos HEIC de iPhone no se pueden leer. Haz la foto desde la app o cambia la cámara a «Más compatible» (JPG).", 415);
  if (!tipo) throw new ErrorOcr("Formato no admitido. Usa una foto (JPG, PNG, WEBP) o un PDF.", 415);
  return tipo;
}
