# Stripe Webhook Lint

Live app: [https://stripe-webhook-lint.sahilswain112.workers.dev/](https://stripe-webhook-lint.sahilswain112.workers.dev/)

Stripe Webhook Lint is a 100% browser-side static auditor for Stripe webhook handlers. It runs entirely in your browser with zero backend, no LLM calls, and zero network requests. All checks are deterministic, and reports can be copied/exported as Markdown.

## Rules

| Rule | Severity | What it catches |
| --- | --- | --- |
| `missing-signature-verification` | critical | Missing raw-body Stripe signature verification (`constructEvent` / `construct_event`), or passing parsed JSON into it. |
| `hardcoded-webhook-secret` | critical | Hardcoded `whsec_...` signing secrets committed in source instead of loaded from environment variables. |
| `missing-idempotency` | high | No deduplication by Stripe `event.id`, allowing retries to double-grant credits or duplicate rows. |
| `missing-lifecycle-events` | high | Handlers that grant access but never handle cancellation/revocation lifecycle events such as `customer.subscription.deleted` or `invoice.payment_failed`. |
| `silent-error-swallowing` | high | Empty `catch`/`except` blocks or handlers that return HTTP 200 on processing errors, preventing Stripe retries. |
| `missing-order-guard` | medium | No `event.created` ordering guard or canonical subscription re-fetch, allowing stale events to overwrite newer state. |
| `email-entitlement-lookup` | medium | Entitlement lookups matched by customer email instead of immutable Stripe customer IDs. |

## Limitations

This is single-file static analysis, not cross-file AST or runtime verification. It cannot follow helper functions across files, inspect runtime state, or prove that a handler is correct in production. For live Stripe-to-DB reconciliation, see [LedgerGuard](https://github.com/Sahil049SW/ledgerguard).

## Silent Failure Audit

The $149 Silent Failure Audit is a read-only diagnostic of live Stripe-to-database billing mismatches. You get a 48-hour async written report. There are no calls and no production writes. Implementation PRs are not included; they are an optional paid follow-up.

- Audit details: [https://sahil-portfolio-14d.pages.dev/#silent-failure-audit](https://sahil-portfolio-14d.pages.dev/#silent-failure-audit)
- $149 audit checkout: [https://wise.com/pay/r/13sEZQwK3deKoxU](https://wise.com/pay/r/13sEZQwK3deKoxU)

After paying, email a read-only GitHub repo link and Stripe read-only access (plus an optional scrubbed non-PII status CSV) to swainsahil079@gmail.com to start the 48-hour clock.

## Local Development

```bash
npm install
npm test
npm run dev
npm run build
```
