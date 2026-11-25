export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Copia .env.example a .env.local.",
    );
  }
  return { url, key };
}

// Si están definidas, la app entra sola con esta cuenta interna (sin pantalla de login).
// Solo en el servidor: nunca con prefijo NEXT_PUBLIC_.
export function accesoDirecto(): { email: string; password: string } | null {
  const email = process.env.JUNEXA_ACCESO_EMAIL;
  const password = process.env.JUNEXA_ACCESO_CLAVE;
  return email && password ? { email, password } : null;
}
