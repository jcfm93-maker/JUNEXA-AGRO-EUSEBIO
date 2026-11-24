"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type EstadoAcceso = { error?: string; mensaje?: string };

function leer(formData: FormData) {
  return {
    email: String(formData.get("email") ?? "").trim(),
    password: String(formData.get("password") ?? ""),
  };
}

export async function entrar(_: EstadoAcceso, formData: FormData): Promise<EstadoAcceso> {
  const { email, password } = leer(formData);
  if (!email || !password) return { error: "Escribe tu correo y tu contraseña." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Correo o contraseña incorrectos." };

  redirect("/");
}

export async function registrarse(_: EstadoAcceso, formData: FormData): Promise<EstadoAcceso> {
  const { email, password } = leer(formData);
  if (!email) return { error: "Escribe tu correo." };
  if (password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: `No se pudo crear la cuenta: ${error.message}` };

  // Si el proyecto exige confirmar el correo, no hay sesión todavía.
  if (!data.session) {
    return { mensaje: "Te hemos enviado un correo para confirmar la cuenta. Después, inicia sesión." };
  }
  redirect("/empresa/nueva");
}
