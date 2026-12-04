# Fast launch checklist

## Current status — 2026-09-11

- [x] Five approved dark funnels are built; light versions remain in reserve.
- [x] Europe Agency offer and privacy page are applied.
- [x] Telegram delivery to both owner accounts is configured and verified.
- [x] `models.voltquay.com` DNS and HTTPS are active.
- [x] Site version 14 is live with explicit consent, legal links, deletion handling, recovery for stuck delivery tasks, recipient-level Telegram checkpoints and security headers.
- [x] All five funnel routes and a custom-domain test lead are verified.
- [x] Owner approved public access; anonymous route and lead tests passed.
- [x] Meta Pixel is connected and the browser Lead event is verified.
- [x] Fifteen final Round 08 creatives are approved and validated at 941×1672.
- [x] Initial structure is approved: 15 Ukraine campaigns at USD 3/day each, one creative per campaign.
- [x] A PAUSED-only Round 08 manifest is prepared.
- [x] One control campaign and ad set (`EA_UA_C01_R08`) were created PAUSED at
  USD 3/day; Advantage Audience and ad-set budget sharing are disabled.
- [ ] Publish the `Models 2` developer app to Live, then create the C01 creative
  and ad in PAUSED status. Development mode currently returns Meta subcode
  `1885183` at the creative step.
- [x] Round 08 assets, manifest, validator and read-only Meta operator are staged on the VPS; Meta review/statistics mutation timers remain disabled.
- [x] D1 delivery retry pump is enabled every minute and verified; it cannot modify campaigns.
- [x] Facebook-specific token monitor is enabled daily: expiry metadata only in SQLite, 7/3/1-day alerts, fail-closed checks.
- [x] Payment method works (confirmed by the owner on 2026-09-10).
- [x] Meta Marketing API authorization renewed through Models 2; 60-day user token verified with `ads_read`, `ads_management` and Page permissions.
- [ ] Finalize Page identity. The token sees `TechnoBlog574` as API Page ID `1306928659165439`, but the current tools cannot prove tasks or map it conclusively to profile URL ID `61593243134082`; verify through the final PAUSED preview.
- [x] Live access to ad account `333990228720844` and Pixel `3987509884878976` verified with `ads_read` and `ads_management`.
- [x] Fresh token added to the public site runtime and protected VPS configuration; server-side test Lead accepted by Meta (`events_received: 1`).
- [x] The previously seen Ads Manager security banner is absent in the latest live check. Re-authenticate only if it reappears.
- [ ] Connect an owner-approved Google Sheet. Production currently reports the integration as not configured.
- [ ] Submit legitimate business verification and app review, then move `Models 2` to Live. Do not upload invented documents or mismatched company data.
- [ ] Create exactly one complete C01 creative/ad in PAUSED status and verify it in Ads Manager. Current live structure has 0 ads and 0 ad creatives.
- [ ] Exact paused campaign preview and final paid launch are approved.

## Owner facts — one message

- Final brand name.
- Exact duties, monthly content-plan workload, and any format restrictions.
- Platform(s) used and any material conditions a candidate must know.
- Compensation formula/range, currency, payout frequency, and guarantee if any.
- Telegram recipient and desired response-time promise.
- Legal/data-controller name, country, privacy contact, and retention period.
- First country/language priority.
- Creative assets with advertising rights, or approval to generate typography-led creatives without UGC.

## Access — interactive, never paste passwords

- Telegram bot + destination chat.
- Meta Business Portfolio.
- Facebook Page (Instagram account optional).
- Ad account and dataset/pixel.
- Required Meta permissions through the official account connection.

## Final gates

1. Replace draft brand and offer copy in every language.
2. Verify the privacy page and lead-retention rule.
3. Send a synthetic lead and confirm Telegram receipt.
4. Verify browser and server Lead events with a test event.
5. Review whether Meta's Employment Special Ad Category applies in the live account.
6. Connect the approved domain and HTTPS.
7. Show the exact 15 campaigns, creatives, geography, exclusions, USD 3/day per campaign and USD 45/day portfolio cap.
8. Owner confirms first paid launch.
