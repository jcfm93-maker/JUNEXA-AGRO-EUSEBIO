export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "JUNEXA Agro";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
/** Sin Supabase configurado la app funciona en modo demo (datos en este navegador). */
export const DEMO_MODE = !SUPABASE_URL || !SUPABASE_ANON_KEY;
/** Dominio ficticio para convertir "usuario" en el email que pide Supabase Auth. */
export const USER_EMAIL_DOMAIN = "usuarios.junexa-agro.app";
