---
title: Keep Basic Memory Local and Project Scoped
type: decision
status: accepted
decided: 2026-09-12
project: traffic-models
permalink: traffic-models/decisions/local-project-memory
---

# Keep Basic Memory Local and Project Scoped

- [decision] Use exactly one local Basic Memory mapping named `traffic-models`, rooted at this project's `memory/` directory, with the general session profile.
- [rationale] The workspace root spans documents and two independent nested Git repositories, so it has no single unambiguous repository identity. Project-scoped recall prevents context from unrelated workspaces leaking into this launch workflow.
- [alternative] Reuse the global default project, map only one nested repository, or enable cloud/semantic memory.
- [consequence] Every read and write must explicitly resolve to `traffic-models`; no other Basic Memory project is searched or modified from this workspace.
- [consequence] `compact-plus` remains the sole compaction checkpoint workflow, so Basic Memory checkpoint prompting and lifecycle event capture stay disabled.
- [consequence] VPS/cloud backup and semantic embeddings remain deferred unless the owner explicitly requests them.