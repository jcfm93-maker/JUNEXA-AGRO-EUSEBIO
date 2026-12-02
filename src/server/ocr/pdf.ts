import "server-only";
import path from "node:path";
import { createCanvas, type Canvas, type SKRSContext2D } from "@napi-rs/canvas";
import { ErrorOcr, PAGINAS_MAXIMAS } from "./validar";

type CanvasYContexto = { canvas: Canvas; context: SKRSContext2D };

class FabricaCanvas {
  create(w: number, h: number): CanvasYContexto {
    const canvas = createCanvas(Math.max(1, Math.floor(w)), Math.max(1, Math.floor(h)));
    return { canvas, context: canvas.getContext("2d") };
  }
  reset(cc: CanvasYContexto, w: number, h: number) {
    cc.canvas.width = Math.max(1, Math.floor(w));
    cc.canvas.height = Math.max(1, Math.floor(h));
  }
  destroy(cc: CanvasYContexto) {
    cc.canvas.width = 0;
    cc.canvas.height = 0;
  }
}

/** Convierte cada página del PDF en una imagen PNG a ~250 ppp. */
export async function pdfAImagenes(buf: Buffer): Promise<Buffer[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const raiz = path.join(process.cwd(), "node_modules", "pdfjs-dist");
  let doc;
  try {
    doc = await pdfjs.getDocument({
      data: new Uint8Array(buf),
      CanvasFactory: FabricaCanvas,
      standardFontDataUrl: path.join(raiz, "standard_fonts") + path.sep,
      cMapUrl: path.join(raiz, "cmaps") + path.sep,
      cMapPacked: true,
      disableFontFace: true,
      isEvalSupported: false,
      useSystemFonts: false,
    } as Parameters<typeof pdfjs.getDocument>[0]).promise;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/password/i.test(msg)) throw new ErrorOcr("El PDF está protegido con contraseña.");
    throw new ErrorOcr("El PDF está dañado o no se puede abrir.");
  }
  if (doc.numPages > PAGINAS_MAXIMAS) throw new ErrorOcr(`El PDF tiene ${doc.numPages} páginas. El máximo es ${PAGINAS_MAXIMAS}.`);
  const out: Buffer[] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    const base = page.getViewport({ scale: 1 });
    // ~250 ppp sin pasar de 3200 px de lado
    const escala = Math.min(250 / 72, 3200 / Math.max(base.width, base.height));
    const viewport = page.getViewport({ scale: escala });
    const fabrica = new FabricaCanvas();
    const cc = fabrica.create(viewport.width, viewport.height);
    cc.context.fillStyle = "#ffffff";
    cc.context.fillRect(0, 0, cc.canvas.width, cc.canvas.height);
    await page.render({ canvasContext: cc.context as unknown as CanvasRenderingContext2D, viewport, canvasFactory: fabrica } as Parameters<typeof page.render>[0]).promise;
    out.push(await cc.canvas.encode("png"));
    page.cleanup();
  }
  await doc.destroy();
  return out;
}
