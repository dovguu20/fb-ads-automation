# Traffic Models — current status

Updated: 2026-09-11.

## Ready without owner input

- Public lead site and API are running at `models.voltquay.com` with HTTPS.
- Production Site version 14 is deployed from commit `9e338297301258a5a135a071e348083ffa810b12`.
- Sites D1 is the production source of truth. Lead storage has indexes, status workflow, duplicate protection, hashed-IP rate limiting, and 18+ validation.
- Country allowlist includes the planned European markets and rejects Russia and Belarus.
- Form payload supports both `camelCase` browser fields and `snake_case` API fields.
- Admin list/status endpoints are protected by a generated bearer key stored in Sites secrets and on the VPS.
- Telegram lead notification to both owner accounts is configured and verified.
- Browser Meta Pixel `3987509884878976` and browser `Lead` event were verified.
- Server Conversions API is live with browser/server `event_id` deduplication and production test mode disabled.
- Telegram, Meta CAPI and the optional Google Sheets mirror use independent D1 outbox tasks with bounded retries.
- Every active funnel now requires an explicit 18+/privacy checkbox and exposes privacy, terms, and data-deletion links.
- Public health checks expose only `{ "ok": true }`; detailed integration state requires a service bearer key.
- Lead deletion removes D1 data and the configured Sheets mirror. The Apps Script keeps only a one-way deletion marker so delayed delivery cannot recreate deleted PII.
- Telegram delivery checkpoints each successful recipient, so a later recipient failure does not resend the same lead to earlier recipients.
- HSTS, clickjacking, MIME-sniffing, referrer and browser-permission headers are active on the public domain.
- The VPS delivery pump is enabled every minute. It only drains retryable delivery tasks and cannot change Meta campaigns.
- Self-hosted `byadsco/meta-ads-mcp` plus the independent read/review operator are installed with account, PAUSED, activation, deletion and per-object budget guards.
- The VPS has the validated Round 08 launch package (15 PAUSED rows, USD 3 each, USD 45/day cap) and the current ad-account/Pixel identifiers. Page identity still needs a final preview-level confirmation.
- Facebook token lifecycle monitoring is enabled daily. It stores expiry metadata, never the token, in SQLite and alerts before expiry.
- Fifteen approved Round 08 assets and a fail-closed PAUSED-only launch manifest are ready at USD 3/day each, USD 45/day total.
- Payment method was confirmed working by the owner.

## Intentionally not done

- One control campaign and one ad set (`EA_UA_C01_R08`) exist in PAUSED status
  at USD 3/day. No ad exists yet because Meta blocks creative creation while
  the `Models 2` developer app remains in Development mode.
- Ads Manager currently has eight unrelated/unpublished drafts; they were deliberately left untouched.
- Google Sheets is not yet connected. Leads persist in D1 and are delivered to Telegram/Meta CAPI, but no Sheet mirror exists until the owner authorizes a Google account.
- The Meta app review request is not submitted and company verification is incomplete. The previously seen Ads Manager security banner is not visible in the latest live check; complete authentication only if it reappears.
- Meta review and statistics timers that could act on campaigns remain disabled.
- No ad spend has started.
- No unapproved outreach or lead messaging.
- The legacy private FastAPI/SQLite service remains a cold fallback only; production traffic does not reach it.

## Owner session when back

1. Choose which Google account must own the lead Sheet; then authorize the supplied Apps Script deployment.
2. Complete legitimate Meta business verification with matching legal documents, or use Ads Manager manually while the developer app stays in Development mode.
3. After the app is Live, finish one C01 creative/ad preview in PAUSED status and verify Page identity, destination, UTM and Pixel.
4. If the red Ads Manager security banner reappears, complete its authentication on the trusted owner device.
5. Separately approve any first paid launch. Nothing is authorized to become active automatically.
