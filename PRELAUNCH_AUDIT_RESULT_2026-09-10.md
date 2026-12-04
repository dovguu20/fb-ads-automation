# Europe Agency prelaunch audit result

Status: **technical conditional go**. No Meta campaign, ad set or ad was created,
activated, paused or deleted during the audit, and no spend started.

## 1. Funnel and mobile UX

- F1-B through F5-B render at 390x844 without horizontal overflow.
- Form validation now identifies the exact invalid field.
- Telegram usernames are normalized and deduplicated case-insensitively.
- Analytics consent is non-blocking: denying it never blocks a lead submission.
- The Pixel loads only after analytics consent.
- FunnelView and LeadStart events identify the funnel before Lead.

## 2. Durable lead capture

- Sites D1 is the production source of truth.
- Lead and delivery jobs are inserted atomically.
- Telegram, CAPI and Google Sheets are independent outbox jobs.
- Provider failures have timeouts, retry with backoff, terminal dead state and
  protected manual retry endpoints.
- Missing IP salt fails closed and production health exposes all required gates.

## 3. Telegram and Google Sheets

- Telegram delivery to the configured owner chats is live.
- A VPS timer drains retryable delivery jobs every minute.
- Google Sheets integration is implemented as a signed, locked, deduplicated
  Apps Script mirror with quality/outcome/notes fields and review sync to D1.
- Remaining manual action: sign in to Google once, create the owner sheet,
  deploy the Apps Script web app and save its URL in Sites.

## 4. Meta Pixel, CAPI and attribution

- Browser Pixel and server CAPI use the same Lead ID for deduplication.
- `_fbp`, `_fbc` and `fbclid`-derived `fbc` are supported.
- UTM, geo, funnel and creative identifiers survive the lead path.
- Production health reports Pixel configured, CAPI configured and test mode off.
- Pixel is attached to ad account `333990228720844` and has fired.

## 5. Meta API and MCP safety

- The official Graph API connection can read the intended ad account, Page and
  Pixel.
- The self-hosted byadsco MCP is pinned behind a central request guard.
- Wrong-account writes, unapproved object writes, activation, deletion,
  DELETED/ARCHIVED status, lifetime budgets, spend-cap changes, budget
  schedules and per-object daily budget above USD 3 are rejected.
- New campaigns, ad sets and ads must be created PAUSED.
- Meta's own throttle and abuse signals open a circuit breaker instead of
  repeatedly calling the API.
- Safety changes are committed on branch
  `codex/europe-agency-safety-guard`, commit `8024a8e`.

## 6. VPS and operations

- Delivery-pump timer: enabled and active every minute.
- Meta token monitor: enabled and active daily; expiry metadata only is stored.
- Meta campaign review timer: disabled.
- Statistics report timer: disabled until its separate Telegram bot is supplied.
- Systemd units use a non-login service user, strict filesystem protection and
  no unnecessary write access for the delivery pump.
- The legacy private FastAPI/SQLite service remains a cold fallback only and is
  not on the production lead path.

## 7. Verification evidence

- Site: 3 tests passed; lint passed; production build passed.
- Automation: 28 tests passed; shell syntax checks passed.
- MCP: 43 test files and 533 tests passed; TypeScript typecheck and build passed.
- Production health: D1 ready, zero pending deliveries, rate limit/admin/delivery
  keys configured, Telegram and CAPI configured, test mode off.
- Launch manifest: 15 rows, all PAUSED, USD 3/day each, USD 45/day total,
  all 15 assets 941x1672.
- Live Meta readiness: Page identity preview accepted and Pixel attached.
- Post-audit control preview: one C01 campaign and one ad set exist PAUSED at
  USD 3/day with Advantage Audience and budget sharing disabled. Creative/ad
  creation is blocked until the `Models 2` app is switched from Development to
  Live; no delivery or spend has started.

## Remaining launch gates

1. Decide and configure the correct Meta employment-ad classification in the
   live campaign setup; do not attempt to bypass Meta targeting restrictions.
2. Show the exact 15 PAUSED campaign previews and obtain owner approval.
3. Confirm the first real browser + server Lead pair is deduplicated in Events
   Manager.
4. Optional but recommended: finish the Google Sheets one-time deployment.
5. Only after those gates, obtain a separate explicit approval to activate ads.

## Fable review note

Fable 5.1 completed the independent inventory and risk audit. Its second
read-only verification pass inspected the post-fix code and VPS/MCP paths but
hit the model's five-hour session limit before producing a second prose verdict.
Codex completed every listed mechanical gate and retained the partial Fable
evidence in the orchestrator run directory.
