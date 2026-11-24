"use server";

import { revalidatePath } from "next/cache";
import { fallo, mensajeError, numero, ok, opcional, puedeEditar, texto, type EstadoForm } from "@/lib/acciones";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

const RIEGOS = ["Secano", "Goteo", "Aspersión", "Inundación"];

export async function guardarParcela(id: string | null, _: EstadoForm, f: FormData): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("Solo el administrador o el encargado pueden modificar parcelas.");

  const sup = numero(f, "superficie");
  const datos = {
    finca_id: texto(f, "finca"),
    nombre: texto(f, "nombre"),
    poligono: opcional(f, "poligono"),
    parcela: opcional(f, "parcela"),
    recinto: opcional(f, "recinto"),
    superficie_ha: sup,
    riego: texto(f, "riego"),
  };
  if (!datos.finca_id) return fallo("Elige la finca.");
  if (!datos.nombre) return fallo("Escribe el nombre de la parcela.");
  if (sup === null || Number.isNaN(sup) || sup <= 0) return fallo("La superficie debe ser un número mayor que 0, en hectáreas.");
  if (!RIEGOS.includes(datos.riego)) return fallo("Elige el sistema de riego.");

  const supabase = await createClient();
  const q = id
    ? supabase.from("parcelas").update(datos).eq("id", id).eq("organizacion_id", organizacion.id)
    : supabase.from("parcelas").insert({ ...datos, organizacion_id: organizacion.id });
  const { data, error } = await q.select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró la parcela o no tienes permiso.");

  revalidatePath("/", "layout");
  return ok(id ? "Cambios guardados" : "Parcela creada");
}

export async function archivarParcela(id: string, archivar: boolean): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("No tienes permiso para hacer esto.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("parcelas")
    .update({ archivado_en: archivar ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("organizacion_id", organizacion.id)
    .select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró la parcela.");
  revalidatePath("/", "layout");
  return ok(archivar ? "Parcela archivada" : "Parcela restaurada");
}
