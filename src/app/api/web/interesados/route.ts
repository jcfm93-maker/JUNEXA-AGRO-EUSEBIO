import { supabaseAdmin } from "@/lib/supabase/admin";

const texto = (d: FormData, k: string, max = 200) => String(d.get(k) ?? "").trim().slice(0, max);

// Formulario "Te llamamos" de la web.
export async function POST(request: Request) {
  const d = await request.formData();
  if (texto(d, "web")) return Response.json({ ok: true }); // campo trampa para bots
  const fila = {
    nombre: texto(d, "nombre", 120),
    telefono: texto(d, "telefono", 30),
    zona: texto(d, "zona") || null,
    hectareas: texto(d, "hectareas", 30) || null,
    cultivos: texto(d, "cultivos") || null,
    hora_llamada: texto(d, "hora", 40) || null,
  };
  if (fila.nombre.length < 2 || fila.telefono.length < 6)
    return Response.json({ ok: false, error: "Pon tu nombre y un teléfono" }, { status: 400 });

  const { error } = await supabaseAdmin().from("interesados").insert(fila);
  if (error) return Response.json({ ok: false, error: "No se pudo guardar. Prueba otra vez." }, { status: 500 });
  return Response.json({ ok: true });
}
