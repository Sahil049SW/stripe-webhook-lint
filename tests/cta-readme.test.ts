/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';

const html = readFileSync('index.html', 'utf8');
const readme = readFileSync('README.md', 'utf8');

const LIVE_APP = 'https://stripe-webhook-lint.sahilswain112.workers.dev/';
const AUDIT_DETAILS = 'https://sahil-portfolio-14d.pages.dev/#silent-failure-audit';
const WISE_CHECKOUT = 'https://wise.com/pay/r/13sEZQwK3deKoxU';

function ctaBox(source: string): string {
  const match = source.match(/<aside class="cta-box">[\s\S]*?<\/aside>/);
  expect(match, 'index.html should contain the CTA box').toBeTruthy();
  return match![0].replace(/\s+/g, ' ');
}

describe('Silent Failure Audit CTA and README links', () => {
  it('keeps the CTA diagnostic-only, with the anchored audit link and Wise checkout', () => {
    const cta = ctaBox(html);

    expect(cta).not.toMatch(/webhook retry fixes/i);
    expect(cta).toMatch(/within 48 hours you get a written report/i);
    expect(cta).toMatch(/no production writes/i);
    expect(cta).toMatch(/if you want me to ship the fixes, I quote that separately/i);
    expect(cta).toMatch(/read-only repo link/i);
    expect(cta).toMatch(/restricted read-only Stripe key/i);
    expect(cta).toContain(`href="${AUDIT_DETAILS}"`);
    expect(cta).not.toContain('href="https://sahil-portfolio-14d.pages.dev/"');
    expect(cta).toContain(`href="${WISE_CHECKOUT}"`);
    expect(cta).toMatch(/\$149 audit checkout/i);
    expect(cta).toContain('href="https://github.com/Sahil049SW/ledgerguard"');
    expect(cta).toContain('mailto:swainsahil079@gmail.com');
  });

  it('links the live app, audit details, and Wise checkout from the README', () => {
    expect(readme).toContain(LIVE_APP);
    expect(readme).toContain(AUDIT_DETAILS);
    expect(readme).toContain(WISE_CHECKOUT);
    expect(readme).toMatch(/read-only GitHub repo link/i);
    expect(readme).toMatch(/restricted read-only Stripe key/i);
    expect(readme).toMatch(/after paying/i);
  });
});
