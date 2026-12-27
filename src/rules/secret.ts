import type { RuleContext, RuleResult } from '../types';

const RULE_ID = 'hardcoded-webhook-secret' as const;
const TITLE = 'Load webhook signing secret from environment';
const SEVERITY = 'critical' as const;

const HARDCODED_WHSEC_RE = /['"`]whsec_[A-Za-z0-9_]{12,}['"`]/;
const PLACEHOLDER_RE = /whsec_(your|example|test_placeholder|xxx|replace|dummy)/i;

export function checkHardcodedSecret(ctx: RuleContext): RuleResult {
  const { cleanLines, language } = ctx;

  for (let i = 0; i < cleanLines.length; i++) {
    const line = cleanLines[i];
    if (HARDCODED_WHSEC_RE.test(line) && !PLACEHOLDER_RE.test(line)) {
      return {
        ruleId: RULE_ID,
        title: TITLE,
        severity: SEVERITY,
        passed: false,
        finding: {
          ruleId: RULE_ID,
          title: TITLE,
          severity: SEVERITY,
          line: i + 1,
          message:
            'Hardcoded Stripe webhook signing secret (whsec_...) detected. Rotate this secret immediately and load it from environment variables.',
          fixSnippet:
            language === 'python'
              ? `WEBHOOK_SECRET = os.environ["STRIPE_WEBHOOK_SECRET"]`
              : `const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET!;`,
        },
      };
    }
  }

  return { ruleId: RULE_ID, title: TITLE, severity: SEVERITY, passed: true };
}
