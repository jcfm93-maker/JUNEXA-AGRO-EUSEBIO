"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EstadoEmpresa = { error?: string };

export async function crearEmpresa(_: EstadoEmpresa, formData: FormData): Promise<EstadoEmpresa> {
  const nombre = String(formData.get("nombre") ?? "").trim();
  const nif = String(formData.get("nif") ?? "").trim();
  if (nombre.length < 2) return { error: "Escribe el nombre de la explotación." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("crear_organizacion", { p_nombre: nombre, p_nif: nif || null });
  if (error) return { error: `No se pudo crear la empresa: ${error.message}` };

  redirect("/");
}
