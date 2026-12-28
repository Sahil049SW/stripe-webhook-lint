import { describe, it, expect } from 'vitest';
import { formatReportMarkdown } from '../src/format';
import type { AuditReport } from '../src/types';

describe('formatReportMarkdown', () => {
  it('formats a failing report with severity, title, line number, and message', () => {
    const report: AuditReport = {
      language: 'javascript',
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
            line: 12,
            message: 'No event.id deduplication found.',
            fixSnippet: '// fix',
          },
        },
      ],
    };

    expect(formatReportMarkdown(report)).toBe(
      '# Stripe Webhook Lint Report (6/7 passed, javascript)\n' +
        '- [HIGH] Deduplicate retries by Stripe event.id (Line 12): No event.id deduplication found.\n' +
        '\n' +
        '```ts\n' +
        '// fix\n' +
        '```'
    );
  });

  it('formats a 7/7 passing report cleanly', () => {
    const report: AuditReport = {
      language: 'python',
      totalRules: 7,
      passedCount: 7,
      failedCount: 0,
      results: [],
    };

    expect(formatReportMarkdown(report)).toBe(
      '# Stripe Webhook Lint Report (7/7 passed, python)\n- All 7 checks passed.'
    );
  });
});
