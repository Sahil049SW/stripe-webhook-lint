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

## Billing Bug Fix

If this linter flags something in your handler, or you suspect a silent billing failure, I'll find and fix up to 3 billing or webhook bugs and deliver them as a pull request with tests within 5 days. $249 flat, paid after you merge.

- Details: https://sahil-portfolio-14d.pages.dev/#silent-failure-audit
- Start: email swainsahil079@gmail.com with your repo link

## Local Development

```bash
npm install
npm test
npm run dev
npm run build
```
