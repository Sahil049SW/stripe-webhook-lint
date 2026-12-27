export interface SamplePreset {
  id: string;
  label: string;
  code: string;
}

export const SAMPLE_PRESETS: SamplePreset[] = [
  {
    id: 'nextjs-broken',
    label: 'Next.js (Broken)',
    code: `import Stripe from "stripe";
import { supabase } from "@/lib/supabase";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  const secret = "whsec_live_9876543210abcdef";
  try {
    const event = await req.json();

    if (event.type === "checkout.session.completed") {
      const email = event.data.object.customer_details.email;
      await supabase.from("users").update({ plan: "pro" }).eq("email", email);
    }

    return new Response("ok", { status: 200 });
  } catch (err) {
    console.log("Webhook error:", err);
    return new Response("ok", { status: 200 });
  }
}`,
  },
  {
    id: 'supabase-broken',
    label: 'Supabase Edge (Broken)',
    code: `import Stripe from "https://esm.sh/stripe@14";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature")!;
  const event = await stripe.webhooks.constructEventAsync(
    await req.json(),
    sig,
    Deno.env.get("STRIPE_WEBHOOK_SECRET")!
  );

  if (event.type === "checkout.session.completed") {
    const email = event.data.object.customer_email;
    await supabase.from("profiles").update({ is_pro: true }).eq("email", email);
  }

  return new Response("ok", { status: 200 });
});`,
  },
  {
    id: 'fastapi-broken',
    label: 'FastAPI (Broken)',
    code: `import os
import stripe
from fastapi import FastAPI, Request

app = FastAPI()

@app.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature")
    event = stripe.Webhook.construct_event(payload, sig, os.environ["STRIPE_WEBHOOK_SECRET"])

    try:
        if event["type"] == "invoice.paid":
            email = event["data"]["object"]["customer_email"]
            await db.execute("UPDATE users SET plan = 'pro' WHERE email = $1", email)
    except Exception:
        pass

    return {"received": True}`,
  },
  {
    id: 'nextjs-hardened',
    label: 'Hardened Reference (7/7)',
    code: `import Stripe from "stripe";
import { db } from "@/lib/db";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

export async function POST(req: Request) {
  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature")!;
  const event = stripe.webhooks.constructEvent(
    rawBody,
    sig,
    process.env.STRIPE_WEBHOOK_SECRET!
  );

  const inserted = await db.webhookEvents.insertIfNew(event.id);
  if (!inserted) return new Response("duplicate", { status: 200 });

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "invoice.payment_failed": {
        const subId = String(event.data.object.subscription ?? event.data.object.id);
        const sub = await stripe.subscriptions.retrieve(subId);
        await db.users.updateByStripeCustomerId(String(sub.customer), {
          status: sub.status,
          lastEventCreated: event.created,
        });
        break;
      }
    }
    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error("Webhook processing failed:", err);
    return new Response("retry", { status: 500 });
  }
}`,
  },
];
