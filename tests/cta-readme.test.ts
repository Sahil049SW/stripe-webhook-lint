/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const readme = readFileSync('README.md', 'utf8');

const LIVE_APP = 'https://stripe-webhook-lint.sahilswain112.workers.dev/';
const AUDIT_DETAILS = 'https://sahil-portfolio-14d.pages.dev/#silent-failure-audit';

function ctaBox(source: string): string {
  const match = source.match(/<aside class="cta-box">[\s\S]*?<\/aside>/);
  expect(match, 'index.html should contain the CTA box').toBeTruthy();
  return match![0].replace(/\s+/g, ' ');
}

describe('Billing Bug Fix CTA and README links', () => {
  it('keeps the CTA billing-bug-fix offer with the anchored audit link', () => {
    const cta = ctaBox(html);

    expect(cta).toContain('$249');
    expect(cta).toMatch(/paid after you merge/i);
    expect(cta).not.toMatch(/after paying/i);
    expect(cta).not.toContain('$149');
    expect(cta).not.toContain('wise.com');
    expect(cta).toContain(`href="${AUDIT_DETAILS}"`);
    expect(cta).not.toContain('href="https://sahil-portfolio-14d.pages.dev/"');
    expect(cta).toContain('href="https://github.com/Sahil049SW/ledgerguard"');
    expect(cta).toContain('mailto:swainsahil079@gmail.com');
  });

  it('links the live app and audit details from the README', () => {
    expect(readme).toContain(LIVE_APP);
    expect(readme).toContain(AUDIT_DETAILS);
    expect(readme).toContain('$249');
    expect(readme).toMatch(/paid after you merge/i);
    expect(readme).not.toMatch(/after paying/i);
    expect(readme).not.toContain('$149');
    expect(readme).not.toContain('wise.com');
  });
});
