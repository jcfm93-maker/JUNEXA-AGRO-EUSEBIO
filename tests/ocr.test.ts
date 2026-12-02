/**
 * Prueba de extremo a extremo del servicio OCR (Tesseract real) con documentos generados.
 * Ejecutar con: npm run test:ocr
 */
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { procesarDocumento } from "../src/server/ocr/servicio";
import { generarDocumentos } from "./documentos";

type Esperado = { total?: number | null; base?: number | null; cuota?: number | null; iva?: number | null; fecha?: string; numero?: string; cif?: string; tipo?: string; lineas?: number; paginas?: number; legible?: boolean };

const ESPERADO: Record<string, Esperado> = {
  "factura-limpia.png": { total: 118.8, base: 108, cuota: 10.8, iva: 10, fecha: "2026-11-14", numero: "F-2026/0153", cif: "B65410011", tipo: "Factura", lineas: 2 },
  "factura-varias-lineas.png": { total: 485.33, base: 401.1, cuota: 84.23, iva: 21, fecha: "2026-10-03", numero: "2026-889", cif: "A58818501", lineas: 8 },
  "ticket-movil-inclinado.jpg": { total: 67.9, base: null, cuota: null, fecha: "2026-11-05", tipo: "Ticket" },
  "albaran-girado-90.jpg": { total: 135, fecha: "2026-11-28", numero: "4512", tipo: "Albarán", lineas: 1 },
  "factura-boca-abajo.jpg": { total: 118.8, base: 108, cuota: 10.8, fecha: "2026-11-14" },
  "factura-baja-calidad.jpg": { total: 118.8, fecha: "2026-11-14", numero: "F-2026/0153", cif: "B65410011" },
  "factura-2-paginas-escaneada.pdf": { total: 485.33, base: 401.1, cuota: 84.23, paginas: 2, lineas: 8 },
  "factura-digital.pdf": { total: 118.8, base: 108, cuota: 10.8, fecha: "2026-11-14", numero: "F-2026/0153", paginas: 1 },
  "ilegible.jpg": { legible: false, total: null },
};

(async () => {
  const docs = await generarDocumentos();
  const dir = path.join(process.cwd(), "tests", "salida");
  mkdirSync(dir, { recursive: true });
  let fallos = 0;
  const filas: string[] = [];
  for (const [nombre, buf] of Object.entries(docs)) {
    writeFileSync(path.join(dir, nombre), buf);
    const r = await procesarDocumento(buf, nombre);
    writeFileSync(path.join(dir, nombre + ".json"), JSON.stringify(r, null, 2));
    const e = ESPERADO[nombre];
    const errores: string[] = [];
    const comp = (k: string, real: unknown, esp: unknown) => {
      if (esp === undefined) return;
      try { assert.deepEqual(real, esp); } catch { errores.push(`${k}: ${JSON.stringify(real)} ≠ ${JSON.stringify(esp)}`); }
    };
    comp("total", r.importes.total.valor, e.total);
    comp("base", r.importes.base.valor, e.base);
    comp("cuota", r.importes.cuotaIva.valor, e.cuota);
    comp("iva%", r.importes.ivaPct.valor, e.iva);
    comp("fecha", r.documento.fecha.valor, e.fecha);
    comp("numero", r.documento.numero.valor, e.numero);
    comp("cif", r.proveedor.cif.valor, e.cif);
    comp("tipo", r.documento.tipo.valor, e.tipo);
    comp("lineas", r.lineas.length, e.lineas);
    comp("paginas", r.paginas, e.paginas);
    comp("legible", r.legible, e.legible ?? true);
    if (errores.length) fallos++;
    filas.push(`${errores.length ? "✗" : "✓"} ${nombre.padEnd(34)} ${String(r.duracionMs).padStart(6)} ms  conf ${String(r.confianzaOcr).padStart(3)}  giro ${r.rotaciones.join("/")}°  ${errores.join("; ")}`);
    console.log(filas[filas.length - 1]);
  }
  writeFileSync(path.join(dir, "resumen.txt"), filas.join("\n") + "\n");
  const { obtenerWorker } = await import("../src/server/ocr/motor");
  await (await obtenerWorker()).terminate();
  if (fallos) { console.log(`\n${fallos} documento(s) con diferencias`); process.exit(1); }
  console.log("\nOK: OCR de extremo a extremo");
})();
