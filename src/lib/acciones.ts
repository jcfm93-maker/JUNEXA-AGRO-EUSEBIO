// Utilidades comunes para las acciones de servidor de los módulos.
import type { PostgrestError } from "@supabase/supabase-js";

export type EstadoForm = { error?: string; ok?: string; sello?: number };

export const ok = (mensaje: string): EstadoForm => ({ ok: mensaje, sello: Date.now() });
export const fallo = (mensaje: string): EstadoForm => ({ error: mensaje, sello: Date.now() });

// Traduce los errores de la base de datos a mensajes comprensibles.
export function mensajeError(e: PostgrestError | null, duplicado = "Ya existe un registro con ese nombre."): string {
  if (!e) return "No se pudo guardar.";
  if (e.code === "23505") return duplicado;
  if (e.code === "P0001") return e.message;
  if (e.code === "42501" || /row-level security/i.test(e.message)) return "No tienes permiso para hacer esto.";
  if (e.code === "23514") return "Algún dato no es válido. Revisa fechas, superficies e importes.";
  if (e.code === "23503") return "El registro relacionado no existe o no pertenece a tu empresa.";
  return `No se pudo guardar: ${e.message}`;
}

export const texto = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const opcional = (f: FormData, k: string) => texto(f, k) || null;

// Números escritos a la española: "4,2" o "1.234,5".
export function numero(f: FormData, k: string): number | null {
  const t = texto(f, k);
  if (!t) return null;
  const limpio = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t;
  const n = Number(limpio);
  return Number.isFinite(n) ? n : NaN;
}

export const puedeEditar = (rol: string) => rol === "administrador" || rol === "encargado";
