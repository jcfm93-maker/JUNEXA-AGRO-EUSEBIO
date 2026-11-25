"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { claveSitio, COOKIE_CLAVE, sello } from "@/lib/clave";

export type EstadoClave = { error?: string };

export async function comprobarClave(_: EstadoClave, f: FormData): Promise<EstadoClave> {
  const correcta = claveSitio();
  if (!correcta) redirect("/");
  const escrita = String(f.get("clave") ?? "").trim();
  if (!escrita || (await sello(escrita)) !== (await sello(correcta))) {
    await new Promise((r) => setTimeout(r, 800)); // frena los intentos a ciegas
    return { error: "La clave no es correcta." };
  }
  (await cookies()).set(COOKIE_CLAVE, await sello(correcta), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect("/");
}
