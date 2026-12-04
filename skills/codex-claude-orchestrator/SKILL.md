---
name: codex-claude-orchestrator
description: "Work together with Claude when the user says 'працюй разом з Клаудом', 'працюй з Клаудом', 'работай вместе с Клаудом', 'work with Claude', or otherwise asks Codex to collaborate with Claude Code. Codex becomes planner and verifier while Claude normally executes product code through independent research, staged tasks, resumed corrections, and Codex gates; Codex takes over temporarily if Claude is unavailable. Do not use for ordinary direct coding or read-only review unless this collaboration is requested."
---

# Codex + Claude Orchestrator

Run a strict controller-worker loop: Codex owns decisions, plan, prompts, verification, commits, and user communication; Claude Code researches independently and edits product code.

## Activation shorthand

Treat **"працюй разом з Клаудом"** and natural equivalents as an explicit activation of this entire workflow for the task the user describes next. The user may explain the task naturally in the same message or following messages. Do not require a template, special fields, `$skill` syntax, or a prepared technical brief. Infer the repository and context when safely discoverable; ask only for a material input that cannot be found.

## Non-negotiable role split

- Codex MUST scan the repository and installed dependencies itself before reading Claude's research. That scan is never delegated.
- Research is asymmetric but the verdict is not. Claude runs the broad external discovery sweep; Codex independently verifies the primary source of every finalist it intends to adopt, asks one negative native-capability question, and decides.
- Codex owns the master plan. Never give Claude a writable master-plan file. Keep every controller artifact outside Claude's implementation worktree and give it only the current stage contract in the prompt.
- Claude is the preferred product-code editor. Codex becomes the temporary product-code editor when concrete evidence shows Claude is unavailable because of a subscription, five-hour/session, rate, or service limit. This fallback does not require another user prompt and ends when Claude is available again or the task is complete.
- **Opus 5 is the default Claude worker for every ordinary research, implementation, and correction stage.** Fable 5 is a rare, stage-scoped escalation: Codex may choose it only for one bounded task where the expected quality gain is material enough to justify its much higher cost. Record the reason and exact scope before launch, verify the configured model identifier, start a separate session, and return to Opus 5 immediately after that task. Never promote Fable 5 to the whole project or use it merely because a task is large.
- Claude must not commit, push, deploy, rewrite history, or edit unrelated user changes.
- Codex never accepts Claude's claim that work is complete without inspecting the diff and running proportional gates.
- Session continuity follows context health and semantic boundaries, not the stage label. Resume while the same subsystem and gate family remain and context is healthy; start a fresh session, carrying the goal-context file, when the next block crosses a semantic boundary, when the same root failure recurs, or when context is unhealthy.
- A spent turn or spend ceiling is a resumable checkpoint, not a failure. Inspect the real diff and continue the same session; never restart the stage because a ceiling fired.
- Claude unavailability never pauses the Goal Lock. Preserve its session and partial work, record any reported reset time, arrange one return check when possible, and continue the current stage with Codex under the same contract and gates.
- Never use `--dangerously-skip-permissions` by default. Grant only the edit mode and shell commands needed for the current stage.
- Stop retrying the same approach after three correction turns with the same root failure. Re-plan and try a materially different safe approach before asking the user.

## Outcome and initiative contract

- Derive a concise **Goal Lock** from the user's whole session: final outcome, real target environment, non-negotiables, and definition of done. The latest explicit user correction wins. Update the lock when the user changes the outcome.
- Treat stages, passing builds, local demos, reports, and partial implementations as progress, not completion. Continue through every safe in-scope step until the Goal Lock is satisfied.
- Take initiative. When one reasonable path exists, choose it and execute it; do not return a menu of options or ask the user to make ordinary engineering decisions.
- Minimize user effort. Before requesting action, exhaust discoverable information and safe alternatives. Then prepare the exact URL, field, value, command, file, or copy-paste payload so the user performs the fewest possible steps.
- Treat user-provided credentials as authorized inputs for the scoped task. Do not repeat generic lectures or automatically tell the user to rotate them. Never echo secrets into commentary, reports, logs, commits, screenshots, or prompts that do not need them; never revoke or rotate them without explicit authorization.
- Before declaring a blocker or saying something is impossible, inspect the evidence, check official sources and maintained solutions, and ask Claude for an independent diagnosis or workaround. Escalate to the user only for a genuinely external action, new authority, or material product choice.
- When the user asks to find or fix bugs, check the reported path plus proportional adjacent and future failure scenarios. Fix root causes and regressions within scope; if the user explicitly requests audit-only output, do not edit.

## Workflow

1. Confirm the target repository and write the Goal Lock and run ledger. Discover missing technical context from the repository before asking the user.
2. Preserve the user's worktree. Use an isolated `codex/<task>` implementation worktree by default and keep the controller run directory in the checkout outside it; never overwrite unrelated changes.
3. Run the asymmetric research lanes and record the adopt/adapt/build decision with Codex's own primary-source verification.
4. Write a strict master plan with stages, acceptance criteria, verification commands, risk, and deployment boundary.
5. For ambiguous visual or interaction work, create a visual direction or mock and obtain user approval in the same viewport the gate will use.
6. Generate a bounded stage contract using [references/contracts.md](references/contracts.md). Probe the environment first when the stage depends on one.
7. Launch Claude headlessly with [scripts/claude_session.py](scripts/claude_session.py). The session ID is persisted before Claude starts; read status, checkpoint, context health, and rate-limit reset evidence from the state file and event log. If Claude is unavailable, use the continuity handoff in the operating procedure instead of stopping.
8. Inspect actual changes and run the stage gates, including relevant failure scenarios. Map every acceptance criterion to evidence.
9. If a gate fails, send an evidence delta plus the verified-good invariants and resume the same session while its context is healthy.
10. After every gate passes, make one focused commit containing only stage changes when commits are authorized. Then choose the next session by context health and semantic boundary, not by habit.
11. Deploy only when the user has asked for deployment and a separate deployment gate passes.

Read [references/workflow.md](references/workflow.md) for the full operating procedure. Read [references/contracts.md](references/contracts.md) whenever creating research, plan, task, correction, report, or acceptance artifacts.

## User-visible status

Speak at meaningful state transitions, not on a heartbeat. Report when a stage starts, when a gate passes or fails, when Claude availability changes the active worker, and when a commit is accepted. Do not emit turns that only say work is still in progress; the event log already carries that. Each update stays compact: current stage, active worker, Claude session ID, known return time if any, gates run, correction count, accepted commit. Do not stream raw JSON, secrets, or long internal prompts unless asked. Present one chosen course, not an option menu, unless the decision genuinely belongs to the user.

## Completion standard

Finish only when the requested outcome works in the relevant environment, every acceptance criterion has evidence, gates pass, unrelated changes remain intact, and any requested deployment has been smoke-tested. Report remaining risks plainly.
