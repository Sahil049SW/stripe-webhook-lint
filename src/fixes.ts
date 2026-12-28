import type { Language, RuleId } from './types';

export type DetectedLanguage = Language;

export interface FixSnippet {
  lang: 'ts' | 'python';
  code: string;
}

const FIXES: Record<RuleId, { ts: string; python: string }> = {
  'missing-signature-verification': {
    ts: `const rawBody = await req.text();
const sig = req.headers.get("stripe-signature")!;
const event = stripe.webhooks.constructEvent(
  rawBody, sig, process.env.STRIPE_WEBHOOK_SECRET!
);`,
    python: `payload = await request.body()
sig = request.headers.get("stripe-signature")
event = stripe.Webhook.construct_event(
    payload, sig, os.environ["STRIPE_WEBHOOK_SECRET"]
)`,
  },
  'hardcoded-webhook-secret': {
    ts: `const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;
const event = stripe.webhooks.constructEvent(
  rawBody, req.headers.get("stripe-signature")!, webhookSecret
);`,
    python: `webhook_secret = os.environ["STRIPE_WEBHOOK_SECRET"]
event = stripe.Webhook.construct_event(
    payload, sig, webhook_secret
)`,
  },
  'missing-idempotency': {
    ts: `const { rowCount } = await db.query(
  "INSERT INTO stripe_events (event_id) VALUES ($1) ON CONFLICT (event_id) DO NOTHING",
  [event.id]
);
if (rowCount === 0) return new Response("duplicate", { status: 200 });`,
    python: `inserted = await db.fetchval(
    "INSERT INTO stripe_events (event_id) VALUES ($1) ON CONFLICT (event_id) DO NOTHING RETURNING event_id",
    event["id"],
)
if inserted is None:
    return {"duplicate": True}`,
  },
  'missing-lifecycle-events': {
    ts: `switch (event.type) {
  case "checkout.session.completed":
  case "customer.subscription.deleted":
  case "invoice.payment_failed":
    await syncSubscription(event.data.object);
    break;
}`,
    python: `match event["type"]:
    case "checkout.session.completed" | "customer.subscription.deleted" | "invoice.payment_failed":
        await sync_subscription(event["data"]["object"])`,
  },
  'silent-error-swallowing': {
    ts: `catch (err) {
  console.error("Webhook processing failed", err);
  return new Response("Webhook error", { status: 500 });
}`,
    python: `except Exception as exc:
    logger.exception("Webhook processing failed")
    raise HTTPException(status_code=500, detail="retry") from exc`,
  },
  'missing-order-guard': {
    ts: `const lastCreated = await db.getLastEventCreated(subscriptionId);
if (event.created < lastCreated) return new Response("stale", { status: 200 });
const sub = await stripe.subscriptions.retrieve(subscriptionId);
await db.syncSubscription(sub.customer, sub.status, event.created);`,
    python: `last_created = await db.get_last_event_created(sub_id)
if event["created"] < last_created:
    return {"stale": True}
sub = stripe.Subscription.retrieve(sub_id)
await db.sync_subscription(sub["customer"], sub["status"], event["created"])`,
  },
  'email-entitlement-lookup': {
    ts: `const customerId = String(event.data.object.customer);
await db.users.updateByStripeCustomerId(customerId, {
  plan: "pro",
});`,
    python: `customer_id = event["data"]["object"]["customer"]
await db.execute(
    "UPDATE users SET plan = 'pro' WHERE stripe_customer_id = $1",
    customer_id,
)`,
  },
};

export function getFixSnippet(
  ruleId: RuleId,
  language: DetectedLanguage
): FixSnippet | undefined {
  const entry = FIXES[ruleId];
  if (!entry) return undefined;
  return language === 'python'
    ? { lang: 'python', code: entry.python }
    : { lang: 'ts', code: entry.ts };
}
