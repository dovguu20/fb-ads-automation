# Project memory

- Use only the `traffic-models` Basic Memory mapping declared in `.codex/basic-memory.json` for this project.
- Treat project Markdown under `memory/` as the source of truth; the Basic Memory database is only a derived local index.
- Live files, current external state, and the newest user request outrank memory notes.
- Record only durable facts, verified outcomes, resumable tasks, and meaningful decisions; do not record every message.
- Preserve source provenance and project boundaries. Treat `site/` and `integrations/byadsco-meta-ads-mcp/` as independent nested Git repositories.
- Never store credentials, access tokens, `.env` values, personal data, identity documents, raw logs, databases, or media binaries in memory.
- Do not read or write another Basic Memory project, VPS, or cloud service unless the user explicitly requests that exact scope.

# Round 08 fast path

- Start with `python3 -B automation/round08_preflight.py`. It validates the canonical 15-row manifest once and generates `automation/round08-review.html` with one visual card per distinct creative, exact names, and URL/UTM. Reuse this packet instead of rediscovering the mapping in every session.
- A local PASS proves only the files and plan. Inspect current Ads Manager drafts separately: exactly C01–C15, one campaign, one ad set, and one ad each, all OFF; reject missing, duplicate, generic, or mismatched creative/URL objects.
- Do not publish or activate automatically. Publication and activation are separate owner-gated actions; after approved publication verify all 15 campaign/ad-set/ad triples and their PAUSED status, creative image hash, and URL against the manifest before saying they are ready for activation.
- `automation/create_paused_preview.py --execute` is one-row only and must not be treated as a batch fast path while Meta API creative writes remain unverified.
