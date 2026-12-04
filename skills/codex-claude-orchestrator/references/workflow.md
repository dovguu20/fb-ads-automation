# Operating procedure

## 1. Intake and preflight

Resolve these inputs from the user or repository:

- repository path and canonical root;
- desired final user outcome, not only a proposed implementation or current stage;
- real target environment such as local, VPS, domain, mobile app, bot, or production service;
- references or examples that define quality;
- whether deployment is in scope;
- repository instructions (`AGENTS.md`, `CLAUDE.md`, README, package manifests, CI, and deployment config);
- baseline branch, commit, dirty files, stack, test commands, and production boundary.

Ask one combined question only when a material answer cannot be discovered safely. Do not begin implementation while the repository target is ambiguous.

Use a dedicated git worktree and `codex/<task>` branch by default. Record the base commit and initial `git status`. If worktrees are genuinely unavailable, use another implementation checkout or explicitly accept the reduced isolation, record a full baseline, and never touch pre-existing dirty files without agreement.

Keep every controller artifact outside Claude's writable implementation checkout. Put `.orchestrator/runs/<run-id>/` in the controller checkout and pass the separate implementation worktree as the launcher's `--repo`. The launcher rejects exposed prompt, state, output, event, stderr, and goal-context paths unless an explicit unsafe override is supplied. Do not commit the run directory unless the user asks.

### Run ledger and Goal Context

Two controller-owned files, both written once and appended to, never regenerated from memory:

- **`run.md`** — the run ledger: Goal Lock, current plan stage, decisions taken, gate results, correction counts, accepted commits, open risks. When the user says "continue", "продовжуй", or resumes after any interruption, **read `run.md` first and act from it**. Do not re-derive the plan by re-reading the whole repository and chat; that is the single largest waste of controller turns.
- **`goal-context.md`** — the compact read-only context handed to Claude through the launcher's `--goal-context` (native `--append-system-prompt-file`). Maximum one page. It contains only: the Goal Lock, the adopted reusable-solution decision, what is already accepted and must not be touched, and the standing forbidden actions.

`goal-context.md` is not the master plan and never contains stage instructions, future stages, or credentials. It exists so a fresh session inherits the invariants without inheriting the transcript. Its source stays outside Claude's writable checkout; the injected system-prompt copy survives native autocompaction, and the launcher records its hash on every turn. Never pass the full chat history or the master plan to Claude in its place.

Keep both files current as facts change. A stale ledger is worse than none, because the "continue" rule trusts it.

### Goal Lock

At the start of the run, synthesize the user's whole-session intent into a short Goal Lock containing final outcome, target environment, non-negotiables, and observable definition of done. The latest explicit correction overrides older assumptions. Update the lock when the user changes the goal, and use it to reject premature completion.

Do not stop at a local demo when the locked outcome includes a deployed domain, connected bot, mini app, VPS, or other real environment. Conversely, do not infer deployment when the user only authorized a code change.

Choose ordinary technical details yourself. Ask the user only when a choice changes product behavior materially, requires new authority, spends money, contacts another person, or performs another external mutation not already in scope.

### Credentials and secrets

Treat credentials supplied by the user as authorized for the scoped task. Use the existing secret mechanism when available and expose each secret only to the command or service that needs it. Do not repeat generic rotation warnings, echo values into chat or artifacts, commit them, include them in screenshots, or pass them to Claude when Claude does not need them. Never rotate, revoke, or replace credentials without explicit authorization. If a concrete credential condition blocks correctness, state the exact condition once and prepare the smallest required user action.

## 2. Independent reusable-solution research

Research happens before the implementation plan is finalized.

Discovery and verification are different risks and get different treatment. A missed candidate costs a worse plan; a hallucinated repository costs a wrong verdict. Only the second needs independence, so the broad sweep is delegated and the verdict is not.

### Claude lane — discovery

Start a research-only Claude session. Tell it not to edit files. Give it the outcome, stack, constraints, and repository path, but do not reveal Codex's leaning or conclusion. Claude runs the broad external sweep: GitHub, registries, awesome-lists, official docs. Require for each candidate: exact problem solved, adopt/adapt/reject, integration cost, maintenance activity, license, security or data implications, runtime cost, architecture mismatch, and a source link.

This lane is cheap relative to a full run and it is the lane that catches missed classes of solution. Do not cut it to save tokens.

### Codex lane — verification, never delegated

Codex owes exactly four things itself:

1. **Scan the repository and installed dependencies.** This feeds both the reuse-first rule and the plan; it is never delegated.
2. **Open the primary source of every finalist it intends to adopt** (at most three): the repository or official doc itself, confirming existence, last commit date, license, and the specific API the plan will depend on. Never adopt on Claude's summary alone.
3. **Ask one independent counter-question, phrased negatively:** "is there a native capability in this platform or stack that makes this dependency unnecessary?" Restrict it to the official docs of the current stack. This is the antidote to anchoring on Claude's shortlist, and an avoidable dependency is the costliest miss.
4. **Write the decision record** with the final verdict.

What is dropped is only the duplicate broad crawl of GitHub and awesome-lists by both agents. Codex still opens primary sources itself, just for finalists and for the one counter-question.

### Comparison

Codex puts Claude's discovery findings and its own verification findings in one decision table. Prefer, in order:

1. a capability already in the repository;
2. a native platform feature;
3. a small maintained dependency that fits the architecture;
4. a targeted adaptation of a proven pattern;
5. custom code only when the earlier options do not meet the acceptance criteria.

If the lanes disagree materially, or if Codex's counter-question surfaces a native capability Claude missed, send Claude one compact cross-examination prompt containing the disputed tradeoff. Codex makes and records the final decision. Stop researching once there is enough evidence to decide; do not collect repositories for decoration.

## 3. Master plan

Codex writes the master plan. It contains:

- outcome and non-goals;
- baseline and constraints;
- chosen reusable solutions and rejected alternatives;
- ordered stages with dependencies;
- files or subsystems expected to change;
- acceptance criteria stated as observable behavior;
- exact or discoverable verification commands;
- risks and rollback for each stage;
- explicit user-approval and deployment gates.

The plan starts with the Goal Lock. Every stage must advance it, and the final stage must verify it in the real target environment.

### Stage sizing

Size by what a single review can settle, never by a byte count on the contract. A contract that is short but ambiguous causes more rework than a long precise one.

- **A stage is one reviewable result, one commit, and criteria checked by ONE gate family.** If finishing it needs a frontend build *and* a database migration *and* a deploy script, that is three gate families and at least two stages. Split it.
- **State visual criteria in measurable terms:** pixel sizes, contrast ratios, element counts, viewport fill. "Premium" and "recognisable" are not criteria. **Approve the design mock in the same viewport the gate will verify**; approving at one width and gating at another has repeatedly caused avoidable corrections.
- **Turn "every X must have Y" into a runnable check**, not prose. If the criterion is a rule over a set, ship the script that enforces it as part of the stage.
- **Large homogeneous work runs a pilot first.** Do two representative items, have Codex validate the shape, then put the validated sample into the contract and batch the rest. Grow the next batch after a clean pass; shrink it after a correction.
- **Any stage whose result depends on the running environment gets a preflight probe** before the contract is written (see §4).

The master plan is controller-owned. Claude receives only the current stage contract as prompt text. This is stronger than asking Claude not to edit a plan file.

For ambiguous UI, branding, information architecture, or interaction tasks, insert a design gate before code: analyze references, produce a concrete mock or direction, and ask the user to approve the construction. Do not treat a coded page as the first design draft.

## 4. Stage contract

Generate one task contract from the accepted master plan. Include only context needed for this stage. It must state scope, non-scope, reusable-solution decision, files or boundaries, acceptance criteria, verification commands, forbidden actions, and the required report.

Claude may inspect the repository and adjust file choices when the observed architecture requires it, but it must report the deviation. A material architecture change returns to Codex for re-planning.

### Environment preflight

Some facts exist only in the running environment and cannot be read out of the repository: real service start-up time, which of several duplicate variables actually wins, the live schema, an installed CLI's real flag set, a bot's registered webhook, an API's actual response shape. Contracts written against assumed values fail the gate and burn a correction turn.

Before any stage that touches a VPS, production service, database migration, deployed bot, or external API, Codex runs a **read-only preflight probe** and puts the observed values into the contract as facts. Probe at minimum: the effective configuration the process really loads, current versions and schema state, real timings under which the stage's commands must succeed, and the exact identifiers the stage will address. Never substitute a plausible default for an unmeasured environment value.

### Incremental artifacts

When a stage produces a list of results rather than one answer, the contract must require Claude to **append each result to a file on disk as it is produced** — one JSONL line per record — and to put only the file path in its final message. Partial work then survives any interruption, and `wc -l` is an honest progress signal. This also covers a real limitation: when a run stops at a turn or spend ceiling, the result event carries no final message, so the final message can never be the only carrier of the work.

## 5. Claude execution

Use `scripts/claude_session.py` from the repository root or pass `--repo`. The launcher:

- **generates the session UUID itself and writes state before Claude starts**, passing it as `--session-id`. The session is therefore recoverable no matter how the process dies;
- resumes an already-started session with `--resume` on later calls;
- runs `--output-format stream-json --verbose` and tees the raw NDJSON to an events file line by line, so a long run is observable instead of silent;
- preserves the final `type=result` event as the output JSON, and writes a synthetic envelope when there is none;
- moves the state file through the run live: `starting` before the spawn, `running` with the child PID once it is spawned, and `started: true` only when the `system/init` event proves Claude actually created the session. A stalled run is therefore visible in the state file while it is still happening, not only afterwards;
- records a status on every ending — `completed`, `checkpoint`, `unavailable`, `failed`, `interrupted`, `timed_out` — plus turn count, cost, peak context, `api_retry` count, rate-limit type/reset evidence, exit code, and any spawn error. A controller Ctrl-C is caught, passed to Claude as a graceful interrupt, and still recorded as `interrupted`;
- defaults to `acceptEdits`, not bypass permissions;
- accepts stage-specific `--allow-tool` rules for required shell commands.
- refuses to launch when controller artifacts are inside Claude's writable `--repo`; `--allow-controller-artifacts-in-repo` is an explicit reduced-isolation escape hatch, not a normal mode.

Optional controls, all native and all overridable:

| Flag | Default | Use |
|---|---|---|
| `--goal-context <file>` | off | injects the protected controller copy into the system prompt and records its hash |
| `--max-turns` | 150 | anomaly detector, `0` disables |
| `--max-budget-usd` | 20 | anomaly detector, `0` disables |
| `--timeout` | 2400s | wall clock; graceful interrupt first, kill only if it hangs |
| `--autocompact auto\|<tokens>` | off | native compaction for genuinely long stages |
| `--events <file>` | next to `--output` | NDJSON event log |

The ceilings are **detectors of pathology, not budgets**. They are set well above any healthy observed run, so firing means something is wrong. On a subscription, `--max-budget-usd` regulates limit consumption rather than a bill; do not present it to the user as money spent.

Exit codes: `0` completed, `2` checkpoint (resume it), `3` Claude unavailable (handoff to Codex), `1` everything else. Read the state file rather than parsing stdout prose.

**A ceiling is a checkpoint, not a failure.** When status is `checkpoint`, inspect the real diff, then resume the same session with a higher ceiling or a narrowed contract. Never restart the stage: resuming costs roughly one request on the current context, restarting costs the entire re-opening of the repository.

### Worker model routing

Use **Opus 5** for ordinary Claude discovery, implementation, and correction work. The launcher default remains `--model opus`; verify once per environment that this alias resolves to the configured Opus 5 offering. Do not silently switch away from it and do not lower effort to save tokens.

**Fable 5 is an exception for one bounded stage or subtask, never a project-wide default.** Codex may select it without another user question only when it can write a concrete reason that the expected quality gain is material relative to the higher cost. Good reasons are a high-consequence architecture or data-safety decision, a uniquely difficult cross-system diagnosis, a critical stage still unresolved after evidence-based Opus corrections, or a final review where missing a subtle defect would be unusually costly. Task size, prestige, vague desire for "maximum quality", routine research, CRUD, styling, boilerplate, and ordinary bug fixing are not sufficient reasons.

Before a Fable launch:

1. record in `run.md`: exact bounded task, why Opus is materially less suitable, expected quality gain, and the stop condition;
2. verify Fable 5 is actually available and resolve its exact configured CLI/provider identifier — never guess it from the display name;
3. start a fresh session containing only that contract and the protected goal context;
4. apply the same permissions, spend ceilings, incremental artifacts, and Codex verification gates;
5. record the observed result and return the next task to Opus 5.

If Fable is unavailable, continue with Opus 5 under the same contract; optional escalation must not pause the Goal Lock. If the user explicitly requests a particular model for a task, honor it and never silently substitute another one.

If a run is lost anyway, the transcripts are on disk under `~/.claude/projects/<encoded-cwd>/<session-id>.jsonl`. Find the newest one for that working directory and resume it before recreating any work.

Require Claude to stop after implementation and report: changed files, decisions, commands run, results, unmet criteria, risks, and suggested verification. Its report is evidence to inspect, not proof of completion.

### Availability handoff — work never stops

Treat Claude unavailability as a worker handoff, not as a project blocker. Trigger this only from concrete evidence such as HTTP 429, `rate_limit_event`, "session limit"/"five-hour limit" output, an exhausted subscription message, or a verified Claude service outage. A launcher `checkpoint` caused by `--max-turns` or `--max-budget-usd` is different: inspect and resume Claude as described above.

When Claude becomes unavailable:

1. Read the launcher state, result, event log, stderr, and real repository diff. Preserve the session ID, partial edits, incremental artifacts, and verified-good invariants. Never restart the stage merely because the worker changed.
2. Record an availability handoff in `run.md`: reason, evidence, Claude session ID, last accepted state, active worker=`Codex`, and `claude_retry_at` when the provider reports one. The launcher normalizes `resetsAt` into UTC while keeping the original rate-limit fields.
3. If a future reset time is known and the task is still active, create one reminder/thread wake-up through the available automation mechanism for that time. Do not sleep, poll, or retry in a loop. If no time is reported, do not wait: Codex continues immediately and may make one harmless availability probe at the next natural stage boundary.
4. Codex now implements the bounded stage itself under the existing contract. It must preserve the same scope, tests, design gate, failure-scenario checks, secret handling, and deployment boundary. Fallback is not permission to lower quality, skip independent verification, or broaden the task.
5. At the scheduled return check, make one harmless Claude inference/resume probe. If Claude is available and unfinished work remains, resume the saved session when the same subsystem/context is still healthy; otherwise start a fresh bounded session with `goal-context.md`. Give Claude only remaining work or an independent review — never ask it to redo already accepted Codex work.
6. If Codex finishes and gates the whole Goal Lock before the reset, completion wins: cancel any task-specific reminder when possible and do not wait for Claude merely to preserve the preferred role split.

User communication is one compact state transition: Claude became unavailable, the known return time or "unknown", Codex took over, and work continues. Do not turn the provider limit into a user blocker unless the remaining action genuinely requires Claude specifically.

### Session continuity

Persist knowledge, not conversation. There is no rule that a stage boundary ends a session, and no rule that one session must carry the whole goal.

Decide from two signals, in this order:

1. **Semantic boundary — overrides everything.** Start a fresh session when the next block of work touches a different subsystem or a different gate family. One session that held a repository contract, a release script, a database migration, and a frontend wrapper produced the worst correction record of any observed stage.
2. **Context health.** The launcher records `context_tokens`, the peak active context observed in the stream.

| Peak active context | Action |
|---|---|
| under ~120k | continue this session, even across an accepted stage boundary |
| ~120k–180k | let native autocompaction handle it (`--autocompact`), or start fresh before a large new block |
| over ~180k | fresh session |

Also start fresh when the same root failure has recurred despite corrections; that is a signal the session has anchored on a wrong model of the problem.

Every fresh session receives `--goal-context`. Its protected controller copy, not the transcript, is what carries the goal forward. Do not ship transcripts around, and do not paste chat history into a prompt to "restore context".

Native autocompaction is available through `--autocompact`. **Do not assume a `/compact` command works in headless `-p` mode; it is unverified.** If it is ever wanted, verify it in a throwaway run first and only then rely on it. Because compaction erases early instructions, the invariants must live in `--goal-context`, whose injected system-prompt content survives compaction and cannot be rewritten from inside the conversation.

Do not use `--fork-session` to relieve a bloated context — a fork starts from a copy of the same history and inherits the same size. Fork only for its real purpose: trying a materially different approach without losing the original session.

Two in-flight signals mean the stage itself is mis-scoped, not that Claude is struggling: turns accumulating with no file edit at all, and the same failing command repeating. A session that burns a substantial share of a ceiling without a single edit is not thinking hard, it is lost — stop it and re-plan instead of letting it run.

## 6. Codex verification gate

Codex checks the repository itself:

1. inspect `git status`, diff, and changed-file scope;
2. verify no controller artifacts, secrets, unrelated user files, or deployment state changed;
3. trace the implementation against every acceptance criterion;
4. run typecheck, lint, unit/integration tests, build, migrations, or security checks proportional to the change;
5. test the actual user flow. For UI, use a real browser at relevant viewport sizes and inspect screenshots, interactions, loading, empty, error, and reduced-motion states when applicable;
6. confirm adopted third-party code fits its license and does not duplicate an installed capability;
7. record pass/fail evidence.

Do not weaken tests merely to make the gate pass. Do not accept a visual task solely because build and tests are green.

For a bug-fixing request, build a proportional scenario matrix instead of checking only the reported click path. Select relevant cases from: happy path, empty state, invalid or malformed input, missing data, loading/timeout/offline behavior, authorization and permissions, repeated actions and retries, concurrency or idempotency, backward compatibility, mobile/responsive layout, integration failure, restart/recovery, and migration/rollback. Fix confirmed root causes and regressions within the requested system. Do not invent speculative features under the label of prevention.

## 7. Correction loop

When a gate fails, send an **evidence delta**, not a restatement of the task. It contains:

- exact failed criterion;
- command and relevant error excerpt, screenshot observation, or file/line evidence;
- what must change;
- **the verified-good invariants**: what Codex has confirmed already works and must not be disturbed. Naming these explicitly is what stops a correction from breaking accepted behavior, and it is the part a compacted or fresh session would otherwise lose;
- the same forbidden actions and report contract.

Resume the same Claude session while its context health is acceptable, so it keeps the stage context. When the session is past the healthy range, or the failure root has recurred, carry the delta into a fresh session with `--goal-context` instead. Re-run the full affected gate set, not just the last failing command.

After three correction turns with the same root failure, stop repeating that approach. Codex must diagnose whether the task, chosen solution, or acceptance criterion is wrong, ask Claude for an independent workaround when Claude is available, and create a materially revised plan or fresh stage session. Request user input only when the remaining blocker requires an external action, new authority, or material product decision. Outside the explicit availability handoff above, Codex must not silently take over product-code editing.

## 8. Blocker escalation and user-action pack

Before reporting a blocker or impossibility:

1. inspect the exact error, logs, repository flow, environment, and current state;
2. check official documentation and maintained reusable solutions;
3. ask Claude for an independent diagnosis or workaround, using the current session when it is the same stage or a research-only session when independence matters;
4. try safe, reversible alternatives that stay within scope;
5. separate a true external dependency from an engineering inconvenience.

When user action is genuinely required, prepare a **User Action Pack**: why the action cannot be performed by the agents, the exact URL or screen, the exact field and value or ready-to-paste payload, the shortest numbered sequence, and the observable success signal. Perform every preparatory and follow-up step yourself. Never hand the user a vague instruction such as "configure it" or "register something."

## 9. Acceptance, commit, and next stage

Accept a stage only when all criteria have evidence and all gates pass. If local commits are authorized by the workflow, stage only the files belonging to the stage, review the staged diff, and create one focused commit. Never include unrelated user changes.

Record commit hash, gate results, `gates_run`, and `criteria_verified` in `run.md`. Increment the plan stage, then choose the next session by the policy in §5, not by habit. Accepting a stage is not by itself a reason to discard a healthy session, and a healthy session is not a reason to carry stale assumptions across a subsystem boundary.

## 10. Deployment

Deployment is a separate mutation boundary. Perform it only when the user explicitly placed deployment in scope or approves the deployment gate. Verify target, environment, secrets handling, migrations, rollback, and smoke-test URL before declaring completion.

## 11. Cost and context control

- Pass a stage contract, not the full chat transcript or master plan.
- Carry the goal in `goal-context.md`, not in a long-lived conversation.
- Choose sessions by §5 continuity policy: neither resume forever nor restart on schedule.
- Treat a spent ceiling as a checkpoint and resume; restarting a stage is the expensive move.
- Use one discovery session and only cross-examine when the lanes disagree or the counter-question finds something.
- Send failed evidence deltas plus verified-good invariants instead of repeating the original task.
- On "continue", read `run.md` instead of re-deriving the plan from the repository and chat.
- Speak at state transitions; do not spend turns on progress heartbeats.
- Keep raw Claude JSON and the event log on disk and summarize them to the user.
- Do not run speculative stages or optional improvements without authorization.
- Continue automatically through safe in-scope stages; do not pause merely to offer options when Codex can choose a sound default.

### The safeguard that makes savings real

Every cost figure is reported next to a verification counter, and **a reduction counts only if `gates_run` and `criteria_verified` per accepted stage did not fall**. Otherwise it is not a saving, it is removed control.

Track per accepted stage: cost, rework ratio (share spent on corrections), discarded ratio (work in sessions with no acceptance record — this should now be zero), first-pass acceptance count, peak context, and controller turns. Cheaper runs achieved by weakening tests, skipping the real user-flow check, trusting Claude's report, or dropping gates are rejected outright.
