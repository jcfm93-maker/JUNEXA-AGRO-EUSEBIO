/**
 * Extracción de campos de facturas, albaranes y tickets a partir del texto de Tesseract.
 * Solo reglas: si un dato no aparece en el documento se deja vacío (nunca se inventa).
 */
import { buscarNifsCorrigiendo as buscarNifs, validarNif } from "./nif";
import type { Campo, Confianza, DatosExtraidos, LineaProducto, TipoDocumento } from "./types";

const vacio = <T,>(): Campo<T> => ({ valor: null, confianza: "baja" });
const campo = <T,>(valor: T | null | undefined, confianza: Confianza): Campo<T> =>
  valor === null || valor === undefined || valor === "" ? vacio<T>() : { valor, confianza };

// ---------------------------------------------------------------------------
// Números
// ---------------------------------------------------------------------------

/** Importe con decimales: 1.234,56 · 1234,56 · 1,234.56 · 96.00 · -12,30 */
const IMPORTE_SRC = String.raw`-?\d{1,3}(?:[.\s]\d{3})+[.,]\d{2}(?!\d)|-?\d+[.,]\d{2}(?!\d)`;
const NUMERO_SRC = String.raw`-?\d{1,3}(?:[.\s]\d{3})+(?:[.,]\d{1,3})?(?!\d)|-?\d+(?:[.,]\d{1,3})?(?!\d)`;

export function parseNumero(raw: string): number | null {
  let s = raw.replace(/[€\s]/g, "").replace(/^\((.*)\)$/, "-$1");
  if (!/\d/.test(s)) return null;
  const coma = s.lastIndexOf(",");
  const punto = s.lastIndexOf(".");
  if (coma > -1 && punto > -1) {
    s = coma > punto ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (coma > -1) {
    s = s.replace(",", ".");
  } else if (punto > -1 && /\.\d{3}$/.test(s) && !/\.\d{3}\./.test(s) && s.split(".").length > 2) {
    s = s.replace(/\./g, "");
  }
  const n = Number(s);
  return Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null;
}

export function importesEn(linea: string): number[] {
  return [...linea.matchAll(new RegExp(IMPORTE_SRC, "g"))]
    .map((m) => parseNumero(m[0]))
    .filter((n): n is number => n !== null);
}

function numerosEn(linea: string): { valor: number; texto: string; index: number }[] {
  return [...linea.matchAll(new RegExp(NUMERO_SRC, "g"))]
    .map((m) => ({ valor: parseNumero(m[0])!, texto: m[0], index: m.index ?? 0 }))
    .filter((x) => x.valor !== null);
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const casi = (a: number, b: number, tol = 0.02) => Math.abs(a - b) <= Math.max(tol, Math.abs(b) * 0.001);

// ---------------------------------------------------------------------------
// Normalización del texto de OCR
// ---------------------------------------------------------------------------

export function normalizarTexto(texto: string): string[] {
  return texto
    .replace(/\r/g, "")
    .split("\n")
    .map((l) =>
      l
        .replace(/[|¦]/g, " ")
        .replace(/[“”«»]/g, '"')
        .replace(/[‘’`´]/g, "'")
        // "nº" suele salir como ne, n°, n9, no.
        .replace(/\b[Nn][º°oe9¢S5?*#]\s*[.:]?(?=\s*[A-Z]{0,4}[\-\/]?\d)/g, "Nº ")
        // O/o/l dentro de cifras → 0/1 (p. ej. "1O5,6O")
        .replace(/(?<=\d)[Oo](?=[\d.,])|(?<=[\d.,])[Oo](?=\d|\b)/g, "0")
        .replace(/(?<=\d)[lI](?=\d)/g, "1")
        // "€" pegado o leído como "E" al final de un importe
        .replace(/(\d[.,]\d{2})\s?E\b/g, "$1 €")
        // "10:80" en líneas de importes → "10,80"
        .replace(/(\d{1,3}):(\d{2})(?!\d)/g, (m, a, b, _o, linea: string) => (/(iva|total|base|importe|precio|cuota|neto)/i.test(linea) ? `${a},${b}` : m))
        .replace(/\s{2,}/g, "  ")
        .trim(),
    )
    .filter((l) => l.length > 0);
}

// ---------------------------------------------------------------------------
// Fechas
// ---------------------------------------------------------------------------

const MESES: Record<string, number> = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8,
  septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
  ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, sept: 9, oct: 10, nov: 11, dic: 12,
};

function fechaValida(d: number, m: number, y: number, hoy: Date): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const f = new Date(Date.UTC(y, m - 1, d));
  if (f.getUTCDate() !== d) return null;
  if (y < 2000 || f.getTime() > hoy.getTime() + 366 * 86400000) return null;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function fechasEn(linea: string, hoy: Date): string[] {
  const out: string[] = [];
  for (const m of linea.matchAll(/\b(\d{1,2})\s?[\/\-.]\s?(\d{1,2})\s?[\/\-.]\s?(\d{4}|\d{2})\b/g)) {
    const f = fechaValida(Number(m[1]), Number(m[2]), Number(m[3]), hoy);
    if (f) out.push(f);
  }
  for (const m of linea.matchAll(/\b(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})\b/g)) {
    const f = fechaValida(Number(m[3]), Number(m[2]), Number(m[1]), hoy);
    if (f) out.push(f);
  }
  for (const m of linea.toLowerCase().matchAll(/\b(\d{1,2})\s*(?:de\s+)?([a-záéíóú]{3,10})\.?\s*(?:de\s+|del\s+)?(\d{4})\b/g)) {
    const mes = MESES[m[2].normalize("NFD").replace(/[̀-ͯ]/g, "")];
    if (mes) {
      const f = fechaValida(Number(m[1]), mes, Number(m[3]), hoy);
      if (f) out.push(f);
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Etiquetas
// ---------------------------------------------------------------------------

const RE_TOTAL = /\b(total\s*(a\s*pagar|factura|documento|albar[aá]n|eur|euros|importe)?|importe\s*total|total\s*€|a\s*pagar|l[ií]quido)\b/i;
const RE_NO_TOTAL = /\b(sub\s*-?\s*total|total\s*(bruto|base|bases|neto\s*l[ií]neas|unidades|uds|kg|kilos|art[ií]culos|iva|cuota|dto|descuento)|base)\b/i;
const RE_BASE = /\b(base\s*imp(onible)?|b\.?\s*imp(onible)?|base|neto|subtotal|importe\s*neto|total\s*bruto)\b/i;
const RE_IVA = /\b(i\.?\s?v\.?\s?a\.?|cuota|impuesto|igic)\b/i;
const RE_DTO = /\b(dto\.?|descuento|desc\.|bonificaci[oó]n|rappel)\b/i;
const RE_DIRECCION = /(?:^|\s)c\.?\/|\b(calle|avda\.?|avenida|av\.|ctra\.?|carretera|plaza|pza\.?|camino|paseo|pol\.?\s*ind|pol[ií]gono\s+industrial|paraje|partida|ronda|traves[ií]a|apdo)\b|\b\d{5}\b\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+/i;
const RE_SOCIEDAD = /\b(s\.?\s?l\.?u?|s\.?\s?a\.?u?|s\.?\s?coop\.?|coop(erativa)?|s\.?a\.?t\.?|c\.?\s?b\.?|s\.?l\.?l\.?|sociedad|hermanos|hnos\.?)(\s|$|\.|,)/i;
const RE_CLIENTE = /\b(cliente|destinatario|facturar\s+a|datos\s+del\s+cliente|comprador|enviar\s+a)\b/i;
const RE_CABECERA_TABLA = /\b(descripci[oó]n|concepto|art[ií]culo|producto|cant(idad)?\.?|uds?\.?|precio|importe)\b/gi;
const UNIDADES = /\b(kg|kgs|kilos?|g|gr|t|tn|toneladas?|l|lt|lts|litros?|ml|ud|uds|unid|unidades?|u|sacos?|cajas?|m|m2|m3|ha|garrafas?|bidones?|botes?|pal[eé]s?)\b\.?/i;

function normalizaUnidad(u: string): string {
  const x = u.toLowerCase().replace(/\.$/, "");
  if (/^(kg|kgs|kilos?)$/.test(x)) return "kg";
  if (/^(g|gr)$/.test(x)) return "g";
  if (/^(t|tn|toneladas?)$/.test(x)) return "t";
  if (/^(l|lt|lts|litros?)$/.test(x)) return "L";
  if (/^(ud|uds|unid|unidades?|u)$/.test(x)) return "ud";
  return x;
}

// ---------------------------------------------------------------------------
// Extracción
// ---------------------------------------------------------------------------

export function extraerDatos(texto: string, opciones: { hoy?: Date; confianzaOcr?: number } = {}): DatosExtraidos {
  const hoy = opciones.hoy ?? new Date();
  const lineas = normalizarTexto(texto);
  const avisos: string[] = [];
  const ocrFlojo = (opciones.confianzaOcr ?? 100) < 60;
  const bajar = (c: Confianza): Confianza => (ocrFlojo && c === "alta" ? "media" : c);
  const lower = lineas.map((l) => l.toLowerCase());

  // ----- Tipo de documento
  const todo = lower.join("\n");
  let tipo: TipoDocumento | null = null;
  if (/factura\s+simplificada|\bticket\b|\btique\b/.test(todo)) tipo = "Ticket";
  else if (/\bfactura\b/.test(todo)) tipo = "Factura";
  else if (/\balbar[aá]n\b/.test(todo)) tipo = "Albarán";
  else if (/\brecibo\b/.test(todo)) tipo = "Recibo";

  // ----- Proveedor: CIF
  const indiceCliente = lower.findIndex((l) => RE_CLIENTE.test(l));
  const nifs: { nif: string; linea: number; valido: boolean }[] = [];
  lineas.forEach((l, i) => buscarNifs(l).forEach((nif) => nifs.push({ nif, linea: i, valido: validarNif(nif) })));
  // Preferimos uno válido, etiquetado, y que no esté en el bloque del cliente
  const enCliente = (i: number) => indiceCliente > -1 && i >= indiceCliente && i <= indiceCliente + 4;
  const candidatosNif = nifs.filter((n) => !enCliente(n.linea));
  const nifProv = candidatosNif.find((n) => n.valido) ?? nifs.find((n) => n.valido) ?? candidatosNif[0] ?? nifs[0];
  let cif: Campo<string> = vacio();
  if (nifProv) {
    cif = campo(nifProv.nif, bajar(nifProv.valido ? (candidatosNif.filter((n) => n.valido).length > 1 ? "media" : "alta") : "baja"));
    if (!nifProv.valido) avisos.push(`El CIF/NIF leído (${nifProv.nif}) no supera la comprobación de control. Revísalo.`);
  }

  // ----- Proveedor: nombre
  let nombre: Campo<string> = vacio();
  const zonaCabecera = lineas.slice(0, Math.min(lineas.length, 12));
  const conSociedad = zonaCabecera.findIndex((l, i) => RE_SOCIEDAD.test(l) && !enCliente(i) && /[a-záéíóúñ]{3,}/i.test(l));
  const limpiaNombre = (l: string) =>
    l.replace(/\b(cif|nif|c\.i\.f\.|n\.i\.f\.)\s*[:.]?\s*\S+/gi, "").replace(/[^\p{L}\d\s.,&'\-]/gu, "").replace(/\s{2,}/g, " ").trim().slice(0, 90);
  if (conSociedad > -1) nombre = campo(limpiaNombre(zonaCabecera[conSociedad]), bajar("alta"));
  else {
    const i = zonaCabecera.findIndex(
      (l, idx) =>
        !enCliente(idx) &&
        /\p{L}{3,}/u.test(l) &&
        !/^(factura|albar[aá]n|ticket|tique|recibo|fecha|cif|nif|tel|tlf|fax|email|e-mail|www|http|n[º°]|p[aá]gina|original|copia|duplicado)/i.test(l) &&
        !RE_DIRECCION.test(l) &&
        importesEn(l).length === 0,
    );
    if (i > -1) nombre = campo(limpiaNombre(zonaCabecera[i]), "media");
  }

  // ----- Proveedor: dirección (cerca del nombre, fuera del bloque del cliente)
  let direccion: Campo<string> = vacio();
  const di = zonaCabecera.findIndex((l, i) => RE_DIRECCION.test(l) && !enCliente(i) && importesEn(l).length === 0);
  if (di > -1) {
    let dir = zonaCabecera[di];
    const sig = zonaCabecera[di + 1];
    if (sig && /\b\d{5}\b/.test(sig) && !/\b\d{5}\b/.test(dir)) dir += ", " + sig;
    direccion = campo(dir.replace(/\b(tel[eé]?f?o?n?o?|tlf|fax)\b.*$/i, "").trim().slice(0, 140), "media");
  }

  // ----- Número de documento
  let numero: Campo<string> = vacio();
  const RE_NUM = /\b(?:factura|fra\.?|albar[aá]n|ticket|tique|recibo|documento|doc\.?|n[úu]m(?:ero)?\.?|Nº)\s*(?:simplificada\s*)?(?:Nº\s*|n[úu]m(?:ero)?\.?\s*)?[:#]?\s*([A-Z]{0,4}[\-\/ ]?\d[\w\-\/.]{1,20})/i;
  for (const l of lineas) {
    const m = l.match(RE_NUM);
    if (m) {
      const val = m[1].replace(/\s/g, "").replace(/[.,]$/, "");
      // Evita confundir una fecha con el número
      if (/^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{2,4}$/.test(val)) continue;
      // ni un importe ("Total albarán 135,00")
      if (/^-?\d+(?:[.,]\d{3})*[.,]\d{2}$/.test(val) || RE_TOTAL.test(l)) continue;
      numero = campo(val, bajar(/factura|albar|ticket|Nº/i.test(m[0]) ? "alta" : "media"));
      break;
    }
  }

  // ----- Fecha (preferimos la etiquetada como fecha de factura / emisión)
  let fecha: Campo<string> = vacio();
  const etiquetada = lineas.findIndex((l) => /\bfecha\b(?!\s*(de\s+)?(vencimiento|venc|entrega|pedido|cobro|pago))/i.test(l) && fechasEn(l, hoy).length);
  if (etiquetada > -1) fecha = campo(fechasEn(lineas[etiquetada], hoy)[0], bajar("alta"));
  else {
    const primera = lineas.map((l) => fechasEn(l, hoy)).find((f) => f.length);
    if (primera) fecha = campo(primera[0], "media");
  }

  // ----- Importes del pie
  const pie = extraerPie(lineas);
  avisos.push(...pie.avisos);

  // ----- Líneas de producto
  const lineasProd = extraerLineas(lineas);

  // ----- Concepto
  let concepto: Campo<string> = vacio();
  const lc = lineas.find((l) => /^\s*concepto\s*[:\-]/i.test(l));
  if (lc) concepto = campo(lc.replace(/^\s*concepto\s*[:\-]\s*/i, "").slice(0, 120), "alta");
  else if (lineasProd.length === 1) concepto = campo(lineasProd[0].descripcion, "media");
  else if (lineasProd.length > 1) concepto = campo(`${lineasProd[0].descripcion} y ${lineasProd.length - 1} más`, "media");

  // ----- Comprobaciones cruzadas
  const { base, cuotaIva, ivaPct, descuentos, total } = pie;
  if (base.valor !== null && cuotaIva.valor !== null && total.valor !== null) {
    const esperado = r2(base.valor + cuotaIva.valor);
    if (casi(esperado, total.valor) || casi(r2(esperado - (descuentos.valor ?? 0)), total.valor)) {
      base.confianza = total.confianza = cuotaIva.confianza = bajar("alta");
    } else if (!pie.hayRetencionUOtros) {
      base.confianza = cuotaIva.confianza = total.confianza = "baja";
      avisos.push(`Los importes no cuadran: base ${fmt(base.valor)} + IVA ${fmt(cuotaIva.valor)} = ${fmt(esperado)}, pero el total leído es ${fmt(total.valor)}.`);
    }
  }
  if (base.valor !== null && ivaPct.valor !== null && cuotaIva.valor !== null && !pie.variosTipos) {
    if (!casi(r2((base.valor * ivaPct.valor) / 100), cuotaIva.valor, 0.03)) {
      ivaPct.confianza = cuotaIva.confianza = "baja";
      avisos.push(`La cuota de IVA (${fmt(cuotaIva.valor)}) no corresponde al ${ivaPct.valor}% de la base (${fmt(base.valor)}).`);
    } else if (ivaPct.confianza !== "baja") ivaPct.confianza = bajar("alta");
  }
  if (ivaPct.valor !== null && ![0, 2, 4, 5, 7, 10, 12, 21].includes(ivaPct.valor)) {
    ivaPct.confianza = "baja";
    avisos.push(`El tipo de IVA leído (${ivaPct.valor}%) no es habitual. Revísalo.`);
  }
  const sumaLineas = lineasProd.reduce((s, l) => s + (l.importe ?? 0), 0);
  if (lineasProd.length > 1 && lineasProd.every((l) => l.importe !== null)) {
    const ref = base.valor ?? total.valor;
    if (ref !== null && !casi(r2(sumaLineas), ref, 0.05) && !casi(r2(sumaLineas - (descuentos.valor ?? 0)), ref, 0.05) && !(total.valor !== null && casi(r2(sumaLineas), total.valor, 0.05))) {
      avisos.push(`La suma de las líneas (${fmt(r2(sumaLineas))}) no coincide con la ${base.valor !== null ? "base imponible" : "cantidad total"} (${fmt(ref)}). Puede faltar alguna línea.`);
    }
  }

  // ----- Avisos por campos no encontrados
  if (total.valor === null) avisos.push("No se ha encontrado el importe total.");
  if (fecha.valor === null) avisos.push("No se ha encontrado la fecha del documento.");
  if (nombre.valor === null) avisos.push("No se ha reconocido el proveedor.");
  if (cif.valor === null && tipo === "Factura") avisos.push("No se ha encontrado el CIF/NIF del proveedor.");
  if (numero.valor === null && tipo !== "Ticket") avisos.push("No se ha encontrado el número de documento.");
  if (ocrFlojo) avisos.push("La imagen se ha leído con poca seguridad. Revisa todos los campos.");

  return {
    proveedor: { nombre, cif, direccion },
    documento: { tipo: campo(tipo, tipo ? "media" : "baja"), numero, fecha, concepto },
    importes: { base, ivaPct, cuotaIva, descuentos, total },
    lineas: lineasProd,
    avisos,
  };
}

function fmt(n: number) {
  return n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
}

// ---------------------------------------------------------------------------
// Pie de factura: base, IVA, descuentos, total
// ---------------------------------------------------------------------------

function extraerPie(lineas: string[]) {
  const avisos: string[] = [];
  let base: Campo<number> = vacio();
  let total: Campo<number> = vacio();
  let descuentos: Campo<number> = vacio();
  const cuotas: number[] = [];
  const tipos: number[] = [];
  let hayRetencionUOtros = false;
  let baseDesdeIva = false;
  let baseExplicita = false;
  const lineasTabla = new Set<number>();

  // 1) Tabla de resumen: una cabecera con BASE / %IVA / CUOTA / TOTAL y debajo los valores.
  for (let i = 0; i < lineas.length - 1; i++) {
    const cab = lineas[i].toLowerCase();
    if (importesEn(cab).length) continue;
    const cols: { k: string; pos: number }[] = [];
    const add = (k: string, re: RegExp) => {
      const m = cab.match(re);
      if (m && m.index !== undefined) cols.push({ k, pos: m.index });
    };
    add("base", /base(\s*imp(onible)?)?|b\.\s*imp|importe\s*neto|neto/);
    add("pct", /%\s*i\.?v\.?a|i\.?v\.?a\s*%|tipo|%/);
    add("cuota", /cuota|importe\s*i\.?v\.?a|i\.?v\.?a(?!\s*%)/);
    add("total", /total/);
    if (cols.length < 3 || !cols.some((c) => c.k === "base")) continue;
    cols.sort((a, b) => a.pos - b.pos);
    // valores en una o varias filas siguientes (varios tipos de IVA)
    for (let j = i + 1; j < Math.min(lineas.length, i + 5); j++) {
      const nums = numerosEn(lineas[j]).map((n) => n.valor);
      if (nums.length < cols.length - 1) break;
      lineasTabla.add(i).add(j);
      const fila: Record<string, number> = {};
      // si falta una columna, asumimos que falta el % (a veces no se imprime)
      const colsFila = nums.length >= cols.length ? cols : cols.filter((c) => c.k !== "pct");
      colsFila.forEach((c, idx) => (fila[c.k] = nums[idx]));
      if (fila.base !== undefined) base = { valor: r2((base.valor ?? 0) + fila.base), confianza: "media" };
      if (fila.pct !== undefined) tipos.push(fila.pct);
      if (fila.cuota !== undefined) cuotas.push(fila.cuota);
      if (fila.total !== undefined && fila.total >= (fila.base ?? 0)) total = { valor: fila.total, confianza: "media" };
    }
    if (base.valor !== null) break;
  }

  // 2) Líneas etiquetadas
  for (let i = 0; i < lineas.length; i++) {
    if (lineasTabla.has(i)) continue;
    const l = lineas[i];
    const low = l.toLowerCase();
    let imps = importesEn(l);
    // importe en la línea siguiente si la etiqueta va sola
    if (!imps.length && lineas[i + 1] && /^[\s\-€.,\d]+$/.test(lineas[i + 1]) && (RE_TOTAL.test(low) || RE_BASE.test(low) || RE_IVA.test(low))) imps = importesEn(lineas[i + 1]);
    if (!imps.length) continue;

    if (/\b(retenci[oó]n|irpf|recargo\s+de\s+equivalencia|r\.?\s?e\.?|portes|transporte)\b/i.test(low)) hayRetencionUOtros = true;

    if (RE_TOTAL.test(low) && !RE_NO_TOTAL.test(low)) {
      const v = imps[imps.length - 1];
      // nos quedamos con la última etiqueta de total (suele ser la definitiva)
      total = { valor: v, confianza: "media" };
      continue;
    }
    if (RE_IVA.test(low) && !/\b(incluido|incl\.?|iva\s+inc)\b/i.test(low) && !RE_TOTAL.test(low.replace(/total\s*(iva|cuota)/, ""))) {
      const pct = low.match(/(\d{1,2}(?:[.,]\d{1,2})?)\s*%/) ?? low.match(/i\.?\s?v\.?\s?a\.?\s*\(?(\d{1,2})(?:[.,]0+)?\)?(?!\d)/);
      const p = pct ? parseNumero(pct[1]) : null;
      // si en la línea están base y cuota, la cuota es la menor de las que no son el %
      // importes de la línea sin contar los porcentajes ("21,00 %")
      const candidatos = importesEn(l.replace(/-?\d+(?:[.,]\d+)?\s*%/g, " "));
      const fuente = candidatos.length ? candidatos : imps.filter((x) => x !== p);
      if (fuente.length) {
        const cuota = fuente.length >= 2 && p !== null ? fuente.find((c, idx) => idx > 0 && casi(r2((fuente[0] * p) / 100), c, 0.03)) ?? fuente[fuente.length - 1] : fuente[fuente.length - 1];
        if (fuente.length >= 2 && p !== null && casi(r2((fuente[0] * p) / 100), cuota, 0.03) && (base.valor === null || baseDesdeIva)) {
          base = { valor: r2((base.valor ?? 0) + fuente[0]), confianza: "media" };
          baseDesdeIva = true;
        }
        cuotas.push(cuota);
      }
      if (p !== null && !tipos.includes(p)) tipos.push(p);
      continue;
    }
    if (RE_DTO.test(low) && !RE_TOTAL.test(low)) {
      const v = Math.abs(imps[imps.length - 1]);
      descuentos = { valor: r2((descuentos.valor ?? 0) + v), confianza: "media" };
      continue;
    }
    if (RE_BASE.test(low)) {
      // "Base imponible" manda sobre "subtotal" / "neto" / "total bruto"
      const explicita = /\b(base\s*imp(onible)?|b\.?\s*imp(onible)?)\b/i.test(low);
      if (base.valor === null || (explicita && !baseExplicita && !baseDesdeIva)) {
        base = { valor: imps[imps.length - 1], confianza: "media" };
        baseExplicita = explicita;
      }
    }
  }

  // Total sin etiqueta clara: el mayor importe del documento (marcado como poco fiable)
  if (total.valor === null) {
    const todos = lineas.flatMap(importesEn).filter((n) => n > 0);
    if (todos.length) {
      total = { valor: Math.max(...todos), confianza: "baja" };
      avisos.push("El total no aparece etiquetado; se propone el importe más alto del documento.");
    }
  }

  const variosTipos = tipos.length > 1;
  const cuotaIva: Campo<number> = cuotas.length ? { valor: r2(cuotas.reduce((a, b) => a + b, 0)), confianza: "media" } : vacio();
  const ivaPct: Campo<number> = tipos.length === 1 ? { valor: tipos[0], confianza: "media" } : vacio();
  if (variosTipos) avisos.push(`El documento tiene varios tipos de IVA (${tipos.join("%, ")}%). La cuota mostrada es la suma.`);

  // Ticket con "IVA incluido" sin desglose: no inventamos base ni cuota.
  return { base, total, descuentos, cuotaIva, ivaPct, avisos, variosTipos, hayRetencionUOtros };
}

// ---------------------------------------------------------------------------
// Líneas de producto
// ---------------------------------------------------------------------------

function extraerLineas(lineas: string[]): LineaProducto[] {
  // Zona de detalle: tras una cabecera de tabla (si existe) y antes del pie
  let inicio = lineas.findIndex((l) => (l.match(RE_CABECERA_TABLA) ?? []).length >= 2 && importesEn(l).length === 0);
  const finPie = lineas.findIndex(
    (l, i) => i > inicio && (RE_TOTAL.test(l) || /\b(base\s*imp\w*|subtotal|b\.\s*imp\w*|forma\s+de\s+pago|vencimiento)/i.test(l)),
  );
  inicio = inicio === -1 ? 0 : inicio + 1;
  const fin = finPie === -1 ? lineas.length : finPie;
  const out: LineaProducto[] = [];

  for (const l of lineas.slice(inicio, fin)) {
    const low = l.toLowerCase();
    if (RE_IVA.test(low) || (RE_DTO.test(low) && importesEn(l).length < 2) || /\b(base\s*imp|subtotal|total)/i.test(low)) continue;
    if (/\b(cif|nif|tel|tlf|fax|fecha|factura|albar[aá]n|cliente|p[aá]gina|c\.p\.|www|@)\b/i.test(low)) continue;
    const todos = numerosEn(l);
    const imps = importesEn(l);
    if (!imps.length || !todos.length) continue;
    // Bloque numérico final: números separados solo por espacios, €, %, x o una unidad
    let k = todos.length - 1;
    const SEP = new RegExp(String.raw`^[\s€%x*]*(?:` + UNIDADES.source + String.raw`)?[\s€%x*]*$`, "i");
    while (k > 0) {
      const entre = l.slice(todos[k - 1].index + todos[k - 1].texto.length, todos[k].index);
      if (!SEP.test(entre)) break;
      k--;
    }
    // Si el bloque empieza por "25 kg" pegado a la descripción y quedan ≥3 números, ese primero es parte del producto
    if (todos.length - k >= 4 && UNIDADES.test(l.slice(todos[k].index + todos[k].texto.length, todos[k + 1].index))) k++;
    const nums = todos.slice(k);
    const desc = l.slice(0, nums[0].index).replace(/[\s\-:.]+$/, "").trim();
    if (!/\p{L}{3,}/u.test(desc)) continue;
    const vals = nums.map((n) => n.valor);
    const tramo = l.slice(nums[0].index);
    const unidadM = tramo.match(UNIDADES);
    let cantidad: number | null = null;
    let precio: number | null = null;
    let importe: number | null = imps[imps.length - 1];
    let confianza: Confianza = "media";

    if (vals.length >= 3) {
      // cantidad · precio · [dto%] · importe
      const [a, b] = vals;
      const imp = vals[vals.length - 1];
      if (casi(r2(a * b), imp, 0.05)) { cantidad = a; precio = b; confianza = "alta"; }
      else if (vals.length >= 4 && casi(r2(a * b * (1 - vals[2] / 100)), imp, 0.05)) { cantidad = a; precio = b; confianza = "alta"; }
      else if (casi(r2(b * vals[vals.length - 2]), imp, 0.05)) { cantidad = b; precio = vals[vals.length - 2]; confianza = "alta"; }
      else { cantidad = a; precio = b; confianza = "baja"; }
      importe = imp;
    } else if (vals.length === 2) {
      const [a, b] = vals;
      // "2  96,00" (cantidad + importe) o "48,00  96,00" (precio + importe)
      // No calculamos el precio: solo se rellena lo que aparece impreso.
      if (Number.isInteger(a) && a > 0 && a < 10000 && !/[.,]\d{2}$/.test(nums[0].texto)) cantidad = a;
      else precio = a;
      importe = b;
      confianza = "media";
    }
    out.push({
      descripcion: desc.slice(0, 120),
      cantidad,
      unidad: unidadM ? normalizaUnidad(unidadM[1]) : null,
      precioUnitario: precio,
      importe,
      confianza,
    });
  }
  return out;
}
