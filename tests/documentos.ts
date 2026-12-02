/** Genera documentos de prueba (facturas, tickets, albaranes, PDF) con distintos defectos. */
import { createCanvas } from "@napi-rs/canvas";
import { PDFDocument, StandardFonts } from "pdf-lib";
import sharp from "sharp";

type Linea = string | [string, ...string[]];

function pintar(lineas: Linea[], opts: { ancho?: number; fuente?: number; mono?: boolean; fondo?: string } = {}) {
  const ancho = opts.ancho ?? 1240;
  const fs = opts.fuente ?? 26;
  const alto = Math.max(400, 80 + lineas.length * fs * 1.9);
  const c = createCanvas(ancho, alto);
  const g = c.getContext("2d");
  g.fillStyle = opts.fondo ?? "#ffffff";
  g.fillRect(0, 0, ancho, alto);
  g.fillStyle = "#111";
  g.font = `${fs}px ${opts.mono ? "DejaVu Sans Mono" : "DejaVu Sans"}`;
  lineas.forEach((l, i) => {
    const y = 60 + i * fs * 1.9;
    if (typeof l === "string") g.fillText(l, 50, y);
    else {
      // columnas: primera a la izquierda, resto alineadas a la derecha en posiciones fijas
      g.fillText(l[0], 50, y);
      const cols = l.slice(1);
      cols.forEach((t, j) => {
        const x = ancho - 60 - (cols.length - 1 - j) * Math.round(ancho * 0.14);
        g.fillText(t, x - g.measureText(t).width, y);
      });
    }
  });
  return c.encode("png");
}

export const FACTURA: Linea[] = [
  "AGROSUMINISTROS LA VEGA S.L.",
  "CIF: B65410011",
  "C/ Mayor 12, 30001 Murcia",
  "Tel. 968 000 111",
  "",
  "FACTURA Nº F-2026/0153",
  "Fecha: 14/11/2026",
  "Cliente: Eusebio Martínez   NIF: 12345678Z",
  "",
  ["DESCRIPCIÓN", "CANT.", "PRECIO", "IMPORTE"],
  ["Nitrato potásico saco 25 kg", "2", "48,00", "96,00"],
  ["Sulfato de magnesio", "10 kg", "1,20", "12,00"],
  "",
  ["Base imponible", "108,00"],
  ["IVA 10%", "10,80"],
  ["TOTAL FACTURA", "118,80 €"],
];

export const FACTURA_LARGA: Linea[] = [
  "COOPERATIVA AGRICOLA SAN ISIDRO S.COOP.",
  "CIF A58818501",
  "Ctra. de Alicante km 4, 30007 Murcia",
  "Factura: 2026-889        Fecha: 03/10/2026",
  "",
  ["Producto", "Uds", "Precio", "Importe"],
  ["Abamectina 1 L", "4", "22,50", "90,00"],
  ["Aceite parafínico 5 L", "2", "18,00", "36,00"],
  ["Cobre 50% 1 kg", "6", "9,75", "58,50"],
  ["Mojante agrícola", "3", "7,20", "21,60"],
  ["Abono foliar hierro", "5", "12,40", "62,00"],
  ["Trampas cromáticas", "20", "0,85", "17,00"],
  ["Guantes nitrilo", "4", "6,50", "26,00"],
  ["Cinta de riego 16 mm", "2", "45,00", "90,00"],
  "",
  ["Base imponible", "401,10"],
  ["IVA 21%", "84,23"],
  ["TOTAL", "485,33 €"],
];

export const TICKET: Linea[] = [
  "GASOLINERA EL PALMAR",
  "B65410011",
  "FACTURA SIMPLIFICADA",
  "Nº T-0045821",
  "05/11/2026 08:14",
  "",
  "GASOLEO B 62,35 L x 1,089",
  ["", "67,90"],
  "",
  ["TOTAL", "67,90 €"],
  "IVA INCLUIDO",
];

export const ALBARAN: Linea[] = [
  "TRANSPORTES Y ABONOS GARCIA S.L.",
  "NIF B65410011",
  "ALBARÁN DE ENTREGA Nº 4512",
  "Fecha: 28/11/2026",
  "",
  ["Artículo", "Cantidad", "Precio", "Importe"],
  ["Estiércol de oveja", "3 t", "45,00", "135,00"],
  "",
  ["Total albarán", "135,00"],
];

async function jpegMovil(png: Buffer, o: { girar?: number; calidad?: number; ancho?: number; desenfoque?: number; ruido?: boolean; gris?: boolean }) {
  let img = sharp(png).flatten({ background: "#ffffff" });
  if (o.gris) img = img.linear(0.8, 25); // menos contraste y fondo grisáceo
  if (o.desenfoque) img = img.blur(o.desenfoque);
  if (o.ancho) img = img.resize({ width: o.ancho });
  let buf = await img.png().toBuffer();
  if (o.ruido) {
    const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
    for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, data[i] + Math.round((Math.random() - 0.5) * 60)));
    buf = await sharp(data, { raw: info }).png().toBuffer();
  }
  if (o.girar) buf = await sharp(buf).rotate(o.girar, { background: "#e8e4dc" }).png().toBuffer();
  return sharp(buf).jpeg({ quality: o.calidad ?? 80 }).toBuffer();
}

async function pdfEscaneado(paginas: Buffer[]) {
  const doc = await PDFDocument.create();
  for (const p of paginas) {
    const img = await doc.embedJpg(await sharp(p).jpeg({ quality: 70 }).toBuffer());
    const pg = doc.addPage([595, 842]);
    const esc = Math.min(555 / img.width, 802 / img.height);
    pg.drawImage(img, { x: 20, y: 842 - 20 - img.height * esc, width: img.width * esc, height: img.height * esc });
  }
  return Buffer.from(await doc.save());
}

async function pdfDigital(lineas: string[]) {
  const doc = await PDFDocument.create();
  const f = await doc.embedFont(StandardFonts.Helvetica);
  const pg = doc.addPage([595, 842]);
  lineas.forEach((l, i) => pg.drawText(l, { x: 50, y: 790 - i * 22, size: 12, font: f }));
  return Buffer.from(await doc.save());
}

export async function generarDocumentos() {
  const factura = await pintar(FACTURA);
  const larga = await pintar(FACTURA_LARGA);
  const ticket = await pintar(TICKET, { ancho: 620, fuente: 24, mono: true });
  const albaran = await pintar(ALBARAN);
  const pag1 = await pintar(FACTURA_LARGA.slice(0, 11));
  const pag2 = await pintar(["COOPERATIVA AGRICOLA SAN ISIDRO S.COOP.   Factura 2026-889   Página 2", "", ...FACTURA_LARGA.slice(11)]);
  const ruido = await sharp({ create: { width: 900, height: 700, channels: 3, background: "#808080" } }).png().toBuffer();
  return {
    "factura-limpia.png": factura,
    "factura-varias-lineas.png": larga,
    "ticket-movil-inclinado.jpg": await jpegMovil(ticket, { girar: 4, calidad: 55, desenfoque: 0.6, gris: true }),
    "albaran-girado-90.jpg": await jpegMovil(albaran, { girar: 90, calidad: 75 }),
    "factura-boca-abajo.jpg": await jpegMovil(factura, { girar: 180, calidad: 75 }),
    "factura-baja-calidad.jpg": await jpegMovil(factura, { ancho: 640, calidad: 30, desenfoque: 0.8, ruido: true, gris: true }),
    "factura-2-paginas-escaneada.pdf": await pdfEscaneado([pag1, pag2]),
    "factura-digital.pdf": await pdfDigital(FACTURA.map((l) => (typeof l === "string" ? l : l.join("    ")))),
    "ilegible.jpg": await jpegMovil(ruido, { ruido: true, desenfoque: 3, calidad: 40 }),
  } as Record<string, Buffer>;
}
