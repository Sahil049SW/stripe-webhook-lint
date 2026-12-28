export type Language = 'javascript' | 'python' | 'unknown';

export type Severity = 'critical' | 'high' | 'medium';

export type RuleId =
  | 'missing-signature-verification'
  | 'hardcoded-webhook-secret'
  | 'missing-idempotency'
  | 'missing-lifecycle-events'
  | 'silent-error-swallowing'
  | 'missing-order-guard'
  | 'email-entitlement-lookup';

export interface Finding {
  ruleId: RuleId;
  title: string;
  severity: Severity;
  line: number | null;
  message: string;
  fixSnippet?: string;
}

export interface RuleResult {
  ruleId: RuleId;
  title: string;
  severity: Severity;
  passed: boolean;
  finding?: Finding;
}

export interface AuditReport {
  language: Language;
  totalRules: number;
  passedCount: number;
  failedCount: number;
  results: RuleResult[];
}

export interface RuleContext {
  code: string;
  cleanCode: string;
  lines: string[];
  cleanLines: string[];
  language: Language;
}

export type RuleFn = (ctx: RuleContext) => RuleResult;
