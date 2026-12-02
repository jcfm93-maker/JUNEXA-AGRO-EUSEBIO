import { NextResponse } from "next/server";
import { procesarDocumento } from "@/server/ocr/servicio";
import { ErrorOcr, TAMANO_MAXIMO } from "@/server/ocr/validar";
import { DEMO_MODE, SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Un PDF de varias páginas puede tardar; el plan gratuito de Vercel permite hasta 60 s.
export const maxDuration = 60;

// Límite sencillo por IP para evitar abusos (100 documentos/mes caben de sobra)
const ventana = new Map<string, number[]>();
const LIMITE = 20;
const VENTANA_MS = 10 * 60 * 1000;
function limitar(ip: string): boolean {
  const ahora = Date.now();
  const lista = (ventana.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  lista.push(ahora);
  ventana.set(ip, lista);
  return lista.length > LIMITE;
}

async function usuarioAutorizado(req: Request): Promise<boolean> {
  if (DEMO_MODE) return true; // en modo demo no hay usuarios en servidor
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  const r = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` }, cache: "no-store" });
  return r.ok;
}

function error(mensaje: string, status: number) {
  return NextResponse.json({ error: mensaje }, { status });
}

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (limitar(ip)) return error("Demasiados documentos seguidos. Espera unos minutos.", 429);
  if (!(await usuarioAutorizado(req))) return error("Tienes que iniciar sesión.", 401);

  const largo = Number(req.headers.get("content-length") || 0);
  if (largo > TAMANO_MAXIMO + 1024 * 1024) return error(`El archivo supera el máximo de ${TAMANO_MAXIMO / 1024 / 1024} MB.`, 413);

  let archivo: File | null = null;
  try {
    const form = await req.formData();
    const f = form.get("archivo");
    archivo = f instanceof File ? f : null;
  } catch {
    return error("Petición no válida.", 400);
  }
  if (!archivo) return error("No se ha recibido ningún archivo.", 400);

  try {
    const buf = Buffer.from(await archivo.arrayBuffer());
    const resultado = await procesarDocumento(buf, archivo.name || "documento");
    return NextResponse.json(resultado, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof ErrorOcr) return error(e.message, e.status);
    console.error("[ocr] error inesperado", e);
    return error("No se ha podido leer el documento. Inténtalo de nuevo.", 500);
  }
}
