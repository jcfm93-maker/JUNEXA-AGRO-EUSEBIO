import { supabaseAdmin } from "@/lib/supabase/admin";

const texto = (d: FormData, k: string, max = 200) => String(d.get(k) ?? "").trim().slice(0, max);

// Formulario de soporte para clientes de la web.
export async function POST(request: Request) {
  const d = await request.formData();
  if (texto(d, "web")) return Response.json({ ok: true }); // campo trampa para bots
  const email = texto(d, "email", 200).toLowerCase();
  const tema = texto(d, "tema", 80) || "Otra cosa";
  const mensaje = texto(d, "mensaje", 5000);
  if (!email.includes("@") || mensaje.length < 3)
    return Response.json({ ok: false, error: "Pon tu correo y cuéntanos qué pasa" }, { status: 400 });

  const db = supabaseAdmin();
  const { data: sub } = await db
    .from("suscripciones")
    .select("id")
    .ilike("email", email)
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();

  const { error } = await db
    .from("avisos_soporte")
    .insert({ email, tema, mensaje, suscripcion_id: sub?.id ?? null });
  if (error) return Response.json({ ok: false, error: "No se pudo enviar. Prueba otra vez." }, { status: 500 });
  return Response.json({ ok: true });
}
