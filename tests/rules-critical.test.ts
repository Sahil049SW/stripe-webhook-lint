import { describe, it, expect } from 'vitest';
import { detectLanguage } from '../src/detect';
import { stripComments } from '../src/sanitize';
import { checkSignatureVerification } from '../src/rules/signature';
import { checkHardcodedSecret } from '../src/rules/secret';
import type { RuleContext } from '../src/types';

function makeCtx(code: string): RuleContext {
  const language = detectLanguage(code);
  const cleanCode = stripComments(code, language);
  return {
    code,
    cleanCode,
    lines: code.split("\n"),
    cleanLines: cleanCode.split("\n"),
    language,
  };
}

describe('detectLanguage', () => {
  it('detects TypeScript/Next.js handlers as javascript', () => {
    const code = `export async function POST(req: Request) { const body = await req.text(); }`;
    expect(detectLanguage(code)).toBe('javascript');
  });

  it('detects FastAPI handlers as python', () => {
    const code = `@app.post("/webhook")\nasync def stripe_webhook(request: Request):\n    payload = await request.body()`;
    expect(detectLanguage(code)).toBe('python');
  });
});

describe('checkSignatureVerification', () => {
  it('fails when handler parses req.json() without constructEvent', () => {
    const code = `export async function POST(req: Request) {\n  const event = await req.json();\n  return new Response("ok");\n}`;
    const res = checkSignatureVerification(makeCtx(code));
    expect(res.passed).toBe(false);
    expect(res.finding?.line).toBe(2);
  });

  it('fails when parsed req.json() is passed into constructEvent', () => {
    const code = `export async function POST(req: Request) {\n  const sig = req.headers.get("stripe-signature")!;\n  const event = stripe.webhooks.constructEvent(await req.json(), sig, process.env.STRIPE_WEBHOOK_SECRET!);\n}`;
    const res = checkSignatureVerification(makeCtx(code));
    expect(res.passed).toBe(false);
    expect(res.finding?.line).toBe(3);
  });

  it('passes for valid raw text constructEvent in Next.js', () => {
    const code = `export async function POST(req: Request) {\n  const raw = await req.text();\n  const event = stripe.webhooks.constructEvent(raw, req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);\n}`;
    const res = checkSignatureVerification(makeCtx(code));
    expect(res.passed).toBe(true);
  });

  it('passes for Supabase Edge Function constructEventAsync', () => {
    const code = `Deno.serve(async (req) => {\n  const body = await req.text();\n  const event = await stripe.webhooks.constructEventAsync(body, sig, secret);\n});`;
    const res = checkSignatureVerification(makeCtx(code));
    expect(res.passed).toBe(true);
  });

  it('passes for Express raw middleware req.body without false positive', () => {
    const code = `app.post("/webhook", express.raw({ type: "application/json" }), (req, res) => {\n  const event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"], secret);\n});`;
    const res = checkSignatureVerification(makeCtx(code));
    expect(res.passed).toBe(true);
  });

  it('passes for valid Python FastAPI construct_event', () => {
    const code = `@app.post("/webhook")\nasync def webhook(request: Request):\n    payload = await request.body()\n    event = stripe.Webhook.construct_event(payload, sig, os.environ["STRIPE_WEBHOOK_SECRET"])`;
    const res = checkSignatureVerification(makeCtx(code));
    expect(res.passed).toBe(true);
  });
});

describe('checkHardcodedSecret', () => {
  it('fails with exact line number when whsec_ literal is present', () => {
    const code = `const stripe = new Stripe(key);\nconst secret = "whsec_live_1234567890abcdef";\n`;
    const res = checkHardcodedSecret(makeCtx(code));
    expect(res.passed).toBe(false);
    expect(res.finding?.line).toBe(2);
  });

  it('passes when secret comes from env var', () => {
    const code = `const secret = process.env.STRIPE_WEBHOOK_SECRET;`;
    const res = checkHardcodedSecret(makeCtx(code));
    expect(res.passed).toBe(true);
  });
});
