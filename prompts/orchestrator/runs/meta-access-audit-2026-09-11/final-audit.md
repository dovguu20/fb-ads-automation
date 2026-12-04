# Meta Ads control audit — Codex + Fable 5.1

- Date: 2026-09-11
- Scope: architecture, authentication, local automation, MCP options, launch safety, and technical readiness
- Account actions during this audit: none
- Campaign creation, activation, budget changes, or spend during this audit: none

## Executive verdict

The shortest compliant path to full owner-only control is to test Meta's hosted Ads MCP using Meta's standard OAuth route, without binding that MCP client to the custom `Models 2` application.

The current Codex configuration does not test that route. It points the official hosted MCP at `https://mcp.facebook.com/ads`, but also injects the `Models 2` App ID through `oauth.client_id`. That makes the login inherit the custom application's development/review state and the same access problems already seen with direct Graph API calls.

The recommended order is therefore:

1. Remove only the custom `oauth.client_id` override from the `meta-ads-official` MCP configuration.
2. Authenticate the official MCP through Meta OAuth inside the existing AdsPower profile.
3. Run read-only checks against the exact Page, ad account, Pixel, currency, timezone, and existing campaigns.
4. Only after those checks pass and the owner explicitly approves a preview, create one complete campaign hierarchy in `PAUSED`: campaign, ad set, creative, and ad.
5. Read every object back from Meta and prove that all four objects are still paused before considering the integration usable.

This route does not require the browser extension, a direct Facebook login in Codex's Polish-IP browser, fake company documents, or publishing the custom `Models 2` app. Meta describes the hosted MCP route as a Meta-authenticated connection that does not require developer credentials or API setup. The custom-app route remains a fallback, not the first choice.

## What Codex and Fable independently checked

- The project-local direct Graph API scripts.
- The self-hosted `byadsco/meta-ads-mcp` fork and its Europe Agency safety guard.
- The current Codex MCP configuration and authentication state.
- Site lead flow, Pixel/CAPI-related configuration, launch manifest, naming, UTM construction, and paused-preview implementation.
- Official Meta documentation for Marketing API access levels, the hosted Ads MCP, custom-app access, system users, and business verification.
- AdsPower Local API/CDP documentation and its actual role in this system.
- Local build, type-check, unit-test, and launch-manifest validation results.

## Verified local state

- `meta-ads-official` is configured but not logged in.
- It is currently bound to custom App ID `1628656675484245` (`Models 2`).
- The self-hosted byadsco MCP is installed and enabled.
- Ad account configured locally: `333990228720844`.
- Pixel configured locally: `3987509884878976`.
- Runtime Page ID configured locally: `1306928659165439`.
- A different Page ID, `61593243134082`, was previously supplied from the public `TechnoBlog574` Page URL. This mapping is not yet proven.
- The launch manifest contains 15 UA/ru creative rows, each configured for a $3/day paused test.
- Site tests passed: 3/3.
- Launch manifest validation passed: 15 rows, 15 paused objects planned, $45/day aggregate if all were eventually activated.
- byadsco MCP type-check and build passed.
- byadsco MCP tests passed: 43 files, 533 tests.

Passing tests prove the local software is internally consistent. They do not prove current Meta authorization, Page ownership, or live object-creation capability.

## Critical findings

### P0 — the official MCP is testing the wrong authentication path

`~/.codex/config.toml` includes:

```toml
[mcp_servers.meta-ads-official]
url = "https://mcp.facebook.com/ads"

[mcp_servers.meta-ads-official.oauth]
client_id = "1628656675484245"
```

The `client_id` is `Models 2`. As long as it remains there, a login test is not a clean test of Meta's hosted owner OAuth. It is the custom-developer-app route.

### P0 — Page identity is unresolved

The launcher uses Page ID `1306928659165439`, while the Page URL supplied by the owner contains `61593243134082`. Before any creative is created, a read-only API request must return the Page name, ID, tasks/permissions, and connection to the ad account. No campaign should be launched from an inferred Page mapping.

### P0 — the code does not implement the requested demographic targeting

The direct preview script sets Ukraine, disables Advantage Audience, and limits placements to Instagram Story/Reels. It does not set `age_min=18`, `age_max=30`, or `genders=[2]`.

Because the campaign is classified as `EMPLOYMENT`, Meta may restrict age and gender targeting. This must be checked against the live API/UI response. We must not silently promise a targeting configuration Meta does not accept, and we must not remove the required classification to regain restricted targeting.

### P0 — intermittent API blocking was observed

The token monitor recorded `API access blocked` with code 200 twice, with a valid check between them. The exact cause is not proven. Plausible causes include the custom app state, a mismatched App ID/App Secret pair used for token inspection, or an account/app restriction. This is why the next test must begin with read-only calls on the standard hosted MCP path.

### P1 — the byadsco safety guard cannot currently pause existing objects

The guard blocks writes to numeric object IDs unless they appear in `EA_META_ALLOWED_OBJECT_IDS`. The launcher never sets this variable. New paused objects can be created, but later pause/update commands against those IDs will be rejected until an explicit object allowlist is supplied.

### P1 — two advertised safety variables are currently dead configuration

`EA_META_CREATE_STATUS=PAUSED` and `EA_META_PORTFOLIO_DAILY_CAP_CENTS=4500` are exported by the launcher but not enforced by the guard. The guard independently requires new objects to be paused and enforces only a per-object daily cap. There is no implemented $45 portfolio-wide cap.

### P1 — audit-log integrity is insufficient

The action log contains entries whose format/timestamps do not match the writer's normal behavior, including update/delete-looking rows. Treat it as an operator note, not tamper-evident evidence. Before unattended operation, logs should be append-only and include request ID, actor, before/after status, Meta response, and a hash or external sink.

### P1 — API version and documentation drift

Project material references Graph API v22, v25, and v26. The runtime launcher currently uses v26. The integration should have one declared version, a compatibility test, and a planned upgrade window.

### P2 — stale MCP processes exist

Multiple old `dist/index.js --transport stdio` processes were observed. They were not terminated during this audit because doing so could interrupt user-owned sessions. Before live use, identify their parent sessions and close only confirmed stale instances.

## Architecture decision

### A. Immediate recommended path — official hosted Meta Ads MCP

Use for:

- reading accounts, Pages, campaigns, ad sets, ads, creatives, insights, and diagnostics;
- creating/editing campaign objects;
- pausing objects;
- generating reports;
- later, operating through the statistics bot after guardrails are proven.

Advantages:

- Meta-hosted OAuth and transport;
- no custom developer app required for the standard owner path;
- no browser extension required;
- fewer moving parts than the custom-app + Graph-token stack;
- the owner's AdsPower profile can perform the human OAuth step without exposing the Facebook password to Codex.

Unknown that must be tested rather than assumed: how long the hosted OAuth session remains usable and how refresh behaves after inactivity.

### B. Fallback — direct Graph API through `Models 2`

The local scripts already cover the core workflow. In development mode they previously created campaign, ad set, and image but failed at creative/ad creation with Meta subcode `1885183`.

For app-role-only use, switching the custom app to Live may clear that specific development-mode block without App Review or business verification. This route is still more operationally fragile because it requires custom token lifecycle handling and remains exposed to the intermittent code-200 problem.

### C. Safety wrapper — self-hosted byadsco MCP

Keep it as a controlled execution layer after the immediate access path works. It is useful for allowlists, pause-only defaults, per-object budget caps, structured tooling, and audit hooks. It does not create permissions and cannot bypass Meta access controls.

Before relying on it:

- populate an explicit allowlist from the read-back IDs of approved objects;
- implement a real portfolio-wide budget cap;
- remove or wire dead environment variables;
- make the action log append-only and verifiable;
- align the API version;
- verify pause/update behavior end to end.

### D. Durable unattended path — Business Portfolio system user

This is the documented route for a token that is not tied to an interactive user login. It is appropriate later if the user wants reliable scheduled operation without periodic human reauthorization.

It is not a prerequisite for the first owner-only test. It may require the ad account/Page/app to be correctly owned or assigned inside a Business Portfolio, and it does not remove policy or review requirements for external-client access.

### E. AdsPower Local API/CDP

AdsPower is useful only for launching the existing browser profile and completing human OAuth/manual checks through the expected profile and proxy. It is not an ad-management permission layer, does not replace Marketing API permissions, and should not be used as a stealth browser-automation workaround.

## Exact no-spend acceptance test

### Stage 0 — configuration correction

1. Back up the current Codex MCP configuration.
2. Remove only the `meta-ads-official.oauth.client_id` override.
3. Keep the official MCP URL unchanged.
4. Do not touch the byadsco configuration or saved custom token during this test.

Rollback: restore the backed-up configuration if the standard OAuth route fails.

### Stage 1 — OAuth in the expected browser profile

1. Run `codex mcp login meta-ads-official` locally.
2. Copy the authorization URL opened by the CLI without signing in through the Polish-IP browser.
3. Open that exact URL in the already-authenticated AdsPower profile.
4. Approve access only for the owner-controlled assets required by this project.
5. Confirm that the loopback redirect to `127.0.0.1` reaches the waiting Codex CLI process.

No extension is required. The CLI holds the OAuth state/PKCE verifier; the browser is only the consent surface. If the loopback redirect does not return, stop and diagnose it—do not repeat logins across different profiles/IPs.

### Stage 2 — read-only proof

The integration must read and print, without changing anything:

- authenticated user/business identity;
- accessible ad accounts and exact currency/timezone;
- Page IDs, Page names, and Page tasks;
- the exact target ad account `333990228720844`;
- Pixel/dataset `3987509884878976` and its relationship to the account;
- existing campaigns and their statuses;
- account spending limit/payment readiness where the API exposes it.

Hard gate: the Page discrepancy must be resolved here.

### Stage 3 — one complete paused preview, only after explicit owner approval

Create exactly one hierarchy:

- Campaign: `OUTCOME_LEADS`, `EMPLOYMENT`, Ukraine, `PAUSED`.
- Ad set: $3/day, Pixel `Lead`, Ukraine, no Advantage Audience where Meta permits, Instagram Story/Reels placements, `PAUSED`.
- Creative: one approved Round-08 image, exact Page identity confirmed in Stage 2, approved copy, UTM-tagged landing URL.
- Ad: attached to the paused ad set and creative, `PAUSED`.

Then immediately read back:

- all four object IDs;
- configured and effective statuses;
- budget, objective, special category, targeting, placements, promoted object, Page ID, creative image, copy, URL, and UTM parameters.

Acceptance condition: every created delivery object is still `PAUSED`, spend is zero, and the owner can inspect the complete ad in Ads Manager.

### Stage 4 — persistence proof

After at least one normal restart and again after 24 hours:

- read the same paused objects;
- confirm the MCP remains authorized;
- record whether a refresh or user interaction was required.

Only this empirical check supports a claim that the hosted MCP is operationally durable.

## Launch gates after the preview

Paid launch remains prohibited until all of these are true:

- correct Page ID/name confirmed;
- ad account currency/timezone confirmed;
- payment method usable;
- Pixel browser `PageView` and `Lead` verified;
- CAPI `Lead` verified with browser/server deduplication where enabled;
- one real test lead reaches Telegram and the lead store/table exactly once;
- final landing URL and UTM mapping confirmed;
- the five-funnel routing is checked;
- the owner approves the preview and the exact activation set;
- any requested targeting that Meta disallows under `EMPLOYMENT` is revised compliantly rather than bypassed.

## What was unnecessary

- Installing a generic Chrome/AdsPower extension to give Codex ad permissions.
- Logging the Facebook account directly into Codex's Polish-IP browser.
- Spending hours publishing `Models 2` before testing the standard hosted MCP route.
- Verifying a nonexistent company with invented documents.
- Adding more Marketing API use cases merely to increase permissions.
- Treating an MCP server as if it grants access by itself.

## Consensus after debate

Codex and Fable agree on the following:

1. MCP is a transport/tool interface, not a source of permissions.
2. The existing direct Graph code proves meaningful capability but not reliable full access.
3. The official hosted MCP should be tested first through its standard Meta OAuth route.
4. The custom `Models 2` client override must be removed before that test or the test is invalid.
5. AdsPower should be used only as the expected human OAuth browser profile.
6. Business verification and custom-app publication are not the first step for owner-only hosted MCP control.
7. A system-user token is a later durability option, not a blocker for the first preview.
8. No result counts until the exact live Page/account/Pixel are read back and one complete paused hierarchy is proven.

## Sources

- Meta, Ads AI connectors announcement: https://www.facebook.com/business/news/meta-ads-ai-connectors
- Meta for Developers, Ads MCP server: https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/
- Meta Graph API access levels: https://developers.facebook.com/docs/graph-api/overview/access-levels
- Meta Marketing API system users: https://developers.facebook.com/docs/marketing-api/system-users/install-apps-and-generate-tokens
- Meta business verification: https://developers.facebook.com/docs/development/release/business-verification
- Meta Marketing API official Postman collection: https://www.postman.com/meta/facebook-marketing-api/documentation/0zr4mes/facebook-marketing-api-mapi
- AdsPower Local API, open browser: https://localapi-doc-en.adspower.com/docs/Open-Browser-V2
- AdsPower Playwright/CDP example: https://localapi-doc-en.adspower.com/docs/K4IsTq
- Codex MCP authentication documentation: https://learn.chatgpt.com/docs/extend/mcp?surface=cli
- byadsco/meta-ads-mcp: https://github.com/byadsco/meta-ads-mcp
- Meta Python Business SDK: https://github.com/facebook/facebook-python-business-sdk

