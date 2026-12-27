import { describe, it, expect } from 'vitest';
import type { AuditReport } from '../src/types';

describe('toolchain smoke test', () => {
  it('compiles and runs vitest with strict TypeScript', () => {
    const empty: AuditReport = {
      language: 'unknown',
      totalRules: 0,
      passedCount: 0,
      failedCount: 0,
      results: [],
    };
    expect(empty.totalRules).toBe(0);
  });
});
