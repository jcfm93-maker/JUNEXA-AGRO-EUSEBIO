"use server";

import { revalidatePath } from "next/cache";
import { fallo, mensajeError, numero, ok, opcional, puedeEditar, texto, type EstadoForm } from "@/lib/acciones";
import { hoyISO } from "@/lib/formato";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

const entero = (f: FormData, k: string) => {
  const t = texto(f, k).replace(/[.\s]/g, "");
  if (!t) return null;
  return /^\d+$/.test(t) ? Number(t) : NaN;
};

export async function guardarVehiculo(id: string | null, _: EstadoForm, f: FormData): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("Solo el administrador o el encargado pueden modificar vehículos.");

  const contador = entero(f, "contador");
  const anio = entero(f, "anio");
  const unidad = texto(f, "unidad");
  const datos = {
    nombre: texto(f, "nombre"),
    tipo: texto(f, "tipo") || "Otro",
    matricula: opcional(f, "matricula")?.toUpperCase() ?? null,
    marca_modelo: opcional(f, "marca"),
    anio,
    contador: contador ?? 0,
    unidad: unidad === "h" || unidad === "km" ? unidad : null,
    proxima_itv: texto(f, "itv") || null,
    vencimiento_seguro: texto(f, "seguro") || null,
  };
  if (datos.nombre.length < 2) return fallo("Escribe el nombre del vehículo.");
  if (Number.isNaN(contador)) return fallo("El contador debe ser un número entero.");
  if (Number.isNaN(anio) || (anio !== null && (anio < 1900 || anio > 2100))) return fallo("El año no es válido.");

  const supabase = await createClient();
  const q = id
    ? supabase.from("vehiculos").update(datos).eq("id", id).eq("organizacion_id", organizacion.id)
    : supabase.from("vehiculos").insert({ ...datos, organizacion_id: organizacion.id });
  const { data, error } = await q.select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró el vehículo o no tienes permiso.");
  revalidatePath("/", "layout");
  return ok(id ? "Cambios guardados" : "Vehículo creado");
}

export async function archivarVehiculo(id: string, archivar: boolean): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("No tienes permiso para hacer esto.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("vehiculos")
    .update({ archivado_en: archivar ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("organizacion_id", organizacion.id)
    .select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró el vehículo.");
  revalidatePath("/", "layout");
  return ok(archivar ? "Vehículo archivado" : "Vehículo restaurado");
}

export async function guardarMantenimiento(id: string | null, _: EstadoForm, f: FormData): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (id && !puedeEditar(rol)) return fallo("Solo el administrador o el encargado pueden corregir mantenimientos.");

  const importe = numero(f, "importe");
  const contador = entero(f, "contador");
  const datos = {
    vehiculo_id: texto(f, "vehiculo"),
    fecha: texto(f, "fecha"),
    tipo: texto(f, "tipo") || "Otro",
    descripcion: opcional(f, "descripcion"),
    contador,
    importe: importe ?? 0,
  };
  if (!datos.vehiculo_id) return fallo("Elige el vehículo.");
  if (!datos.fecha) return fallo("Indica la fecha.");
  if (datos.fecha > hoyISO()) return fallo("La fecha no puede ser futura.");
  if (Number.isNaN(importe) || (importe !== null && importe < 0)) return fallo("El importe debe ser un número positivo.");
  if (Number.isNaN(contador)) return fallo("El contador debe ser un número entero.");

  const supabase = await createClient();
  const q = id
    ? supabase.from("mantenimientos").update(datos).eq("id", id).eq("organizacion_id", organizacion.id)
    : supabase.from("mantenimientos").insert({ ...datos, organizacion_id: organizacion.id });
  const { data, error } = await q.select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró el mantenimiento o no tienes permiso.");
  revalidatePath("/", "layout");
  return ok(id ? "Cambios guardados" : "Mantenimiento registrado");
}

export async function archivarMantenimiento(id: string): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("No tienes permiso para hacer esto.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mantenimientos")
    .update({ archivado_en: new Date().toISOString() })
    .eq("id", id)
    .eq("organizacion_id", organizacion.id)
    .select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró el mantenimiento.");
  revalidatePath("/", "layout");
  return ok("Mantenimiento anulado (queda en el histórico)");
}
