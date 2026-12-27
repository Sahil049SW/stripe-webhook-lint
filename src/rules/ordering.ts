import { stripLogLines } from '../sanitize';
import type { RuleContext, RuleResult } from '../types';

const RULE_ID = 'missing-order-guard' as const;
const TITLE = 'Guard against out-of-order Stripe event delivery';
const SEVERITY = 'medium' as const;

const ORDER_GUARD_RE =
  /\bevent\.created\b|\bevent\[['"]created['"]\]|last_?event_?created|lastEventCreated|subscriptions\.retrieve\s*\(|Subscription\.retrieve\s*\(|stripe_?event_?created/i;

export function checkOrderGuard(ctx: RuleContext): RuleResult {
  const { cleanCode, language } = ctx;
  const effective = stripLogLines(cleanCode);

  if (ORDER_GUARD_RE.test(effective)) {
    return { ruleId: RULE_ID, title: TITLE, severity: SEVERITY, passed: true };
  }

  const fixSnippet =
    language === 'python'
      ? `# Re-fetch canonical subscription state from Stripe instead of trusting event order\nsub = stripe.Subscription.retrieve(sub_id)\nawait db.sync_subscription(sub["customer"], sub["status"], event["created"])`
      : `// Re-fetch canonical subscription state or guard by event.created timestamp\nconst sub = await stripe.subscriptions.retrieve(subscriptionId);\nawait db.syncSubscription(sub.customer, sub.status, event.created);`;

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
        'No event.created timestamp guard or canonical stripe.subscriptions.retrieve() check found (logging event.created alone is not a guard). Stripe does not guarantee event order.',
      fixSnippet,
    },
  };
}
