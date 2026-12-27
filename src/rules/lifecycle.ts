import { lineAt } from '../sanitize';
import type { RuleContext, RuleResult } from '../types';

const RULE_ID = 'missing-lifecycle-events' as const;
const TITLE = 'Handle cancellation and failed-payment lifecycle events';
const SEVERITY = 'high' as const;

const GRANT_EVENT_RE =
  /checkout\.session\.completed|customer\.subscription\.created|invoice\.paid|invoice\.payment_succeeded/;
const REVOKE_EVENT_RE =
  /customer\.subscription\.deleted|customer\.subscription\.updated|invoice\.payment_failed|charge\.refunded|charge\.dispute\.created/;

export function checkLifecycleEvents(ctx: RuleContext): RuleResult {
  const { cleanCode, language } = ctx;

  const grantMatch = GRANT_EVENT_RE.exec(cleanCode);
  const handlesRevocation = REVOKE_EVENT_RE.test(cleanCode);

  if (!grantMatch || handlesRevocation) {
    return { ruleId: RULE_ID, title: TITLE, severity: SEVERITY, passed: true };
  }

  const fixSnippet =
    language === 'python'
      ? `elif event["type"] in ("customer.subscription.deleted", "invoice.payment_failed"):\n    await revoke_or_mark_past_due(event["data"]["object"])`
      : `case "customer.subscription.deleted":\ncase "invoice.payment_failed":\n  await syncSubscriptionStatus(event.data.object);\n  break;`;

  return {
    ruleId: RULE_ID,
    title: TITLE,
    severity: SEVERITY,
    passed: false,
    finding: {
      ruleId: RULE_ID,
      title: TITLE,
      severity: SEVERITY,
      line: lineAt(cleanCode, grantMatch.index),
      message:
        'Handler grants access on checkout/payment but never handles customer.subscription.deleted, customer.subscription.updated, or invoice.payment_failed. Canceled or past_due users keep paid access forever.',
      fixSnippet,
    },
  };
}
