import type { AuditReport } from './types';

export function formatReportMarkdown(report: AuditReport): string {
  const header = `# Stripe Webhook Lint Report (${report.passedCount}/${report.totalRules} passed, ${report.language})`;

  if (report.failedCount === 0) {
    return `${header}\n- All 7 checks passed.`;
  }

  const failedLines = report.results
    .filter((result) => !result.passed && result.finding)
    .map((result) => {
      const finding = result.finding!;
      const linePart = finding.line !== null ? ` (Line ${finding.line})` : '';
      return `- [${finding.severity.toUpperCase()}] ${finding.title}${linePart}: ${finding.message}`;
    });

  return [header, ...failedLines].join('\n');
}
