import { detectLanguage } from './detect';
import { stripComments } from './sanitize';
import { checkSignatureVerification } from './rules/signature';
import { checkHardcodedSecret } from './rules/secret';
import { checkIdempotency } from './rules/idempotency';
import { checkLifecycleEvents } from './rules/lifecycle';
import { checkSilentSwallowing } from './rules/swallowing';
import { checkOrderGuard } from './rules/ordering';
import { checkEntitlementLookup } from './rules/entitlement';
import type { AuditReport, RuleContext, RuleFn } from './types';

const RULES: RuleFn[] = [
  checkSignatureVerification,
  checkHardcodedSecret,
  checkIdempotency,
  checkLifecycleEvents,
  checkSilentSwallowing,
  checkOrderGuard,
  checkEntitlementLookup,
];

export function auditWebhookCode(code: string): AuditReport {
  const normalized = code.replace(/\r\n/g, '\n');
  const language = detectLanguage(normalized);
  const cleanCode = stripComments(normalized, language);
  const ctx: RuleContext = {
    code: normalized,
    cleanCode,
    lines: normalized.split('\n'),
    cleanLines: cleanCode.split('\n'),
    language,
  };

  const results = RULES.map((rule) => rule(ctx));
  const passedCount = results.filter((r) => r.passed).length;

  return {
    language: ctx.language,
    totalRules: results.length,
    passedCount,
    failedCount: results.length - passedCount,
    results,
  };
}
