import { stripLogLines } from '../sanitize';
import type { RuleContext, RuleResult } from '../types';

const RULE_ID = 'missing-idempotency' as const;
const TITLE = 'Deduplicate retries by Stripe event.id';
const SEVERITY = 'high' as const;

const IDEMPOTENCY_RE =
  /\bevent\.id\b|\bevent\[['"]id['"]\]|\bevent\.get\(['"]id['"]\)|stripe_?event_?id|stripeEventId|processed_?events|processedEvents|webhook_?events|webhookEvents|idempoten/i;

export function checkIdempotency(ctx: RuleContext): RuleResult {
  const { cleanCode, language } = ctx;
  const effective = stripLogLines(cleanCode);

  if (IDEMPOTENCY_RE.test(effective)) {
    return { ruleId: RULE_ID, title: TITLE, severity: SEVERITY, passed: true };
  }

  const fixSnippet =
    language === 'python'
      ? `# Insert event["id"] with a UNIQUE constraint before mutating billing state\ncreated = db.insert_webhook_event(event["id"])\nif not created:\n    return {"duplicate": True}`
      : `// Record event.id with a UNIQUE constraint before updating entitlements\nconst inserted = await db.webhookEvents.insertIfNew(event.id);\nif (!inserted) return new Response("duplicate", { status: 200 });`;

  return {
    ruleId: RULE_ID,
    title: TITLE,
    severity: SEVERITY,
    passed: false,
    finding: {
      ruleId: RULE_ID,
      title: TITLE,
      severity: SEVERITY,
      line: null,
      message:
        'No event.id deduplication found (logging event.id alone does not prevent duplicate processing). Stripe retries failed or timed-out webhooks for up to 3 days.',
      fixSnippet,
    },
  };
}
