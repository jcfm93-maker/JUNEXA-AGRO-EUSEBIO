// Clave única del sitio: protege la app cuando se entra sin login (acceso directo).
export const COOKIE_CLAVE = "junexa_clave";

export function claveSitio(): string | null {
  return process.env.JUNEXA_CLAVE_SITIO || null;
}

// Lo que se guarda en la cookie: un resumen de la clave, nunca la clave en sí.
export async function sello(clave: string): Promise<string> {
  const datos = new TextEncoder().encode(`junexa-agro:${clave}`);
  const hash = await crypto.subtle.digest("SHA-256", datos);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
