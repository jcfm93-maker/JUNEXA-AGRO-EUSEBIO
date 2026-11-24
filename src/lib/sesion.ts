import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Rol = "administrador" | "encargado" | "trabajador";

export type Contexto = {
  usuario: { id: string; email: string | null };
  organizacion: { id: string; nombre: string; nif: string | null };
  rol: Rol;
};

// Devuelve el usuario y su empresa activa. Redirige si falta alguno.
export const obtenerContexto = cache(async (): Promise<Contexto> => {
  // Siempre en tiempo de petición: la sesión y las fechas ("hoy") dependen del momento.
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: miembro, error } = await supabase
    .from("miembros")
    .select("rol, organizaciones!inner(id, nombre, nif, archivado_en)")
    .eq("usuario_id", user.id)
    .is("organizaciones.archivado_en", null)
    .order("creado_en", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error(`No se pudo cargar tu empresa: ${error.message}`);
  if (!miembro) redirect("/empresa/nueva");

  const org = miembro.organizaciones as unknown as Contexto["organizacion"];
  return {
    usuario: { id: user.id, email: user.email ?? null },
    organizacion: { id: org.id, nombre: org.nombre, nif: org.nif },
    rol: miembro.rol as Rol,
  };
});
