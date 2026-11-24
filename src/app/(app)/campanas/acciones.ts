"use server";

import { revalidatePath } from "next/cache";
import { fallo, mensajeError, numero, ok, puedeEditar, texto, type EstadoForm } from "@/lib/acciones";
import { obtenerContexto } from "@/lib/sesion";
import { createClient } from "@/lib/supabase/server";

export async function crearCampana(_: EstadoForm, f: FormData): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("Solo el administrador o el encargado pueden crear campañas.");
  const nombre = texto(f, "nombre");
  const inicio = texto(f, "inicio");
  const fin = texto(f, "fin");
  if (!nombre) return fallo("Escribe el nombre de la campaña.");
  if (!inicio || !fin) return fallo("Indica las fechas de inicio y fin.");
  if (fin <= inicio) return fallo("La fecha de fin debe ser posterior al inicio.");

  const supabase = await createClient();
  const { error } = await supabase.rpc("crear_campana", {
    p_org: organizacion.id,
    p_nombre: nombre,
    p_inicio: inicio,
    p_fin: fin,
    p_copiar: f.get("copiar") === "on",
  });
  if (error) return fallo(mensajeError(error, "Ya existe una campaña con ese nombre."));
  revalidatePath("/", "layout");
  return ok("Campaña creada");
}

export async function cerrarCampana(id: string): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("No tienes permiso para hacer esto.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("campanas")
    .update({ estado: "cerrada" })
    .eq("id", id)
    .eq("organizacion_id", organizacion.id)
    .select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró la campaña.");
  revalidatePath("/", "layout");
  return ok("Campaña cerrada");
}

export async function guardarCultivo(id: string | null, _: EstadoForm, f: FormData): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("Solo el administrador o el encargado pueden modificar cultivos.");
  const supabase = await createClient();

  const parcelaId = texto(f, "parcela");
  if (!parcelaId) return fallo("Elige la parcela.");
  const { data: parcela } = await supabase.from("parcelas").select("superficie_ha").eq("id", parcelaId).eq("organizacion_id", organizacion.id).maybeSingle();
  if (!parcela) return fallo("La parcela no existe.");

  let sup = numero(f, "superficie");
  if (sup === null) sup = Number(parcela.superficie_ha);
  if (Number.isNaN(sup) || sup <= 0) return fallo("La superficie debe ser mayor que 0.");

  const datos = {
    campana_id: texto(f, "campana"),
    parcela_id: parcelaId,
    cultivo: texto(f, "cultivo"),
    variedad: texto(f, "variedad"),
    superficie_ha: sup,
    fecha_siembra: texto(f, "siembra") || null,
    fecha_cosecha: texto(f, "cosecha") || null,
  };
  if (!datos.campana_id) return fallo("Elige la campaña.");
  if (!datos.cultivo) return fallo("Indica el cultivo.");
  if (!datos.variedad) return fallo("Indica la variedad.");
  if (datos.fecha_siembra && datos.fecha_cosecha && datos.fecha_cosecha < datos.fecha_siembra)
    return fallo("La cosecha no puede ser anterior a la siembra.");

  const q = id
    ? supabase.from("cultivos").update(datos).eq("id", id).eq("organizacion_id", organizacion.id)
    : supabase.from("cultivos").insert({ ...datos, organizacion_id: organizacion.id });
  const { data, error } = await q.select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró el cultivo o no tienes permiso.");
  revalidatePath("/", "layout");
  return ok(id ? "Cambios guardados" : "Cultivo añadido");
}

export async function quitarCultivo(id: string): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("No tienes permiso para hacer esto.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("cultivos")
    .update({ archivado_en: new Date().toISOString() })
    .eq("id", id)
    .eq("organizacion_id", organizacion.id)
    .select("id");
  if (error) return fallo(mensajeError(error));
  if (!data?.length) return fallo("No se encontró el cultivo.");
  revalidatePath("/", "layout");
  return ok("Cultivo quitado de la campaña (queda en el histórico)");
}

export async function copiarCultivos(desde: string, hacia: string): Promise<EstadoForm> {
  const { organizacion, rol } = await obtenerContexto();
  if (!puedeEditar(rol)) return fallo("No tienes permiso para hacer esto.");
  const supabase = await createClient();
  const { data: origen, error: e1 } = await supabase
    .from("cultivos")
    .select("parcela_id, cultivo, variedad, superficie_ha, fecha_siembra, parcelas!inner(archivado_en)")
    .eq("organizacion_id", organizacion.id)
    .eq("campana_id", desde)
    .is("archivado_en", null)
    .is("parcelas.archivado_en", null);
  if (e1) return fallo(mensajeError(e1));
  if (!origen?.length) return fallo("La campaña anterior no tiene cultivos que copiar.");
  const filas = origen.map((c) => ({
    parcela_id: c.parcela_id,
    cultivo: c.cultivo,
    variedad: c.variedad,
    superficie_ha: c.superficie_ha,
    fecha_siembra: c.fecha_siembra,
    organizacion_id: organizacion.id,
    campana_id: hacia,
  }));
  const { error } = await supabase.from("cultivos").insert(filas);
  if (error) return fallo(mensajeError(error));
  revalidatePath("/", "layout");
  return ok(`${filas.length} cultivos copiados`);
}
