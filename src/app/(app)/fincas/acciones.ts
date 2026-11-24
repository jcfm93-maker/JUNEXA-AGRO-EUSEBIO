"use server";

import { revalidatePath } from "next/cache";
import { fallo, mensajeError, ok, opcional, puedeEditar, texto, type EstadoForm } from "@/lib/acciones";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

const REGIMENES = ["Propia", "Arrendada", "Aparcería"];

export async function guardarFinca(id: string | null, _: EstadoForm, f: FormData): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("Solo el administrador o el encargado pueden modificar fincas.");

  const datos = {
    nombre: texto(f, "nombre"),
    municipio: opcional(f, "municipio"),
    provincia: opcional(f, "provincia"),
    regimen: texto(f, "regimen"),
    notas: opcional(f, "notas"),
  };
  if (datos.nombre.length < 2) return fallo("Escribe el nombre de la finca.");
  if (!REGIMENES.includes(datos.regimen)) return fallo("Elige el régimen de la finca.");

  const supabase = await createClient();
  const q = id
    ? supabase.from("fincas").update(datos).eq("id", id).eq("organizacion_id", organizacion.id)
    : supabase.from("fincas").insert({ ...datos, organizacion_id: organizacion.id });
  const { data, error } = await q.select("id");
  if (error) return fallo(mensajeError(error, "Ya existe una finca con ese nombre."));
  if (!data?.length) return fallo("No se encontró la finca o no tienes permiso.");

  revalidatePath("/", "layout");
  return ok(id ? "Cambios guardados" : "Finca creada");
}

export async function archivarFinca(id: string, archivar: boolean): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("No tienes permiso para hacer esto.");
  const supabase = await createClient();

  if (archivar) {
    const { count } = await supabase
      .from("parcelas")
      .select("id", { count: "exact", head: true })
      .eq("finca_id", id)
      .is("archivado_en", null);
    if (count) return fallo(`La finca tiene ${count} parcelas activas. Archívalas primero.`);
  }

  const { data, error } = await supabase
    .from("fincas")
    .update({ archivado_en: archivar ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("organizacion_id", organizacion.id)
    .select("id");
  if (error) return fallo(mensajeError(error, "Ya hay una finca activa con ese nombre."));
  if (!data?.length) return fallo("No se encontró la finca.");
  revalidatePath("/", "layout");
  return ok(archivar ? "Finca archivada" : "Finca restaurada");
}
