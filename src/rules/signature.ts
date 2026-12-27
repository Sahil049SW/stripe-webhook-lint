import { lineAt } from '../sanitize';
import type { RuleContext, RuleResult } from '../types';

const RULE_ID = 'missing-signature-verification' as const;
const TITLE = 'Verify Stripe webhook signature on raw request body';
const SEVERITY = 'critical' as const;

export function checkSignatureVerification(ctx: RuleContext): RuleResult {
  const { cleanCode, language } = ctx;

  const hasConstructCall =
    /constructEvent(Async)?\s*\(/.test(cleanCode) || /construct_event\s*\(/.test(cleanCode);

  const fixSnippet =
    language === 'python'
      ? `payload = await request.body()\nevent = stripe.Webhook.construct_event(payload, request.headers["stripe-signature"], os.environ["STRIPE_WEBHOOK_SECRET"])`
      : `const rawBody = await req.text();\nconst event = stripe.webhooks.constructEvent(rawBody, req.headers.get("stripe-signature")!, process.env.STRIPE_WEBHOOK_SECRET!);`;

  if (!hasConstructCall) {
    const parseMatch = /\.(?:json|get_json)\s*\(\)|JSON\.parse\s*\(|json\.loads\s*\(/.exec(
      cleanCode
    );
    return {
      ruleId: RULE_ID,
      title: TITLE,
      severity: SEVERITY,
      passed: false,
      finding: {
        ruleId: RULE_ID,
        title: TITLE,
        severity: SEVERITY,
        line: parseMatch ? lineAt(cleanCode, parseMatch.index) : null,
        message:
          'No Stripe signature verification found (constructEvent / construct_event). Anyone on the internet can forge fake payment events to this endpoint.',
        fixSnippet,
      },
    };
  }

  // Catch parsed JSON passed directly into constructEvent / construct_event (multiline-safe)
  const parsedJsonCallRe =
    /construct(?:Event(?:Async)?|_event)\s*\(\s*(?:await\s+)?(?:req|request)\.(?:json|get_json)\s*\(|construct(?:Event(?:Async)?|_event)\s*\(\s*JSON\.parse\s*\(|construct_event\s*\(\s*json\.loads\s*\(/;
  const parsedMatch = parsedJsonCallRe.exec(cleanCode);

  if (parsedMatch) {
    return {
      ruleId: RULE_ID,
      title: TITLE,
      severity: SEVERITY,
      passed: false,
      finding: {
        ruleId: RULE_ID,
        title: TITLE,
        severity: SEVERITY,
        line: lineAt(cleanCode, parsedMatch.index),
        message:
          'Parsed JSON is being passed into signature verification. Stripe HMAC signatures only match the exact raw request bytes/text.',
        fixSnippet,
      },
    };
  }

  // Catch Express express.json()/bodyParser.json() paired with constructEvent(req.body, ...) without express.raw()
  const hasJsonMiddleware = /(?:express|bodyParser)\.json\s*\(/.test(cleanCode);
  const hasRawMiddleware = /(?:express|bodyParser)\.raw\s*\(/.test(cleanCode);
  const reqBodyConstructMatch = /constructEvent(?:Async)?\s*\(\s*req\.body\b/.exec(cleanCode);

  if (hasJsonMiddleware && !hasRawMiddleware && reqBodyConstructMatch) {
    return {
      ruleId: RULE_ID,
      title: TITLE,
      severity: SEVERITY,
      passed: false,
      finding: {
        ruleId: RULE_ID,
        title: TITLE,
        severity: SEVERITY,
        line: lineAt(cleanCode, reqBodyConstructMatch.index),
        message:
          'express.json() parses req.body before constructEvent runs, breaking Stripe signature verification. Mount express.raw({ type: "application/json" }) on the webhook route.',
        fixSnippet: `app.post("/webhook", express.raw({ type: "application/json" }), (req, res) => {\n  const event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"]!, process.env.STRIPE_WEBHOOK_SECRET!);\n});`,
      },
    };
  }

  return { ruleId: RULE_ID, title: TITLE, severity: SEVERITY, passed: true };
}
