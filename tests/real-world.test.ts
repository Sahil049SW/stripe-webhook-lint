import { describe, it, expect } from 'vitest';
import { auditWebhookCode } from '../src/engine';

describe('audit regressions & real-world handlers', () => {
  it('#1 flags express.json() + constructEvent(req.body) without express.raw()', () => {
    const code = `
app.use(express.json());
app.post('/webhook', (req, res) => {
  const event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  res.sendStatus(200);
});`;
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'missing-signature-verification');
    expect(r?.passed).toBe(false);
    expect(r?.finding?.line).toBe(4);
  });

  it('#2 flags implicit 200 new Response("ok") inside catch', () => {
    const code = `
export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), sig, secret);
  try {
    await processEvent(event);
  } catch (err) {
    console.error(err);
    return new Response("ok");
  }
}`;
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'silent-error-swallowing');
    expect(r?.passed).toBe(false);
    expect(r?.finding?.line).toBe(6);
  });

  it('#3 does not pass idempotency when event.id is only logged or in TODO comment', () => {
    const code = `
// TODO: add idempotency check
export async function POST(req: Request) {
  const event = stripe.webhooks.constructEvent(await req.text(), sig, secret);
  console.log("processing", event.id);
  await db.credits.add(event.data.object.customer, 100);
}`;
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'missing-idempotency');
    expect(r?.passed).toBe(false);
  });

  it('#4 does not false-positive when catch returns 200 for DUPLICATE and 500 otherwise', () => {
    const code = `
try {
  await processEvent(event);
} catch (err) {
  if (err.code === 'DUPLICATE') return res.sendStatus(200);
  return res.status(500).json({ error: 'fail' });
}`;
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'silent-error-swallowing');
    expect(r?.passed).toBe(true);
  });

  it('#5 does not pass lifecycle rule when revocation event is only in a comment', () => {
    const code = `
// TODO: handle customer.subscription.deleted and invoice.payment_failed
if (event.type === 'checkout.session.completed') {
  await grantAccess(event.data.object);
}`;
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'missing-lifecycle-events');
    expect(r?.passed).toBe(false);
  });

  it('#6 does not false-positive when email is saved for receipts but entitlements use customer ID', () => {
    const code = `
const session = event.data.object;
await db.orders.insert({
  customerId: session.customer,
  email: session.customer_details?.email,
});
await db.users.grantByStripeCustomerId(session.customer, 'pro');`;
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'email-entitlement-lookup');
    expect(r?.passed).toBe(true);
  });

  it('#7 does not pass order guard when event.created is only logged', () => {
    const code = `
if (event.type === 'customer.subscription.updated') {
  console.log('event time', event.created);
  await db.subscriptions.upsert({ status: event.data.object.status });
}`;
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'missing-order-guard');
    expect(r?.passed).toBe(false);
  });

  it('#8 reports accurate line number for multiline constructEvent(await req.json())', () => {
    const code = [
      'export async function POST(req: Request) {',
      '  const sig = req.headers.get("stripe-signature")!;',
      '  const event = stripe.webhooks.constructEvent(',
      '    await req.json(),',
      '    sig,',
      '    process.env.STRIPE_WEBHOOK_SECRET!',
      '  );',
      '}',
    ].join('\n');
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'missing-signature-verification');
    expect(r?.passed).toBe(false);
    expect(r?.finding?.line).toBe(3);
  });

  it('#9 reports the swallowing catch line, not an earlier non-swallowing catch', () => {
    const code = [
      'try { JSON.parse(body); } catch (e) { return new Response("bad", { status: 400 }); }',
      'try {',
      '  await process(event);',
      '} catch (e) {',
      '  return new Response("ok", { status: 200 });',
      '}',
    ].join('\n');
    const r = auditWebhookCode(code).results.find((x) => x.ruleId === 'silent-error-swallowing');
    expect(r?.passed).toBe(false);
    expect(r?.finding?.line).toBe(4);
  });

  it('passes a clean production Flask handler using request.data', () => {
    const flask = `
@app.route("/webhook", methods=["POST"])
def stripe_webhook():
    payload = request.data
    sig = request.headers.get("Stripe-Signature")
    event = stripe.Webhook.construct_event(payload, sig, os.environ["STRIPE_WEBHOOK_SECRET"])
    if not db.record_webhook_event(event["id"]):
        return "", 200
    if event["type"] in ("checkout.session.completed", "customer.subscription.deleted"):
        sub = stripe.Subscription.retrieve(event["data"]["object"]["subscription"])
        db.update_by_stripe_customer_id(sub["customer"], sub["status"], event["created"])
    return "", 200`;
    const report = auditWebhookCode(flask);
    expect(report.language).toBe('python');
    expect(report.failedCount).toBe(0);
  });
});
