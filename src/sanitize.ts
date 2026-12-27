import type { Language } from './types';

/**
 * Replaces comments with spaces while preserving every newline so line numbers
 * in regex matches remain 100% identical to the original source.
 */
export function stripComments(code: string, language: Language): string {
  const out: string[] = [];
  let i = 0;
  const n = code.length;

  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];

    // Preserve string literals so comment markers inside strings (e.g. URLs) stay intact
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      out.push(ch);
      i++;
      while (i < n) {
        const c = code[i];
        out.push(c);
        i++;
        if (c === '\\' && i < n) {
          out.push(code[i]);
          i++;
          continue;
        }
        if (c === quote) break;
      }
      continue;
    }

    // JS/TS single-line comment // ...
    if (language !== 'python' && ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') {
        out.push(' ');
        i++;
      }
      continue;
    }

    // JS/TS block comment /* ... */
    if (language !== 'python' && ch === '/' && next === '*') {
      out.push(' ', ' ');
      i += 2;
      while (i < n) {
        if (code[i] === '*' && code[i + 1] === '/') {
          out.push(' ', ' ');
          i += 2;
          break;
        }
        out.push(code[i] === '\n' ? '\n' : ' ');
        i++;
      }
      continue;
    }

    // Python # ... comment
    if (language === 'python' && ch === '#') {
      while (i < n && code[i] !== '\n') {
        out.push(' ');
        i++;
      }
      continue;
    }

    out.push(ch);
    i++;
  }

  return out.join('');
}

/**
 * Strips pure logging lines (console.*, logger.*, print() so logging event.id
 * or event.created does not falsely satisfy idempotency or ordering rules.
 */
export function stripLogLines(code: string): string {
  return code
    .split('\n')
    .map((line) =>
      /^\s*(?:console\.(?:log|info|debug|warn|error)|logger\.(?:info|debug|warning|warn|error|exception)|logging\.(?:info|debug|warning|error)|print)\s*\(/.test(
        line
      )
        ? ''
        : line
    )
    .join('\n');
}

/**
 * Converts a 0-based string index into a 1-based line number.
 */
export function lineAt(code: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < code.length; i++) {
    if (code[i] === '\n') line++;
  }
  return line;
}
