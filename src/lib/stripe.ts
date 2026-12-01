import Stripe from "stripe";

// Planes de JUNEXA AGRO. Los precios van en céntimos y sin IVA.
export const PLANES = {
  basico: { nombre: "JUNEXA AGRO Básico", importe: 2900, maxUsuarios: 1 },
  equipo: { nombre: "JUNEXA AGRO Equipo", importe: 5000, maxUsuarios: 5 },
} as const;

export type Plan = keyof typeof PLANES;

export const DIAS_PRUEBA = 14;

export function esPlan(valor: unknown): valor is Plan {
  return typeof valor === "string" && valor in PLANES;
}

let cliente: Stripe | null = null;

// Cliente de Stripe (solo servidor). STRIPE_SECRET_KEY: sk_test_… en pruebas, sk_live_… en real.
export function stripe(): Stripe {
  const clave = process.env.STRIPE_SECRET_KEY;
  if (!clave) throw new Error("Falta STRIPE_SECRET_KEY");
  cliente ??= new Stripe(clave);
  return cliente;
}

// Dirección pública del sitio, para las vueltas desde Stripe.
export function urlSitio(request: Request): string {
  return process.env.JUNEXA_URL_SITIO || new URL(request.url).origin;
}
