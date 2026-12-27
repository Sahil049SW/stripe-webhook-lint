import { describe, it, expect } from 'vitest';
import { auditWebhookCode } from '../src/engine';

const COMPLETELY_BROKEN_NEXTJS = `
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
    console.log(err);
    return new Response("ok", { status: 200 });
  }
}
`;

const HARDENED_NEXTJS = `
export async function POST(req: Request) {
  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature")!;
  const event = stripe.webhooks.constructEvent(rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET!);

  const inserted = await db.webhookEvents.insertIfNew(event.id);
  if (!inserted) return new Response("duplicate", { status: 200 });

  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "invoice.payment_failed": {
        const sub = await stripe.subscriptions.retrieve(event.data.object.subscription);
        await db.users.updateByStripeCustomerId(String(sub.customer), {
          status: sub.status,
          lastEventCreated: event.created,
        });
        break;
      }
    }
    return new Response("ok", { status: 200 });
  } catch (err) {
    console.error("Webhook failed", err);
    return new Response("retry", { status: 500 });
  }
}
`;

const HARDENED_FASTAPI = `
@app.post("/stripe/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature")
    event = stripe.Webhook.construct_event(payload, sig, os.environ["STRIPE_WEBHOOK_SECRET"])

    if not await db.record_event_once(event["id"]):
        return {"duplicate": True}

    try:
        if event["type"] in ("checkout.session.completed", "customer.subscription.deleted", "invoice.payment_failed"):
            sub = stripe.Subscription.retrieve(event["data"]["object"]["subscription"])
            await db.sync_customer(sub["customer"], sub["status"], event["created"])
    except Exception as exc:
        logger.exception("webhook failed")
        raise HTTPException(status_code=500, detail="retry") from exc

    return {"received": True}
`;

describe('auditWebhookCode end-to-end', () => {
  it('flags all 7 rules on a typical broken Next.js handler', () => {
    const report = auditWebhookCode(COMPLETELY_BROKEN_NEXTJS);
    expect(report.language).toBe('javascript');
    expect(report.totalRules).toBe(7);
    expect(report.failedCount).toBe(7);
    expect(report.passedCount).toBe(0);
  });

  it('passes all 7 rules on a hardened Next.js handler', () => {
    const report = auditWebhookCode(HARDENED_NEXTJS);
    expect(report.language).toBe('javascript');
    expect(report.failedCount).toBe(0);
    expect(report.passedCount).toBe(7);
  });

  it('passes all 7 rules on a hardened Python FastAPI handler', () => {
    const report = auditWebhookCode(HARDENED_FASTAPI);
    expect(report.language).toBe('python');
    expect(report.failedCount).toBe(0);
    expect(report.passedCount).toBe(7);
  });

  it('catches Python silent except pass', () => {
    const py = `
@app.post("/webhook")
async def hook(request: Request):
    payload = await request.body()
    event = stripe.Webhook.construct_event(payload, sig, os.environ["STRIPE_WEBHOOK_SECRET"])
    try:
        process(event["id"], event["created"])
    except Exception:
        pass
`;
    const report = auditWebhookCode(py);
    const swallow = report.results.find((r) => r.ruleId === 'silent-error-swallowing');
    expect(swallow?.passed).toBe(false);
    expect(swallow?.finding?.line).toBe(8);
  });
});
