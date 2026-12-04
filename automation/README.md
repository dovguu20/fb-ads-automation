# Meta Ads operator

This folder is the auditable control layer for the Traffic Models ad account.

## Safe defaults

- Read-only unless `apply-rules --execute` is explicitly used.
- It only sees or changes campaigns whose names begin with `EA_`.
- It never creates accounts, bypasses enforcement, or touches unrelated campaigns.
- It never raises budgets automatically.
- Budget rules fail closed if the live ad-account currency differs from `META_ACCOUNT_CURRENCY` (prepared as `USD`).
- It may automatically pause Traffic Models campaigns/ad sets when the total daily cap is reached or an ad set spends the configured threshold with zero leads.
- Low CTR and high frequency create review flags, not automatic mutations.
- Every proposal and executed change is appended to a JSONL audit log.
- A Round 08 ad is complete only after its Meta creative matches that row's
  manifest `image_hash` and exact landing URL/UTM, and the ad references that
  verified creative. Reusing C01 as a placeholder for another row is forbidden.

## Commands

```bash
python3 meta_ads.py health
python3 meta_ads.py readiness
python3 meta_ads.py capi-test          # requires META_TEST_EVENT_CODE; test event only
python3 meta_ads.py snapshot
python3 meta_ads.py review
python3 meta_ads.py apply-rules            # dry run
python3 meta_ads.py apply-rules --execute  # automatic pauses only
python3 create_paused_preview.py --creative-id C03            # dry-run plan
python3 create_paused_preview.py --creative-id C03 --execute  # fully PAUSED only
```

`--creative-id` is mandatory. Do not bypass this control with a raw `POST /ads`
or `copies` request: those routes can attach an existing but wrong creative and
do not prove that the media or URL/UTM belongs to the target manifest row.

The live Meta Graph API version is required through `META_API_VERSION`; there is no hard-coded version that can silently become stale. The prepared portfolio cap is USD 45 (15 campaigns × USD 3) and is valid only for a USD ad account. It must be reconciled with the live account before the execution timer is ever enabled.

Validate the complete Round 08 package without calling Meta:

```bash
python3 validate_launch.py
```

For a fast, one-command local preflight plus a visual C01–C15 review sheet:

```bash
python3 round08_preflight.py
```

This writes `round08-review.html` in this folder, with each distinct PNG,
campaign/ad-set/ad name, manifest image hash, and exact URL/UTM on one page.
It performs the full manifest validation first. It does **not** contact Meta,
create objects, publish changes, or activate delivery. Before any separately
approved publication, Ads Manager's Review must show exactly 15 campaigns,
15 ad sets, and 15 ads, all OFF, with the matching creative and URL for each
row. The local sheet cannot prove that unpublished drafts exist in Meta.

`readiness` is read-only and verifies the exact ad account, Page, USD currency,
Pixel association, and current `EA_` campaign count. `capi-test` sends one Meta
**test** Lead and refuses to run without a Test Events code. Neither command
creates a campaign or changes delivery.

## Facebook token lifecycle

`meta_token_manager.py` deliberately does not call the Threads-only
`th_refresh_token` flow. It reads the Facebook user token from the protected
runtime environment, checks it with Meta's token debugger, stores only
non-secret validity/expiry metadata in SQLite, and can notify the owner when
the remaining lifetime crosses 7, 3, or 1 day. The token itself is never stored
in SQLite or written to logs.

```bash
python3 meta_token_manager.py check
python3 meta_token_manager.py check --notify
```

Without a Business Portfolio/System User, renewal still requires a fresh user
authorization. The manager fails closed and warns before expiry; it never
pretends that Facebook user tokens support the Threads refresh endpoint. The
daily systemd timer is installed disabled until a valid long-lived token and
alert destination have been verified.

On the operator Mac, the combined check validates the Round 08 package first,
loads the token from macOS Keychain without printing it, and then performs only
read operations against Meta:

```bash
./prelaunch_readiness.sh
```

After exporting `META_TEST_EVENT_CODE`, append `--capi-test` to send one
test-only `Lead` event. This still never creates a campaign.

## Telegram statistics bot

`stats_bot.py` is separate from the lead-notification bot. It sends a compact
three-day Meta + site-lead report, marks weak raw results, and can pause one
Europe Agency campaign only after an allowed user presses a second confirmation
button.

It does not delete campaigns, change budgets, or pause anything automatically.
Before a pause it re-reads the campaign from Meta and verifies both the ad
account ID and the `EA_` namespace. Every confirmed pause is written to the same
JSONL audit log as the operator.

```bash
python3 stats_bot.py report --days 3
python3 stats_bot.py serve --days 3
```

For quality feedback, send one batch message instead of clicking through every
lead:

```text
/feedback
За 3 дні: 12 заявок, 8 відповіли, 5 продовжили після пояснення, 3 підходять.
C04 слабкі, C11 найкращі. Причина відмов — ...
```

The summary is stored in `data/quality-feedback.jsonl`.
`TELEGRAM_STATS_ALLOWED_USER_IDS` must contain numeric Telegram user IDs, not
usernames. `LEADS_ADMIN_URL` and `LEADS_ADMIN_API_KEY` are optional; until both
are configured, the report uses Meta Lead events as its lead count. The supplied
systemd units run the bot continuously and send a
three-day report daily at 10:00 Europe/Warsaw. They are installed but not
enabled until all live credentials are configured.

## Durable lead delivery retry

The public Site writes each lead and its Telegram, Google Sheets, and CAPI jobs
to D1 before responding. `process_deliveries.py` calls the protected internal
delivery endpoint every minute so temporary provider failures are retried.

Set `LEADS_DELIVERY_URL=https://models.voltquay.com` and
`LEADS_DELIVERY_API_KEY` in the protected VPS environment. Enable
`traffic-models-delivery-pump.timer` only after the Site has the matching
`DELIVERY_API_KEY`. This pump never creates or changes Meta campaigns.
