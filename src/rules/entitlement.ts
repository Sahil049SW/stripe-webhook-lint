import { lineAt } from '../sanitize';
import type { RuleContext, RuleResult } from '../types';

const RULE_ID = 'email-entitlement-lookup' as const;
const TITLE = 'Link entitlements by stripe_customer_id, not email';
const SEVERITY = 'medium' as const;

const DIRECT_EMAIL_QUERY_RE =
  /\.eq\(\s*['"]email['"]|where\s*:\s*\{\s*email\b|WHERE\s+email\s*=|findByEmail|getUserByEmail|filter_by\(\s*email\s*=/i;
const EMAIL_FIELD_RE = /customer_email|customer_details\??\.email|receipt_email/;
const CUSTOMER_ID_LINK_RE =
  /stripe_?customer_?id|stripeCustomerId|client_reference_id|session\.customer|sub\.customer|updateByStripeCustomerId|grantByStripeCustomerId|metadata\??\.user|metadata\[['"]user/i;

export function checkEntitlementLookup(ctx: RuleContext): RuleResult {
  const { cleanCode, language } = ctx;

  const directMatch = DIRECT_EMAIL_QUERY_RE.exec(cleanCode);
  const emailFieldMatch = EMAIL_FIELD_RE.exec(cleanCode);
  const hasCustomerIdLink = CUSTOMER_ID_LINK_RE.test(cleanCode);

  const match = directMatch ?? (!hasCustomerIdLink ? emailFieldMatch : null);
  if (!match) {
    return { ruleId: RULE_ID, title: TITLE, severity: SEVERITY, passed: true };
  }

  const fixSnippet =
    language === 'python'
      ? `# Match by immutable Stripe customer ID or checkout metadata user_id\nuser_id = obj.get("metadata", {}).get("user_id") or obj["customer"]\nawait db.update_plan_by_customer_id(user_id, status)`
      : `// Match by immutable stripe_customer_id or client_reference_id, never email\nconst customerId = String(session.customer);\nawait db.users.updateByStripeCustomerId(customerId, { plan: "pro" });`;

  return {
    ruleId: RULE_ID,
    title: TITLE,
    severity: SEVERITY,
    passed: false,
    finding: {
      ruleId: RULE_ID,
      title: TITLE,
      severity: SEVERITY,
      line: lineAt(cleanCode, match.index),
      message:
        'Entitlement lookup appears to rely on customer email. Users frequently change emails or check out with a different Apple Pay / Link address, leaving paying customers stuck on Free.',
      fixSnippet,
    },
  };
}
