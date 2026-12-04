# Morning actions — minimum owner work

Everything below is an account-owner or identity step. Site code, deployment, legal pages and no-spend technical fixes are already done.

## 1. Meta security — check only

The previously seen red security banner is not present in the latest live Ads Manager check. Do not repeat authentication unless Meta shows it again. Do not publish, activate, reset or delete any drafts.

Current visible state: two separate user drafts at USD 25/day and `EA_UA_C01_R08` PAUSED. Eight unpublished draft changes remain untouched.

## 2. Google Sheets owner — one decision

Tell Codex which Google account should own sensitive lead data. Codex can then prepare the Sheet and Apps Script, but Google login/authorization must be approved by the owner at the moment it is requested.

Expected result after setup: `/api/health` with the private service key reports `google_sheets: true`; one synthetic lead is visible in D1, Telegram and the Sheet.

## 3. Meta developer app — legitimate route only

The app is still in Development mode and its review request is not submitted. Meta creative creation through the API fails with subcode `1885183` until the app is public.

Choose one route:

- **Automation route:** complete business verification using real, matching legal documents; then submit the required permissions for app review and switch the app to Live.
- **Temporary manual route:** build the first ad in Ads Manager while the app remains in Development mode. Keep campaign, ad set and ad PAUSED.

Do not enter a made-up legal company name, address, phone number or document.

## 4. One controlled preview

Only after the required Meta owner steps:

- campaign: `EA_UA_C01_R08` — PAUSED;
- ad set: `EA_UA_C01_MANUAL` — PAUSED, USD 3/day, Ukraine, Instagram Stories/Reels, Employment;
- create one C01 creative and one ad — PAUSED;
- verify `TechnoBlog574`, landing URL + UTM, Pixel `3987509884878976`, media and zero spend;
- do not activate anything until separate owner approval.

## Already completed

- `models.voltquay.com` production Site version 14 is live;
- privacy, terms and data-deletion pages are public and crawler-accessible;
- explicit 18+/privacy consent is required on all funnel forms;
- public health details are no longer exposed;
- stuck delivery tasks recover automatically;
- successful Telegram recipients are checkpointed individually, preventing known partial-retry duplicates;
- Google Sheets formula injection and deletion-race protections are implemented;
- no campaign, ad set or ad was activated; spend remains zero;
- eight Ads Manager drafts were not reset or deleted.
