import { vencimiento, type Vencimiento } from "@/lib/formato";

export const TIPOS_VEHICULO = ["Tractor", "Pick-up", "Furgoneta", "Atomizador", "Remolque", "Cosechadora", "Quad", "Otro"];
export const TIPOS_MANTENIMIENTO = ["Revisión", "Cambio de aceite", "Neumáticos", "Reparación", "ITV", "Otro"];

export type Vehiculo = {
  id: string;
  nombre: string;
  tipo: string;
  matricula: string | null;
  marca_modelo: string | null;
  anio: number | null;
  contador: number;
  unidad: string | null;
  proxima_itv: string | null;
  vencimiento_seguro: string | null;
  archivado_en: string | null;
};

export type Mantenimiento = {
  id: string;
  vehiculo_id: string;
  fecha: string;
  tipo: string;
  descripcion: string | null;
  contador: number | null;
  importe: number;
};

export const CAMPOS_VEHICULO = "id, nombre, tipo, matricula, marca_modelo, anio, contador, unidad, proxima_itv, vencimiento_seguro, archivado_en";

export const contador = (n: number | null | undefined, u: string | null | undefined) =>
  u && n !== null && n !== undefined ? `${Number(n).toLocaleString("es-ES")} ${u}` : "—";

// ITV y seguros que vencen en 30 días o ya han vencido.
export function avisosVehiculos(vs: Vehiculo[]) {
  const r: { v: Vehiculo; que: string; x: Vencimiento }[] = [];
  for (const v of vs) {
    if (v.archivado_en) continue;
    for (const [k, que] of [["proxima_itv", "ITV"], ["vencimiento_seguro", "Seguro"]] as const) {
      const x = vencimiento(v[k]);
      if (v[k] && x.dias <= 30) r.push({ v, que, x });
    }
  }
  return r.sort((a, b) => a.x.dias - b.x.dias);
}
