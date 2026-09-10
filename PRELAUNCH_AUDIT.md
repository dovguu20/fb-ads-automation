# Europe Agency pre-launch audit

Campaign creation and delivery stay outside this release. This release prepares
the acquisition stack so a launch can be reviewed before any spend begins.

## Funnel and mobile UX

- F1-B through F5-B are the active dark variants.
- Every funnel is responsive at 390 px without horizontal overflow.
- Forms return field-specific validation messages.
- Telegram usernames are normalized and deduplicated case-insensitively.

## Lead durability

- D1 is the source of truth.
- A lead and its delivery tasks are committed atomically.
- Telegram, Meta CAPI, and Google Sheets are independent retryable deliveries.
- A protected delivery endpoint lets the VPS retry interrupted work.
- Health output includes D1 readiness, backlog size, and configuration gates.

## Attribution and privacy

- FunnelView and LeadStart browser events identify the landing variant.
- Lead uses the same lead ID for browser/server deduplication.
- Meta Pixel loads only after explicit analytics consent.
- Declining analytics never prevents a lead submission.
- CAPI receives `_fbp`, `_fbc`, or an `fbclid`-derived `fbc` when available.

## Lead-quality feedback

- The Google Sheet mirror is signed, locked, and deduplicated by lead ID.
- Operators can record quality, outcome, notes, and review time.
- Reviews sync back to D1 with an HMAC signature.
- Reporting can compare CPL with verified quality and CPQL.

## Meta automation safety

- Automation is namespaced to `EA_` and the configured ad account.
- New ad objects must start paused.
- Activation, deletion, lifetime budgets, account spend-cap changes, and budgets
  above the configured cap are blocked unless explicitly approved.
- Telegram pause controls use a second confirmation and re-check ownership.

## Remaining operator gate

Google Sheets requires a one-time Apps Script deployment and its web-app URL.
Until that URL is configured, leads remain safe in D1 and the Sheets task stays
in the retry queue. This does not affect Telegram delivery.
