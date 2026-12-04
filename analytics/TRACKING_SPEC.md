# Funnel tracking contract

This contract is ready for the jointly approved landing template. No tracker is active yet.

## Browser milestones

- `PageView`: approved landing loaded.
- `ViewContent`: candidate reached the offer/details block.
- `LeadStart`: candidate first interacted with the form.
- `Lead`: server accepted and stored a valid application. Never fire on button click alone.

## Down-funnel statuses

- `contacted`: owner attempted contact in Telegram.
- `qualified`: candidate meets the agreed requirements after the conversation.
- `converted`: candidate completed the agreed onboarding outcome.
- `rejected`: candidate was ineligible or declined.

The database already supports these statuses. Only the owner-side workflow will decide them; the system does not invent qualification.

## Attribution fields already accepted by the API

- `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, `utm_term`
- `fbclid`
- `landing_variant`
- language and country

The browser form may send equivalent camelCase names. Raw IP addresses are not stored; rate limiting uses a salted hash when configured.

## Meta event rule

Browser and server events must share the lead UUID as `event_id` for deduplication. Server-side Meta delivery is off unless the candidate gives analytics consent and the live Pixel/Dataset credentials are configured.
