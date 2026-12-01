import { DIAS_PRUEBA, esPlan, PLANES, stripe, urlSitio } from "@/lib/stripe";

// Botón "Suscribirme" de la web: crea la sesión de pago de Stripe y lleva al cliente allí.
export async function POST(request: Request) {
  const datos = await request.formData();
  const plan = datos.get("plan");
  if (!esPlan(plan)) return new Response("Plan no válido", { status: 400 });

  const p = PLANES[plan];
  const sitio = urlSitio(request);
  const iva = process.env.STRIPE_IVA_TAX_RATE; // id de la tasa "IVA 21 %" creada en Stripe (opcional)

  const sesion = await stripe().checkout.sessions.create({
    mode: "subscription",
    locale: "es",
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: p.importe,
          recurring: { interval: "month" },
          product_data: { name: p.nombre, metadata: { plan } },
        },
        ...(iva ? { tax_rates: [iva] } : {}),
      },
    ],
    subscription_data: {
      trial_period_days: DIAS_PRUEBA,
      metadata: { plan },
    },
    metadata: { plan },
    phone_number_collection: { enabled: true },
    billing_address_collection: "required",
    tax_id_collection: { enabled: true },
    allow_promotion_codes: true,
    success_url: `${sitio}/web/gracias.html?sesion={CHECKOUT_SESSION_ID}`,
    cancel_url: `${sitio}/web#precio`,
  });

  if (!sesion.url) return new Response("Stripe no devolvió la página de pago", { status: 502 });
  return Response.redirect(sesion.url, 303);
}
