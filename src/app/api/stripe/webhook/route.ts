import type Stripe from "stripe";
import { esPlan, PLANES, stripe } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase/admin";

// Avisos de Stripe: cada vez que una suscripción empieza, se renueva, falla el pago o se
// cancela, guardamos su estado. El acceso a la app depende de ese estado.
export async function POST(request: Request) {
  const secreto = process.env.STRIPE_WEBHOOK_SECRET;
  const firma = request.headers.get("stripe-signature");
  if (!secreto || !firma) return new Response("Sin firma", { status: 400 });

  let evento: Stripe.Event;
  try {
    evento = await stripe().webhooks.constructEventAsync(await request.text(), firma, secreto);
  } catch {
    return new Response("Firma no válida", { status: 400 });
  }

  switch (evento.type) {
    case "checkout.session.completed": {
      const sesion = evento.data.object;
      if (sesion.mode === "subscription" && typeof sesion.subscription === "string") {
        const sub = await stripe().subscriptions.retrieve(sesion.subscription);
        await guardar(sub, {
          email: sesion.customer_details?.email ?? null,
          nombre: sesion.customer_details?.name ?? null,
          telefono: sesion.customer_details?.phone ?? null,
        });
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await guardar(evento.data.object);
      break;
  }

  return Response.json({ recibido: true });
}

async function guardar(
  sub: Stripe.Subscription,
  cliente?: { email: string | null; nombre: string | null; telefono: string | null },
) {
  const plan = esPlan(sub.metadata.plan) ? sub.metadata.plan : "basico";
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;

  let email = cliente?.email ?? null;
  if (!email) {
    const c = await stripe().customers.retrieve(customerId);
    email = "deleted" in c && c.deleted ? null : (c as Stripe.Customer).email;
  }

  const finPeriodo = sub.items.data[0]?.current_period_end;
  const fila = {
    stripe_subscription_id: sub.id,
    stripe_customer_id: customerId,
    email: email ?? "",
    plan,
    max_usuarios: PLANES[plan].maxUsuarios,
    estado: sub.status,
    fin_periodo: finPeriodo ? new Date(finPeriodo * 1000).toISOString() : null,
    cancela_al_final: sub.cancel_at_period_end,
    actualizado_en: new Date().toISOString(),
    ...(cliente?.nombre ? { nombre: cliente.nombre } : {}),
    ...(cliente?.telefono ? { telefono: cliente.telefono } : {}),
  };

  const { error } = await supabaseAdmin()
    .from("suscripciones")
    .upsert(fila, { onConflict: "stripe_subscription_id" });
  // Si falla, Stripe reintenta el aviso más tarde.
  if (error) throw new Error(`No se pudo guardar la suscripción: ${error.message}`);
}
