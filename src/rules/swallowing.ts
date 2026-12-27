import { lineAt } from '../sanitize';
import type { RuleContext, RuleResult } from '../types';

const RULE_ID = 'silent-error-swallowing' as const;
const TITLE = 'Return non-2xx on processing errors so Stripe retries';
const SEVERITY = 'high' as const;

const NON_2XX_OR_THROW_RE =
  /\b(?:4\d\d|5\d\d)\b|\bthrow\b|\braise\b|HTTPException|badRequest|serverError/i;

const EXPLICIT_OR_IMPLICIT_200_JS_RE =
  /status:\s*200|status\(\s*200\s*\)|sendStatus\(\s*200\s*\)|return\s+new\s+Response\s*\(|return\s+NextResponse\.json\s*\(|res\.(?:json|send)\s*\(/;

export function checkSilentSwallowing(ctx: RuleContext): RuleResult {
  const { cleanCode, language } = ctx;

  let badLine: number | null = null;

  // Check JS/TS catch blocks individually
  const jsCatchRe = /catch\s*(?:\([^)]*\))?\s*\{([^}]*)\}/g;
  for (const match of cleanCode.matchAll(jsCatchRe)) {
    const body = match[1];
    const trimmed = body.trim();
    if (trimmed === '') {
      badLine = lineAt(cleanCode, match.index ?? 0);
      break;
    }
    if (NON_2XX_OR_THROW_RE.test(body)) continue;
    if (EXPLICIT_OR_IMPLICIT_200_JS_RE.test(body)) {
      badLine = lineAt(cleanCode, match.index ?? 0);
      break;
    }
  }

  // Check Python except blocks individually
  if (badLine === null && language === 'python') {
    const pyExceptRe = /except(?:\s+[^:]+)?:\s*\n((?:[ \t]+[^\n]*\n?)*)/g;
    for (const match of cleanCode.matchAll(pyExceptRe)) {
      const body = match[1];
      if (/^\s*pass\b/m.test(body)) {
        badLine = lineAt(cleanCode, match.index ?? 0);
        break;
      }
      if (NON_2XX_OR_THROW_RE.test(body)) continue;
      if (/\breturn\b[^\n]*(?:200|"ok"|'ok'|received|True)/i.test(body)) {
        badLine = lineAt(cleanCode, match.index ?? 0);
        break;
      }
    }
  }

  if (badLine === null) {
    return { ruleId: RULE_ID, title: TITLE, severity: SEVERITY, passed: true };
  }

  const fixSnippet =
    language === 'python'
      ? `except Exception as exc:\n    logger.exception("Webhook processing failed")\n    raise HTTPException(status_code=500, detail="retry") from exc`
      : `catch (err) {\n  console.error("Webhook processing failed", err);\n  return new Response("Webhook error", { status: 500 });\n}`;

  return {
    ruleId: RULE_ID,
    title: TITLE,
    severity: SEVERITY,
    passed: false,
    finding: {
      ruleId: RULE_ID,
      title: TITLE,
      severity: SEVERITY,
      line: badLine,
      message:
        'Errors inside catch/except are swallowed or return HTTP 200 (including default-200 Response/NextResponse). Returning 200 tells Stripe the event succeeded, so it never retries and your DB silently drifts.',
      fixSnippet,
    },
  };
}
