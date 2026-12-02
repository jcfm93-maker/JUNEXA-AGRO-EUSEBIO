const LETRAS_DNI = "TRWAGMYFPDXBNJZSQVHLCKE";

/** Valida DNI, NIE y CIF españoles (incluye dígito/letra de control). */
export function validarNif(raw: string): boolean {
  const v = raw.toUpperCase().replace(/[\s.\-]/g, "");
  if (/^\d{8}[A-Z]$/.test(v)) return LETRAS_DNI[Number(v.slice(0, 8)) % 23] === v[8];
  if (/^[XYZ]\d{7}[A-Z]$/.test(v)) {
    const n = Number("XYZ".indexOf(v[0]) + v.slice(1, 8));
    return LETRAS_DNI[n % 23] === v[8];
  }
  if (/^[ABCDEFGHJKLMNPQRSUVW]\d{7}[0-9A-J]$/.test(v)) {
    const digs = v.slice(1, 8).split("").map(Number);
    let suma = 0;
    digs.forEach((d, i) => {
      if (i % 2 === 1) suma += d;
      else {
        const x = d * 2;
        suma += Math.floor(x / 10) + (x % 10);
      }
    });
    const control = (10 - (suma % 10)) % 10;
    const c = v[8];
    return c === String(control) || c === "JABCDEFGHI"[control];
  }
  return false;
}

/** Busca posibles NIF/CIF en una línea (tolera un espacio, punto o guion tras la letra o antes del control). */
export function buscarNifs(linea: string): string[] {
  const t = linea.toUpperCase();
  const out: string[] = [];
  for (const m of t.matchAll(/\b([ABCDEFGHJKLMNPQRSUVWXYZ])[\s.\-]?(\d{7})[\s.\-]?([0-9A-Z])\b/g)) out.push(m[1] + m[2] + m[3]);
  for (const m of t.matchAll(/\b(\d{8})[\s.\-]?([A-Z])\b/g)) out.push(m[1] + m[2]);
  return out;
}

const LETRA_POR_DIGITO: Record<string, string[]> = { "8": ["B"], "4": ["A"], "0": ["D", "O"], "6": ["G"], "5": ["S"], "2": ["Z"], "7": ["Z", "T"], "1": ["J", "I"] };

/**
 * Busca NIF/CIF y, si no supera la validación, prueba las confusiones típicas del OCR
 * (B↔8, Z↔7/2, A↔4…). Solo acepta la corrección si el resultado es un NIF válido.
 */
export function buscarNifsCorrigiendo(linea: string): string[] {
  const out = buscarNifs(linea);
  for (const m of linea.toUpperCase().matchAll(/\b(\d)[\s.\-]?(\d{7})[\s.\-]?([0-9A-Z])\b/g)) {
    for (const l of LETRA_POR_DIGITO[m[1]] ?? []) {
      const c = l + m[2] + m[3];
      if (validarNif(c)) out.push(c);
    }
  }
  for (const m of linea.toUpperCase().matchAll(/\b(\d{8})(\d)\b/g)) {
    for (const l of LETRA_POR_DIGITO[m[2]] ?? []) {
      const c = m[1] + l;
      if (validarNif(c)) out.push(c);
    }
  }
  return [...new Set(out)];
}
