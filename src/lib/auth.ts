"use client";
import { DEMO_MODE, USER_EMAIL_DOMAIN } from "./config";
import { getSupabase } from "./supabase";

const DEMO_KEY = "junexa-demo-user";

export function usernameToEmail(username: string) {
  const u = username.trim().toLowerCase();
  return u.includes("@") ? u : `${u}@${USER_EMAIL_DOMAIN}`;
}

export async function signIn(username: string, password: string): Promise<string | null> {
  if (!username.trim() || !password) return "Escribe tu usuario y tu contraseña.";
  if (DEMO_MODE) {
    localStorage.setItem(DEMO_KEY, username.trim());
    return null;
  }
  const { error } = await getSupabase()!.auth.signInWithPassword({
    email: usernameToEmail(username),
    password,
  });
  if (error) return "Usuario o contraseña incorrectos.";
  return null;
}

export async function signOut() {
  if (DEMO_MODE) {
    localStorage.removeItem(DEMO_KEY);
    return;
  }
  await getSupabase()!.auth.signOut();
}

/** Devuelve el nombre de usuario de la sesión, o null si no hay sesión. */
export async function currentUser(): Promise<string | null> {
  if (DEMO_MODE) return localStorage.getItem(DEMO_KEY);
  const { data } = await getSupabase()!.auth.getSession();
  const email = data.session?.user.email;
  if (!email) return null;
  return email.endsWith(`@${USER_EMAIL_DOMAIN}`) ? email.split("@")[0] : email;
}
