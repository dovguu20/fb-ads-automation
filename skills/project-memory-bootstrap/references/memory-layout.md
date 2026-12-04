# Minimal project memory layout

Use this reference only while creating or repairing a project memory tree.

## Overview note

`memory/project/overview.md` should contain:

- the project's purpose in one paragraph;
- verified source-of-truth paths;
- durable boundaries and provenance rules;
- the memory folder map;
- a reminder that live state outranks memory.

Do not place credentials, long transcripts, generated archives, or speculative
system descriptions in the overview.

## Decision notes

Use one file per genuine decision:

```markdown
---
title: Short Decision Title
type: decision
status: accepted
decided: YYYY-MM-DD
project: project-name
---

# Short Decision Title

- [decision] The choice.
- [rationale] Why this choice was made.
- [alternative] An important rejected option.
- [consequence] What future work must respect.
```

## Task notes

Use one file per resumable work item:

```markdown
---
title: Short Task Title
type: task
status: active
current_step: 1
started: YYYY-MM-DD
---

# Short Task Title

- [description] Concrete desired outcome.
- [status] active
- [steps] Ordered remaining work.
- [current_step] 1
- [context] Only the context needed to resume safely.
```

Mark tasks `done` only after live verification. Keep blockers factual.

## Domain source maps

Create a domain note only when it maps real sources or durable concepts. Include:

- the user-confirmed owner, author, service, or subsystem name;
- exact relative paths;
- whether the artifact is source, transcript, summary, or adaptation;
- boundaries that prevent accidental merging or attribution.

Link to large files by path instead of copying their contents.
