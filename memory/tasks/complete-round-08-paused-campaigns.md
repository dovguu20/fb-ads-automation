---
title: Complete and Verify the Round 08 Paused Campaign Set
type: task
status: active
current_step: 1
started: 2026-09-10
project: traffic-models
permalink: traffic-models/tasks/complete-round-08-paused-campaigns
---

# Complete and Verify the Round 08 Paused Campaign Set

- [description] Reconcile Meta Ads Manager with the 15-row Round 08 manifest, then finish and verify exactly one campaign, ad set, and ad per distinct creative while every object remains paused.
- [status] active
- [steps] 1. Re-read live Ads Manager state because the dated repository status and later browser work are not a final account snapshot.
- [steps] 2. Compare C01-C15 against `automation/launch-round-08.csv`, including unique creative path/hash, names, destination URL/UTM, budget, geography, placements, Page identity, Pixel, and lead objective.
- [steps] 3. Correct only confirmed project objects, keep all objects paused, and comply with the applicable Meta advertising classification and targeting rules.
- [steps] 4. Hand any identity, business-verification, authentication, or legal-document step to the owner; never store those values or documents in project memory.
- [steps] 5. Present final paused previews and obtain separate explicit approval before publishing, activation, or spend.
- [current_step] 1
- [context] The canonical local manifest contains 15 distinct creative rows in `PAUSED` status. Dated files from 2026-09-11 still report one control campaign/ad set and zero ads, while the last session cursor was inside the Ads Manager ad editor. That cursor is not proof that all 15 objects exist or match, so live reconciliation is mandatory before any completion claim.
- [blockers] Any Meta identity or business-verification prompt requires the owner to complete it interactively.
- [blockers] External Meta state is time-sensitive and has not been revalidated as part of this local memory bootstrap.