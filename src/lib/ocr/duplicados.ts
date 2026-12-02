import type { Row } from "../db";

const norm = (v: unknown) => String(v ?? "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]/g, "");

export type DatosComparables = {
  hash?: string | null;
  proveedor?: unknown;
  cif?: unknown;
  numero?: unknown;
  fecha?: unknown;
  importe?: unknown;
};

/**
 * Busca registros que probablemente sean el mismo documento.
 * Devuelve un mensaje para el usuario o null.
 */
export function buscarDuplicado(rows: Row[], d: DatosComparables, campos: { proveedor: string; numero?: string; cif?: string; importe?: string }, excluirId?: string): string | null {
  const otros = rows.filter((r) => r.id !== excluirId);
  const cuando = (r: Row) => (r.fecha ? ` del ${String(r.fecha).split("-").reverse().join("/")}` : "");
  if (d.hash) {
    const r = otros.find((x) => x.documento_hash === d.hash);
    if (r) return `Este mismo archivo ya está registrado${cuando(r)}.`;
  }
  const num = norm(d.numero);
  if (num && campos.numero) {
    const quien = norm(d.cif) || norm(d.proveedor);
    const r = otros.find((x) => norm(x[campos.numero!]) === num && quien && (norm(campos.cif ? x[campos.cif] : "") === quien || norm(x[campos.proveedor]) === quien));
    if (r) return `Ya hay un documento nº ${String(d.numero)} de este proveedor${cuando(r)}.`;
  }
  if (d.fecha && d.importe !== undefined && d.importe !== null && d.importe !== "" && campos.importe && norm(d.proveedor)) {
    const r = otros.find((x) => x.fecha === d.fecha && Number(x[campos.importe!]) === Number(d.importe) && norm(x[campos.proveedor]) === norm(d.proveedor));
    if (r) return "Ya hay un registro del mismo proveedor, con la misma fecha e importe.";
  }
  return null;
}
