# Artifact contracts

Use these sections as contracts, adapting detail to task risk. Avoid filler.

## Goal Lock

```markdown
# Goal Lock

Final outcome: <what the user must be able to do>
Target environment: <local/VPS/domain/app/bot/production/etc.>
Non-negotiables: <explicit user constraints>
Definition of done:
- [ ] <observable end-state evidence>

Not completion by itself: <local demo/build/report/partial stage/etc.>
Latest goal-changing instruction: <concise source from this session>
```

## Goal Context (`goal-context.md`)

Controller-owned, one page maximum, stored outside Claude's writable implementation checkout and passed via `--goal-context`. Invariants only — no stage instructions, no future stages, no credentials. Its injected system-prompt copy survives compaction, and the launcher records the source hash for every turn.

```markdown
# Goal context (read-only)

Final outcome: <one sentence>
Target environment: <where it must actually work>
Non-negotiables: <explicit user constraints>

Adopted solution: <what we reuse and why; do not restart research on it>

Already accepted — do not change:
- <behavior/file/contract that passed a gate>

Always forbidden: commit, push, deploy, rewrite history, edit unrelated user changes,
weaken tests, print or copy credentials outside the command that needs them.
```

## Run ledger (`run.md`)

Controller-owned. Appended as facts arrive, never regenerated from memory. On "continue", read this first instead of re-deriving the plan.

```markdown
# Run <id>

Goal Lock: <link or inline>
Current stage: <N — name> | Status: <planning/executing/gating/accepted/blocked>

| Stage | Session | Worker model | Status | Gates run | Criteria verified | Corrections | Commit |
|---|---|---|---|---|---|---|---|

Decisions taken: <one line each, with the reason>
Open risks: <one line each>
Environment facts measured: <observed value → where it came from>
```

## Environment preflight record

For any stage touching a VPS, production service, migration, deployed bot, or external API. Observed values only; never a plausible default.

```markdown
# Preflight: <stage>

| Fact the stage depends on | Probe command | Observed value |
|---|---|---|

Effective config the process really loads: <value and source, incl. duplicates and which wins>
Versions / schema state: <observed>
Real timings the stage must tolerate: <observed>
Assumptions that could NOT be measured: <explicit, or none>
```

## Research record

Claude's lane is discovery (broad external sweep). Codex's lane is verification and the verdict.

```markdown
# Discovery sweep (Claude)

## Problem and constraints
## Candidates
| Candidate + source link | Adopt/adapt/reject | Fit | Maintenance/license | Cost and risk |
## Recommendation
## Unknowns
```

```markdown
# Verification (Codex — not delegated)

## Repository and installed dependencies scan
<what already exists that could serve>

## Primary sources opened for finalists (max 3)
| Finalist | URL opened | Exists | Last commit | License | Specific API the plan depends on |

## Negative counter-question
Asked: "is there a native capability in <stack> that makes this dependency unnecessary?"
Checked in: <official docs consulted>
Answer: <yes + what it is | no>
```

## Decision record

```markdown
# Reusable-solution decision

| Option | Claude discovery finding | Codex verification finding | Final decision and reason |
|---|---|---|---|

Decision: <adopt/adapt/build>
Rejected alternatives: <brief reasons>
Revisit when: <observable trigger>
```

## Master plan stage

One reviewable result, one commit, one gate family. More than one gate family means split the stage.

```markdown
## Stage <N>: <observable result>

Depends on: <stage or none>
Worker model: <Opus 5 by default | Fable 5 for this bounded stage + recorded reason>
Scope: <included behavior>
Out of scope: <explicit exclusions>
Expected areas: <files/subsystems, not a forced implementation>
Reusable solution: <decision>
Gate family: <the single one this stage is verified by>

Acceptance criteria:
- [ ] <observable behavior; visual criteria stated in px/contrast/count/viewport fill,
      and "every X must have Y" stated as a runnable check>

Verification:
- `<command or manual/browser check>`
- Design gate viewport: <same width the mock was approved at, or N/A>

Risk and rollback: <concise>
Approval gate: <none|design|migration|deployment|other>
Preflight required: <yes + what to probe | no>
Batching: <pilot size → batch size, or N/A>
```

## Claude stage task

```markdown
# Role
You are the implementation worker. Codex owns architecture, verification, commits, and deployment.

# Worker model
<Opus 5 by default. If Fable 5: exact bounded reason and stop condition from run.md.>

# Stage outcome
<one result>

# Repository context
<stack, relevant files, constraints, baseline>

# Reusable-solution decision
<what to reuse and why; do not restart broad research>

# Scope
- <required change>

# Out of scope
- <protected behavior or optional idea>

# Measured environment facts
<observed values from preflight, or omit this section>

# Acceptance criteria
- [ ] <observable behavior, measurable — px/contrast/count/viewport, or a runnable check>

# Verification available to you
- `<allowed command>`

# Output artifact
<For multi-result work: append each result to `<path>.jsonl` as it is produced, one record
per line, and put only the file path in your final message. Do not hold results in memory
until the end. Omit this section for single-result stages.>

# Constraints
- Preserve unrelated changes.
- Do not edit controller artifacts or the master plan.
- Do not commit, push, deploy, rewrite history, or weaken tests.
- Treat provided credentials as scoped inputs. Do not print, report, commit, or copy them outside the command or configuration that requires them.
- If repository evidence contradicts the contract materially, stop and report it instead of redesigning the stage silently.

# Required final report
1. Changed files and purpose.
2. Important decisions or deviations.
3. Commands run and exact result.
4. Acceptance criteria believed complete.
5. Unmet criteria, risks, or blockers.
```

## Correction prompt

```markdown
# Correction turn <N> — resume this stage

The stage is not accepted.

Failed criterion: <exact criterion>
Evidence: <command/error, screenshot observation, or file/line>
Required correction: <bounded outcome>

Verified good — do not disturb:
- <criterion/behavior Codex confirmed passing, with the evidence>

Re-run: `<affected gates>`
Same constraints and report contract apply. Do not broaden scope.
```

Send the delta, never a restated task. Resume the same session while its context is healthy; past the threshold, or after the same root failure recurs, send this same delta into a fresh session with `--goal-context`.

## Checkpoint decision

When the launcher reports status `checkpoint` (a turn or spend ceiling was reached):

```markdown
# Stage <N> checkpoint

Ceiling reached: <max-turns|max-budget-usd> at <value>
Real diff so far: <files and what actually changed>
Incremental artifact: <path and record count, or N/A>
On track: <yes/no, with evidence from the diff>

Decision: <resume with raised ceiling | resume with narrowed contract | re-plan>
```

The work is intact and the session resumes. Never restart the stage because a ceiling fired.

## Claude availability handoff

Use only for a verified provider/subscription/session/rate-limit outage, not for an ordinary launcher checkpoint.

```markdown
# Claude availability handoff

Detected at: <timestamp>
Evidence: <429/rate_limit_event/exact provider message/service status>
Claude session: <id> | resumable: <yes/no>
Partial work preserved: <diff/artifact paths or none>
Verified good — do not disturb: <accepted invariants>
Claude retry at: <timestamp | unknown>
Reminder/wake-up: <id and time | unavailable | not needed because task completed>
Active worker: Codex
Remaining stage contract: <same bounded outcome>
Next Claude action: <resume remaining work | independent review | none if Goal Lock finishes first>
```

Codex continues immediately under the same gates. Do not wait for the reminder, repeat the whole task, or weaken acceptance criteria.

## Codex acceptance record

```markdown
# Stage <N> acceptance

| Criterion | Evidence | Result |
|---|---|---|

Changed-file scope: PASS/FAIL
Typecheck/lint/tests/build: <results>
Real user-flow check: <results or N/A with reason>
Failure-scenario matrix: <tested cases and results or N/A with reason>
Third-party/license check: <results or N/A>
Goal Lock advanced: <evidence>
Remaining risks: <none or explicit>
Commit: <hash or not requested>
Decision: ACCEPT/REJECT

gates_run: <count> · criteria_verified: <count> · corrections: <count>
Session: <id> · worker model: <model> · peak context: <tokens> · next session: <resume|fresh + reason>
```

`gates_run` and `criteria_verified` are the safeguard, not bookkeeping: a cheaper run counts as an improvement only if neither number fell.

## User Action Pack

```markdown
# One action needed from you

Why agents cannot perform it: <external account/2FA/payment/approval/etc.>
Open: <exact URL or screen>
Do exactly this:
1. <precise action with ready value or payload>

Expected success signal: <what the user should see>
Reply with: <minimum confirmation or returned value>

Already prepared by us: <files/config/payload/follow-up verification>
```
