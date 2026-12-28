import { auditWebhookCode } from './engine';
import { getFixSnippet } from './fixes';
import { formatReportMarkdown } from './format';
import { SAMPLE_PRESETS } from './presets/samples';
import type { AuditReport } from './types';

const inputEl = document.getElementById('code-input') as HTMLTextAreaElement;
const presetBar = document.getElementById('preset-bar') as HTMLDivElement;
const runBtn = document.getElementById('run-btn') as HTMLButtonElement;
const clearBtn = document.getElementById('clear-btn') as HTMLButtonElement;
const copyBtn = document.getElementById('copy-btn') as HTMLButtonElement;
const langLabel = document.getElementById('lang-label') as HTMLSpanElement;
const scorePill = document.getElementById('score-pill') as HTMLSpanElement;
const reportRoot = document.getElementById('report-root') as HTMLDivElement;

let latestReport: AuditReport | null = null;
let copyResetTimer: number | undefined;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderAudit(): void {
  const code = inputEl.value;
  reportRoot.replaceChildren();

  if (!code.trim()) {
    latestReport = null;
    langLabel.textContent = '';
    scorePill.textContent = 'Paste code to audit';
    scorePill.style.color = '';
    copyBtn.disabled = true;
    reportRoot.appendChild(
      el('p', 'rule-msg', 'Paste a Stripe webhook handler or pick a preset on the left.')
    );
    return;
  }

  const report = auditWebhookCode(code);
  latestReport = report;
  copyBtn.disabled = false;
  langLabel.textContent = `Detected: ${report.language}`;
  scorePill.textContent = `${report.passedCount} / ${report.totalRules} Passed`;
  scorePill.style.color = report.failedCount === 0 ? '#86efac' : '#fca5a5';

  // Failed rules first, then passed rules
  const ordered = [
    ...report.results.filter((r) => !r.passed),
    ...report.results.filter((r) => r.passed),
  ];

  for (const r of ordered) {
    if (r.passed) {
      const card = el('div', 'rule-card pass');
      const top = el('div', 'rule-top');
      top.appendChild(el('span', 'badge badge-pass', 'PASS'));
      top.appendChild(el('span', 'rule-name', r.title));
      card.appendChild(top);
      reportRoot.appendChild(card);
      continue;
    }

    const card = el('div', 'rule-card');
    const top = el('div', 'rule-top');
    top.appendChild(el('span', `badge badge-${r.severity}`, r.severity));
    top.appendChild(el('span', 'rule-name', r.title));
    if (r.finding?.line) {
      top.appendChild(el('span', 'line-tag', `Line ${r.finding.line}`));
    }
    card.appendChild(top);

    if (r.finding) {
      card.appendChild(el('p', 'rule-msg', r.finding.message));
      const fixCode = r.finding.fixSnippet ?? getFixSnippet(r.ruleId, report.language)?.code;
      if (fixCode) {
        const details = el('details', 'fix-details');
        details.appendChild(el('summary', undefined, 'Suggested fix'));
        const pre = el('pre');
        pre.appendChild(el('code', undefined, fixCode));
        details.appendChild(pre);
        const copyFixBtn = el('button', 'copy-fix-btn', 'Copy fix');
        copyFixBtn.type = 'button';
        let copyFixResetTimer: number | undefined;
        copyFixBtn.addEventListener('click', async () => {
          let label = 'Copied';
          try {
            await navigator.clipboard.writeText(fixCode);
          } catch {
            label = 'Copy failed';
          }
          copyFixBtn.textContent = label;
          window.clearTimeout(copyFixResetTimer);
          copyFixResetTimer = window.setTimeout(() => {
            copyFixBtn.textContent = 'Copy fix';
          }, 1500);
        });
        details.appendChild(copyFixBtn);
        card.appendChild(details);
      }
    }

    reportRoot.appendChild(card);
  }
}

for (const preset of SAMPLE_PRESETS) {
  const btn = el('button', 'preset-btn', preset.label);
  btn.type = 'button';
  btn.addEventListener('click', () => {
    inputEl.value = preset.code;
    renderAudit();
  });
  presetBar.appendChild(btn);
}

runBtn.addEventListener('click', renderAudit);
clearBtn.addEventListener('click', () => {
  inputEl.value = '';
  renderAudit();
});
copyBtn.addEventListener('click', async () => {
  if (!latestReport) return;
  try {
    await navigator.clipboard.writeText(formatReportMarkdown(latestReport));
    copyBtn.textContent = 'Copied';
    window.clearTimeout(copyResetTimer);
    copyResetTimer = window.setTimeout(() => {
      copyBtn.textContent = 'Copy Markdown';
    }, 1500);
  } catch {
    window.clearTimeout(copyResetTimer);
    copyBtn.textContent = 'Copy Markdown';
  }
});

let timer: number | undefined;
inputEl.addEventListener('input', () => {
  window.clearTimeout(timer);
  timer = window.setTimeout(renderAudit, 180);
});

// Load the first realistic broken preset on open so visitors see instant value
inputEl.value = SAMPLE_PRESETS[0].code;
renderAudit();
