"use client";
import { DEMO_MODE } from "./config";
import { getSupabase } from "./supabase";

/** Token de sesión para llamar a las rutas del servidor (null en modo demo). */
export async function tokenSesion(): Promise<string | null> {
  if (DEMO_MODE) return null;
  const { data } = await getSupabase()!.auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * Guarda el documento original en el almacenamiento privado de Supabase (bucket "documentos"),
 * dentro de la carpeta del usuario. Solo se llama al confirmar el registro.
 * En modo demo no hay almacenamiento en servidor: se conserva solo la huella (hash) y el nombre.
 */
export async function guardarDocumentoOriginal(file: File, hash: string): Promise<string | null> {
  if (DEMO_MODE) return null;
  const sb = getSupabase()!;
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5);
  const ruta = `${data.user.id}/${hash}.${ext}`;
  const { error } = await sb.storage.from("documentos").upload(ruta, file, { upsert: true, contentType: file.type || undefined });
  if (error) throw new Error("No se pudo guardar el documento original: " + error.message);
  return ruta;
}

/** Enlace temporal (5 min) para ver el documento original. */
export async function enlaceDocumento(ruta: string): Promise<string | null> {
  if (DEMO_MODE || !ruta) return null;
  const { data } = await getSupabase()!.storage.from("documentos").createSignedUrl(ruta, 300);
  return data?.signedUrl ?? null;
}
