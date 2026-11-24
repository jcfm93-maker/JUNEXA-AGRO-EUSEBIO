"use server";

import { revalidatePath } from "next/cache";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

export type EstadoConfig = { error?: string; mensaje?: string };

export async function guardarEmpresa(_: EstadoConfig, formData: FormData): Promise<EstadoConfig> {
  const { organizacion, rol } = await obtenerContexto();
  if (rol !== "administrador") return { error: "Solo el administrador puede cambiar estos datos." };

  const nombre = String(formData.get("nombre") ?? "").trim();
  const nif = String(formData.get("nif") ?? "").trim();
  if (nombre.length < 2) return { error: "El nombre es obligatorio." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizaciones")
    .update({ nombre, nif: nif || null })
    .eq("id", organizacion.id)
    .select("id");
  if (error) return { error: `No se pudo guardar: ${error.message}` };
  if (!data?.length) return { error: "No tienes permiso para modificar esta empresa." };

  revalidatePath("/", "layout");
  return { mensaje: "Datos guardados." };
}
