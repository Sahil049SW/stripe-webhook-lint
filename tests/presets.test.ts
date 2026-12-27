import { describe, it, expect } from 'vitest';
import { auditWebhookCode } from '../src/engine';
import { SAMPLE_PRESETS } from '../src/presets/samples';

describe('UI sample presets', () => {
  it('Next.js (Broken) fails all 7 rules', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'nextjs-broken')!;
    const report = auditWebhookCode(preset.code);
    expect(report.failedCount).toBe(7);
  });

  it('Supabase Edge (Broken) flags parsed req.json() in constructEventAsync and 4 other bugs', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'supabase-broken')!;
    const report = auditWebhookCode(preset.code);
    const sig = report.results.find((r) => r.ruleId === 'missing-signature-verification');
    expect(sig?.passed).toBe(false);
    expect(report.failedCount).toBe(5);
  });

  it('FastAPI (Broken) flags silent except pass and 4 other bugs', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'fastapi-broken')!;
    const report = auditWebhookCode(preset.code);
    expect(report.language).toBe('python');
    expect(report.failedCount).toBe(5);
  });

  it('Hardened Reference passes all 7 rules', () => {
    const preset = SAMPLE_PRESETS.find((p) => p.id === 'nextjs-hardened')!;
    const report = auditWebhookCode(preset.code);
    expect(report.passedCount).toBe(7);
    expect(report.failedCount).toBe(0);
  });
});
