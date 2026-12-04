---
title: UA server-only Meta Lead measurement with transparent notice
type: decision
permalink: traffic-models/decisions/ua-server-only-meta-lead-measurement-with-transparent-notice
status: accepted
decided: '2026-09-15'
project: traffic-models
tags:
- meta
- leads
- privacy
---

# UA server-only Meta Lead measurement with transparent notice

The active F1–F5 forms previously required a second, optional analytics checkbox for Meta delivery. That made internal lead delivery possible without a Meta `Lead` event, which was a practical attribution gap for this Ukraine-focused launch. The owner asked to remove that extra step and make the form notice explain the processing.

## Observations

- [decision] Remove the extra analytics checkbox from active forms. A successful lead request whose trusted Cloudflare `request.cf.country` is `UA` queues a cookie-free server-side Meta CAPI `Lead` event unless the visitor explicitly opted out. Meta Pixel remains off without separate permission. The application-processing/18+ checkbox remains required.
- [rationale] The applicant can submit with no additional analytics interaction; a visible notice names Meta, the advertising event, and the opt-out path. The server does not trust the self-reported country, campaign UTM, or a country header for this rule.
- [alternative] Automatic Pixel loading was rejected because it would set tracking cookies by default. A generic “we process your data” statement was rejected as inaccurate for a Meta recipient. Blanket automatic transmission for every geography was rejected; unknown/non-UA request country fails closed.
- [consequence] `analytics_consent` remains false for the UA default route; the non-consent basis is preserved separately as `metaBasis: ua_interest` in the durable delivery-task payload. The UA default CAPI event excludes name, age, Telegram, `_fbp`, `_fbc` cookie values, and hashed lead-ID `external_id`; it can derive `fbc` only from the advertising click ID. A previous refusal blocks new Meta events. A separate grant on `/privacy` still enables Pixel and consent-based CAPI.
- [verification] Nested `site/main` commit `010cd3ab350a28ea804e69bd371c078186ee7c0a` was pushed and deployed as Sites version 17 on 2026-09-15. `npm test` passed 15/15 and `npm run build` succeeded. The live custom domain displayed the updated F1 form without the extra analytics checkbox and the updated `/privacy` page. Production env keys for Meta Pixel ID, API version, and access token are configured, but no new UA lead-to-Meta event or Ads Manager attribution was verified end to end.
- [risk] The code uses a narrowly scoped legitimate-interest assumption, not a legal determination. IP country is not residency and does not by itself settle the operator's GDPR obligations. Review the controller's actual jurisdiction and balancing assessment before treating this as full legal clearance. Meta API acceptance also does not guarantee campaign attribution.
- [affects] `site/components/FunnelOne.tsx`; `FunnelQuiz.tsx`; `FunnelPreview.tsx`; `FunnelPriority.tsx`; `FunnelApplyFirst.tsx`; `site/components/MetaMeasurementNotice.tsx`; `site/app/api/leads/route.ts`; `site/lib/delivery.ts`; `site/lib/meta-measurement.ts`; `site/app/privacy/page.tsx`.

## Relations

- supersedes [[Consent-gated Meta Lead measurement in live funnels]]
- affects [[Traffic Models Project Overview]]
