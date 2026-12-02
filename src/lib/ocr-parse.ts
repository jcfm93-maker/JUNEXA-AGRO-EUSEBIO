export type OcrFields = {
  fecha?: string; // yyyy-mm-dd
  importe?: number;
  proveedor?: string;
  numero?: string;
  texto: string;
};

/** Convierte "1.234,56" / "1234.56" / "12,5" en número. */
export function parseAmount(raw: string): number | undefined {
  let s = raw.replace(/[€\s]/g, "");
  if (!/\d/.test(s)) return undefined;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma > lastDot) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

function parseDate(text: string): string | undefined {
  const m = text.match(/\b(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\b/);
  if (!m) return undefined;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  let y = Number(m[3]);
  if (y < 100) y += 2000;
  if (d < 1 || d > 31 || mo < 1 || mo > 12) return undefined;
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

const AMOUNT_RE = /(\d{1,3}(?:[.\s]\d{3})*(?:,\d{2})|\d+(?:[.,]\d{2}))\s*€?/g;

function parseTotal(lines: string[]): number | undefined {
  // 1) Línea con "total" (preferimos "total a pagar"/"total factura", evitando "subtotal")
  const totalLines = lines.filter((l) => /total/i.test(l) && !/sub\s*total|base/i.test(l));
  for (const l of totalLines.reverse()) {
    const amounts = [...l.matchAll(AMOUNT_RE)].map((m) => parseAmount(m[1])).filter((n): n is number => n !== undefined);
    if (amounts.length) return amounts[amounts.length - 1];
  }
  // 2) Si no, el importe más alto con decimales
  const all = lines.flatMap((l) => [...l.matchAll(AMOUNT_RE)].map((m) => parseAmount(m[1])));
  const nums = all.filter((n): n is number => n !== undefined && n > 0);
  return nums.length ? Math.max(...nums) : undefined;
}

function parseNumero(text: string): string | undefined {
  const m = text.match(/(?:albar[aá]n|factura|ticket|n[º°o]\.?|num(?:ero)?\.?)\s*(?:n[º°o]\.?)?\s*[:#]?\s*([A-Z0-9][A-Z0-9\-\/]{2,})/i);
  return m?.[1];
}

function parseProveedor(lines: string[]): string | undefined {
  for (const l of lines.slice(0, 6)) {
    const clean = l.replace(/[^\p{L}\d\s.,&\-]/gu, "").trim();
    if (clean.length < 3) continue;
    if (/^(factura|albar[aá]n|ticket|fecha|cif|nif|tel|c\/|calle|avda)/i.test(clean)) continue;
    if (!/\p{L}{3,}/u.test(clean)) continue;
    return clean.slice(0, 80);
  }
  return undefined;
}

export function parseOcrText(text: string): OcrFields {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return {
    fecha: parseDate(text),
    importe: parseTotal(lines),
    proveedor: parseProveedor(lines),
    numero: parseNumero(text),
    texto: lines.join("\n"),
  };
}
