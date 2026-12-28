import { describe, it, expect } from 'vitest';
import { getFixSnippet } from '../src/fixes';
import { formatReportMarkdown } from '../src/format';
import { auditWebhookCode } from '../src/engine';
import { SAMPLE_PRESETS } from '../src/presets/samples';
import type { AuditReport, RuleId } from '../src/types';

const EXPECTED_SNIPPETS: Record<RuleId, { ts: RegExp; python: RegExp }> = {
  'missing-signature-verification': {
    ts: /await req\.text\(\)[\s\S]*constructEvent\(/,
    python: /await request\.body\(\)[\s\S]*construct_event\(/,
  },
  'hardcoded-webhook-secret': {
    ts: /const webhookSecret = process\.env\.STRIPE_WEBHOOK_SECRET/,
    python: /webhook_secret = os\.environ\["STRIPE_WEBHOOK_SECRET"\]/,
  },
  'missing-idempotency': {
    ts: /ON CONFLICT \(event_id\) DO NOTHING/,
    python: /fetchval\([\s\S]*RETURNING event_id/,
  },
  'missing-lifecycle-events': {
    ts: /switch \(event\.type\)[\s\S]*customer\.subscription\.deleted/,
    python: /match event\["type"\][\s\S]*customer\.subscription\.deleted/,
  },
  'silent-error-swallowing': {
    ts: /catch \(err\)[\s\S]*status:\s*500/,
    python: /except Exception as exc[\s\S]*status_code=500/,
  },
  'missing-order-guard': {
    ts: /event\.created/,
    python: /event\["created"\]/,
  },
  'email-entitlement-lookup': {
    ts: /updateByStripeCustomerId/,
    python: /UPDATE users SET plan = 'pro' WHERE stripe_customer_id = \$1/,
  },
};

const RULE_IDS = Object.keys(EXPECTED_SNIPPETS) as RuleId[];

describe('fix snippets', () => {
  it('returns rule-specific snippets for all 7 rules in JS/TS and Python', () => {
    for (const ruleId of RULE_IDS) {
      const js = getFixSnippet(ruleId, 'javascript');
      const py = getFixSnippet(ruleId, 'python');
      expect(js?.lang).toBe('ts');
      expect(js?.code).toMatch(EXPECTED_SNIPPETS[ruleId].ts);
      expect(py?.lang).toBe('python');
      expect(py?.code).toMatch(EXPECTED_SNIPPETS[ruleId].python);
    }
  });

  it('falls back to ts for unknown language', () => {
    expect(getFixSnippet('missing-idempotency', 'unknown')?.lang).toBe('ts');
  });

  it('never includes hardcoded whsec_ secrets', () => {
    for (const ruleId of RULE_IDS) {
      for (const language of ['javascript', 'python'] as const) {
        const snippet = getFixSnippet(ruleId, language)!;
        expect(snippet.code).not.toMatch(/whsec_/i);
      }
    }
  });
});

describe('markdown fix blocks', () => {
  it('emits python fix blocks for the FastAPI broken preset', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'fastapi-broken')!;
    const md = formatReportMarkdown(auditWebhookCode(preset.code));
    expect(md).toContain('```python');
    expect(md).not.toContain('```ts');
  });

  it('emits ts fix blocks for the Next.js broken preset', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'nextjs-broken')!;
    const md = formatReportMarkdown(auditWebhookCode(preset.code));
    expect(md).toContain('```ts');
    expect(md).not.toContain('```python');
  });

  it('emits zero fix blocks for the Hardened Reference (7/7) preset', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'nextjs-hardened')!;
    const md = formatReportMarkdown(auditWebhookCode(preset.code));
    expect(md).not.toContain('```');
  });

  it('preserves the Express express.raw fix instead of using req.text()', () => {
    const code = `import express from "express";
const app = express();
app.use(express.json());
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);
app.post("/webhook", (req, res) => {
  const event = stripe.webhooks.constructEvent(
    req.body,
    req.headers["stripe-signature"],
    process.env.STRIPE_WEBHOOK_SECRET
  );
  res.json({ received: true });
});`;
    const report = auditWebhookCode(code);
    const signatureResult = report.results.find(
      (r) => r.ruleId === 'missing-signature-verification'
    );
    expect(signatureResult?.passed).toBe(false);

    const md = formatReportMarkdown(report);
    expect(md).toContain('express.raw({ type: "application/json" })');
    expect(md).not.toContain('req.text()');
  });

  it('falls back to the shared snippet when finding.fixSnippet is absent', () => {
    const report: AuditReport = {
      language: 'python',
      totalRules: 7,
      passedCount: 6,
      failedCount: 1,
      results: [
        {
          ruleId: 'missing-idempotency',
          title: 'Deduplicate retries by Stripe event.id',
          severity: 'high',
          passed: false,
          finding: {
            ruleId: 'missing-idempotency',
            title: 'Deduplicate retries by Stripe event.id',
            severity: 'high',
            line: null,
            message: 'No event.id deduplication found.',
          },
        },
      ],
    };

    const md = formatReportMarkdown(report);
    expect(md).toContain('```python');
    expect(md).toContain('RETURNING event_id');
  });
});
