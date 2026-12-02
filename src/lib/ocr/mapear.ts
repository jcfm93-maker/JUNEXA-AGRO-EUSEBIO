import type { Campo, Confianza, ResultadoOcr } from "./types";

/** Dato del resultado OCR que puede ir a un campo de formulario. */
export type ClaveOcr =
  | "proveedor.nombre"
  | "proveedor.cif"
  | "proveedor.direccion"
  | "documento.tipo"
  | "documento.numero"
  | "documento.fecha"
  | "documento.concepto"
  | "importes.base"
  | "importes.ivaPct"
  | "importes.cuotaIva"
  | "importes.descuentos"
  | "importes.total"
  | "lineas.primera"
  | "lineas.kg"
  | "lineas.precioKg"
  | "texto";

export type ValorMapeado = { valor: string | number | null; confianza: Confianza | "no-encontrado" };

function deCampo(c: Campo<string | number>): ValorMapeado {
  return c.valor === null ? { valor: null, confianza: "no-encontrado" } : { valor: c.valor, confianza: c.confianza };
}

/** Devuelve el valor de una clave OCR. Nunca rellena con datos que no estén en el documento. */
export function valorOcr(r: ResultadoOcr, clave: ClaveOcr): ValorMapeado {
  switch (clave) {
    case "proveedor.nombre": return deCampo(r.proveedor.nombre);
    case "proveedor.cif": return deCampo(r.proveedor.cif);
    case "proveedor.direccion": return deCampo(r.proveedor.direccion);
    case "documento.tipo": return deCampo(r.documento.tipo);
    case "documento.numero": return deCampo(r.documento.numero);
    case "documento.fecha": return deCampo(r.documento.fecha);
    case "documento.concepto": return deCampo(r.documento.concepto);
    case "importes.base": return deCampo(r.importes.base);
    case "importes.ivaPct": return deCampo(r.importes.ivaPct);
    case "importes.cuotaIva": return deCampo(r.importes.cuotaIva);
    case "importes.descuentos": return deCampo(r.importes.descuentos);
    case "importes.total": return deCampo(r.importes.total);
    case "lineas.primera": {
      const l = r.lineas[0];
      return l ? { valor: l.descripcion, confianza: r.lineas.length === 1 ? l.confianza : "media" } : { valor: null, confianza: "no-encontrado" };
    }
    case "lineas.kg": {
      const enKg = r.lineas.filter((l) => l.unidad === "kg" && l.cantidad !== null);
      if (!enKg.length) return { valor: null, confianza: "no-encontrado" };
      const total = Math.round(enKg.reduce((s, l) => s + (l.cantidad ?? 0), 0) * 100) / 100;
      return { valor: total, confianza: enKg.every((l) => l.confianza === "alta") ? "alta" : "media" };
    }
    case "lineas.precioKg": {
      const enKg = r.lineas.filter((l) => l.unidad === "kg" && l.precioUnitario !== null);
      return enKg.length === 1 ? { valor: enKg[0].precioUnitario, confianza: enKg[0].confianza } : { valor: null, confianza: "no-encontrado" };
    }
    case "texto": return r.texto ? { valor: r.texto.slice(0, 4000), confianza: "media" } : { valor: null, confianza: "no-encontrado" };
  }
}

/** Campos ocultos que enlazan el registro con el documento original. */
export function camposDocumento(r: ResultadoOcr) {
  return {
    documento_hash: r.hash,
    documento_nombre: r.nombreArchivo,
    documento_paginas: r.paginas,
    ocr_confianza: r.confianzaOcr,
    lineas: r.lineas.length ? r.lineas : null,
  };
}
