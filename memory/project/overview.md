---
title: Traffic Models Project Overview
type: note
project: traffic-models
updated: 2026-09-12
permalink: traffic-models/project/overview
---

# Traffic Models Project Overview

Traffic Models is the local working set for the Europe Agency recruitment funnel: the public landing experience, durable lead capture and delivery, attribution, approved creative package, and a guarded Meta Ads launch workflow. The intended advertising output is a reviewable set of campaigns that remains paused until the owner gives a separate launch approval.

## Verified sources of truth

- `README.md` maps the major components and their responsibilities.
- `STATUS.md`, `LAUNCH_CHECKLIST.md`, and `PRELAUNCH_AUDIT_RESULT_2026-09-10.md` are dated operational snapshots; recheck live systems before relying on time-sensitive claims.
- `automation/campaign-blueprint.json` defines the launch structure and safety limits.
- `automation/launch-round-08.csv` is the canonical 15-row mapping between campaign names, ad-set names, ad names, distinct Round 08 creative files, destination URLs, budgets, and `PAUSED` status.
- `creative_prototypes/round-08/output/` contains the 15 referenced image assets; memory links to them but never copies media binaries.
- `site/` is an independent Git repository for the public funnel. At bootstrap it was clean on `main` at `9e338297301258a5a135a071e348083ffa810b12`.
- `integrations/byadsco-meta-ads-mcp/` is an independent Git repository for the guarded Meta integration. At bootstrap it was on `codex/europe-agency-safety-guard` at `8024a8e7ff07a5e23c6e9d53e9f91d0f0404d087`, with the user's existing modification to `package-lock.json` preserved.

## Durable boundaries and provenance

- The project root itself is not a Git repository; never present nested-repository state as one root history.
- Repository manifests describe intended state. Meta Ads Manager and production services are authoritative for actual current external state and must be checked live before mutations or completion claims.
- Publishing or activating paid campaigns, increasing budgets, deleting unrelated objects, or bypassing Meta policy requires explicit owner authorization and policy-compliant handling.
- Do not place secrets, access tokens, `.env` values, personal data, identity documents, databases, raw logs, archives, caches, build outputs, or media binaries in memory.
- This memory is local-only. VPS or cloud backup is a separate, explicitly authorized stage.
- Live files, current system evidence, and the newest user request always outrank this note.

## Memory map

- `project/` - overview and verified source maps.
- `decisions/` - one note per genuine durable decision.
- `tasks/` - active, blocked, or completed resumable work.
- `codex/remember/` - small durable facts that do not warrant a decision.
- `schemas/` - the pinned Basic Memory note schemas used by this project.