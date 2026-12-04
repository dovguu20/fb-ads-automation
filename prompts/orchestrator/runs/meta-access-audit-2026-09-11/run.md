# Run: Meta Ads control audit

- Date: 2026-09-11
- Status: complete
- Mode: research, architecture review, and debate only
- Spend or campaign mutation: prohibited in this run

## Goal Lock

Deliver an evidence-backed, compliant architecture that lets Codex reliably read, create, pause, and analyze ads for the user's own Meta assets with minimal manual work, without unsafe account logins, fabricated company verification, or policy/access-control evasion.

## Done means

1. Current local capabilities and gaps are verified from code/tests/runtime artifacts.
2. Official Meta and AdsPower routes are compared against self-hosted MCP and direct SDK options.
3. Fable 5.1 performs an independent research pass without product edits or account actions.
4. Codex and Fable claims are cross-examined and reconciled.
5. A final audit gives one recommended architecture, alternatives, risks, token/session strategy, and exact next steps.

## Fable 5.1 bounded use

Reason: this is a high-consequence cross-system authentication and automation decision; a missed constraint can cause account lockout, broken access, or unintended spend. Scope is limited to one independent research report and one rebuttal/cross-examination. Fable must not edit files, use credentials, access accounts, or suggest bypassing Meta policy or verification.

## Progress

- [x] Existing Graphify graph queried; it primarily covers the site/lead path and does not fully represent automation or MCP internals.
- [x] Local implementation and tests audited.
- [x] Codex official-source research completed.
- [x] Fable independent research completed.
- [x] Debate and consensus completed.
- [x] Final audit artifact written and verified.

## Current findings

- Public legal URLs and Pixel/lead instrumentation exist in the site.
- A self-hosted byadsco Meta Ads MCP fork and custom automation layer already exist locally.
- Codex and Fable agree that the standard hosted Meta Ads MCP OAuth path should be tested before continuing custom-app publication or company verification.
- The current `meta-ads-official` configuration is incorrectly bound to the `Models 2` custom App ID, so that override must be removed before the hosted-path test.
- Live account claims remain gated on read-only verification of the exact Page, ad account, Pixel, permissions, and one complete paused preview.

## Deliverable

- [Final audit and consensus](./final-audit.md)
