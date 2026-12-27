import type { Language } from './types';

export function detectLanguage(code: string): Language {
  const pySignals = [
    /^\s*def\s+\w+\s*\(/m,
    /^\s*async\s+def\s+\w+\s*\(/m,
    /^\s*from\s+\w+(\.\w+)*\s+import\s+/m,
    /stripe\.Webhook\.construct_event/,
    /@app\.(post|route)\(/,
    /@router\.post\(/,
  ];

  const jsSignals = [
    /\b(const|let|var)\s+\w+\s*=/,
    /\bexport\s+(async\s+)?function\b/,
    /=>/,
    /stripe\.webhooks\.constructEvent(Async)?/,
    /NextResponse|NextRequest|Deno\.serve|express\(/,
  ];

  const pyScore = pySignals.reduce((acc, re) => acc + (re.test(code) ? 1 : 0), 0);
  const jsScore = jsSignals.reduce((acc, re) => acc + (re.test(code) ? 1 : 0), 0);

  if (pyScore === 0 && jsScore === 0) return 'unknown';
  return pyScore > jsScore ? 'python' : 'javascript';
}
