---
title: Consent-gated Meta Lead measurement in live funnels
type: decision
permalink: traffic-models/decisions/consent-gated-meta-lead-measurement-in-live-funnels
status: superseded
decided: '2026-09-15'
project: traffic-models
tags:
- meta
- leads
- consent
---

# Consent-gated Meta Lead measurement in live funnels

A lead reached the site's database and Telegram but did not appear in Meta. Live D1 attribution was present; the lead had no analytics permission, so the intake route correctly created no Meta CAPI delivery task. The popup had already been removed, leaving the analytics choice only on /privacy rather than at the active forms.

## Observations

- [decision] Keep application-processing consent required and Meta measurement permission separate, optional, and off by default in every active F1-F5 form. Do not resend earlier no-consent leads to Meta.
- [rationale] An applicant must be able to submit without Meta tracking, while an informed opt-in must be available at the point of submission. Campaign, creative, and funnel attribution remain in D1 independently of Meta.
- [alternative] Automatic Pixel/CAPI tracking was rejected because it conflicts with the site's consent contract. A privacy-page-only control was rejected as too hidden. Making measurement permission mandatory was rejected because it would block ordinary applications.
- [consequence] An opt-in unique lead now queues CAPI and browser Pixel Lead under the same event ID; a duplicate application no longer fires a new browser Lead. A decline still delivers the application internally without Meta events.
- [verification] Nested site/main commit eb64c34248734d654fda566882e3ee4333991322 was pushed and deployed as Sites version 16 on 2026-09-15. The custom-domain health endpoint returned HTTP 200; 10/10 local tests, TypeScript check, and production build passed. Browser and server Pixel IDs match in hosted configuration. A new real opted-in event has not yet been observed end-to-end in Meta; check its delivery task and Events Manager before claiming Ads Manager attribution.
- [affects] site/components/AnalyticsOptIn.tsx; site/components/FunnelOne.tsx; FunnelQuiz.tsx; FunnelPreview.tsx; FunnelPriority.tsx; FunnelApplyFirst.tsx; site/lib/analytics-consent.ts; site/lib/delivery.ts; site/app/privacy/page.tsx.

## Relations

- affects [[Traffic Models Project Overview]]
- superseded_by [[UA server-only Meta Lead measurement with transparent notice]]
