import { createClient } from "@supabase/supabase-js";

// Cliente con la clave secreta de Supabase: salta RLS. Solo para el servidor
// (webhook de Stripe y formularios públicos de la web). Nunca en el navegador.
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SECRET_KEY");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
