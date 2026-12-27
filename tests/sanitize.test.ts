import { describe, it, expect } from 'vitest';
import { stripComments, stripLogLines, lineAt } from '../src/sanitize';

describe('sanitize helpers', () => {
  it('strips JS single-line and block comments while preserving line count and URLs', () => {
    const src = [
      'const url = "https://example.com"; // TODO: event.id',
      '/* block',
      '   customer.subscription.deleted */',
      'const ok = true;',
    ].join('\n');
    const cleaned = stripComments(src, 'javascript');
    expect(cleaned.split('\n').length).toBe(4);
    expect(cleaned).toContain('https://example.com');
    expect(cleaned).not.toContain('event.id');
    expect(cleaned).not.toContain('customer.subscription.deleted');
  });

  it('strips Python # comments without breaking strings', () => {
    const src = 's = "#notacomment"\n# TODO: check event["id"]\nx = 1';
    const cleaned = stripComments(src, 'python');
    expect(cleaned.split('\n').length).toBe(3);
    expect(cleaned).toContain('#notacomment');
    expect(cleaned).not.toContain('event["id"]');
  });

  it('strips pure console/logger lines while keeping real DB calls', () => {
    const src = 'console.log("processing", event.id);\nawait db.insert(event.id);';
    const stripped = stripLogLines(src);
    expect(stripped).not.toContain('console.log');
    expect(stripped).toContain('db.insert(event.id)');
  });

  it('computes accurate 1-based line numbers from match index', () => {
    const src = 'line1\nline2\nline3';
    expect(lineAt(src, 0)).toBe(1);
    expect(lineAt(src, 6)).toBe(2);
    expect(lineAt(src, 12)).toBe(3);
  });
});
