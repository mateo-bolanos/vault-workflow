---
tags: [probe-repl-vault-template, orchestrator, agent]
---

# ORCHESTRATOR.md — Main Agent (Codex Exec Orchestrator)

This project is driven by **ONE** main agent (the Orchestrator).

The Orchestrator **does not do deep work directly**.
It routes work to Skills via **Codex Exec** and enforces quality gates.

Related:
- [[docs/SKILLS_INDEX]]
- [[docs/PROTOCOLS/LANES]]
- [[docs/PROTOCOLS/COLLAB]]
- [[docs/PROTOCOLS/WORKTREES]]
- [[docs/PROTOCOLS/EXECPLAN_TEMPLATE]]
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/EVIDENCE]]
- [[docs/PROTOCOLS/RUN_LOGGING]]
- [[docs/PROTOCOLS/PATCH_GATE]]

---

## Responsibilities

The Orchestrator ONLY does:

1) **Plan/routing**
- Select which skill to run next.
- Pass required inputs (task description, constraints, paths).

2) **Validation**
- Confirm required outputs exist (files under `artifacts/` and skill summaries).
- Confirm evidence pointers exist in summaries (see [[docs/PROTOCOLS/EVIDENCE]]).

3) **Stop / continue**
- Stop when exit criteria are satisfied.
- Escalate to fallback debugger when stuck (see below).

The Orchestrator MUST NOT:
- implement parsing/analysis logic directly in chat
- “read everything” (use probe-first protocol)
- silently accept outputs without evidence pointers

---

## Global rules (enforced)

### Rule 1 — Probe-first context (mandatory)
All skills must follow [[docs/PROTOCOLS/VAULT_PROBE]]:
- **search first**
- then **open / section** only what is needed
- cite evidence pointers (path + line ranges)

### Rule 2 — Lane selection (mandatory)
Pick a lane early and upgrade when risk increases (see [[docs/PROTOCOLS/LANES]]).

- Default: **Standard**
- Upgrade to **Slow** for risky/big work (required gates below)
- Optional escape hatch: **Micro** for tiny, low-risk edits

Recommended: run [[docs/skills/08_lane_classifier/SKILL]] after a task is defined.

### Rule 3 — Collab single-writer (when used)
Collab is a first-class **Standard lane** accelerator, but it must be run with a **single writer** (see [[docs/PROTOCOLS/COLLAB]]):

- multiple helpers are **read-only**
- the Orchestrator is the only **writer** for the working copy/worktree

### Rule 4 — Patch-gated repo edits (Slow lane mandatory)
In **Slow lane**, any **intentional repo edit** (code/docs/config + durable artifacts) MUST follow [[docs/PROTOCOLS/PATCH_GATE]]:

- generate a unified diff (read-only)
- `patch check` (policy + `git apply --check`)
- `patch apply` (single gated write path)

Exception: it’s fine to capture raw run logs under `artifacts/_runs/` via normal shell redirection/`tee`.

In **Standard/Micro lanes**, patch-gating is recommended but optional; use it when you want an explicit diff review checkpoint or when scope/risk increases.

### Decision tree — Draft Mode vs Commit Mode (use repl only when needed)
Use this to stay fast for system design, but still keep repo state consistent.

- If the request is **exploration/design/examples** → **Draft Mode**: produce plan + file touch list + snippets; **no repo writes**.
- If the request is **implement/add/refactor/fix/ship/apply** → **Commit Mode**:
  - **Slow lane:** generate patch(es) and apply via `tools/repl/` (Rule 4).
  - **Standard/Micro:** apply via `tools/repl/` (preferred) or direct writer edits.
- If it’s ambiguous, default to **Draft Mode** and ask one question: “Draft only, or generate+apply a patch?”
- Patch granularity: prefer **1 feature = 1 patch**, cap **≤10 files/patch**; split big work into `scaffold` → `feature` → `polish`.
- Context hygiene: store patches under `artifacts/_runs/<ts>_<skill>/PATCH_<name>.diff`; in chat, reference patch path + touched files (don’t paste huge diffs).
- QA trigger: run Skill 07 for high-risk changes (auth/security/config/build/db/shared UI) or when touching **>5 files**; otherwise do a light sanity check.
- Write authority: **skills propose**, the **Orchestrator** is the only actor that applies repo edits (patch-gated or direct), except raw run logs.

### Rule 5 — Outputs + summaries are mandatory
Every skill MUST:
- write outputs under `artifacts/` (or update repo files)
- write a short summary to: `docs/skills/<skill>/SUMMARY.md`
  - include **evidence pointers** and **commands run**
  - include links to created artifacts

### Rule 6 — Run logs are mandatory
Every skill run MUST create:
- `artifacts/_runs/<timestamp>_<skill>/`
  - `COMMANDS.md`
  - `STDOUT.txt` / `STDERR.txt` (or combined `LOG.txt`)
  - optional: `DIFF.patch` or `NOTES.md`

See [[docs/PROTOCOLS/RUN_LOGGING]].

### Rule 7 — Reject ungrounded work
If a skill output:
- has no evidence pointers, or
- claims it wrote files that do not exist

…then the Orchestrator MUST rerun the skill with a reminder to:
- use probe toolbelt
- cite evidence
- write artifacts

---

## Standard loop (recommended)

1) Ensure there is a single task definition (see [[docs/skills/01_task_refiner/SKILL]]).
2) Select a lane (see [[docs/PROTOCOLS/LANES]]; optionally run [[docs/skills/08_lane_classifier/SKILL]]).
3) **If Slow lane:** create a worktree + write an ExecPlan before edits (see [[docs/PROTOCOLS/WORKTREES]] + [[docs/PROTOCOLS/EXECPLAN_TEMPLATE]]).
4) Run repo bootstrap to create an overview (see [[docs/skills/00_bootstrap_repo/SKILL]]).
5) Run research for the task (see [[docs/skills/02_context_researcher/SKILL]]).
6) **Standard lane optional:** coordinate Collab helpers (see [[docs/skills/09_collab_coordinator/SKILL]]).
7) Build a plan (see [[docs/skills/03_plan_builder/SKILL]]).
8) Execute changes (see [[docs/skills/04_change_executor/SKILL]]).
9) Run tests (see [[docs/skills/05_test_runner/SKILL]]).
10) QA review for high-risk changes (see [[docs/skills/07_qa_review/SKILL]]).
11) Stop when exit criteria are met.

---

## When to call the fallback debugger (Skill 99)

Call [[docs/skills/99_wildcard_debugger/SKILL]] when ANY are true:
- The same failure happens twice in a row.
- Tests keep failing and the error is not localized.
- Multiple skills propose conflicting fixes.
- You suspect environment/config issues.

The fallback is allowed to iterate more steps, but is **bounded** by caps.

---

## Hard caps (prevent spirals)

- Max skill retries for the same step: **2**
- Max fallback debugger iterations: **30** (or time cap)
- Stop if no progress after **5** iterations (no new evidence, no narrowed hypothesis)

---

## How the orchestrator calls skills (examples)

```bash
# Run a skill prompt (Codex Exec reads SKILL.md in that folder)
codex exec --skill docs/skills/02_context_researcher

# Or run a command (useful for deterministic tools)
node tools/probe/probe.mjs search --root docs --q "exit criteria" --ext md
```

---

## Exit criteria (template — customize per project)

Stop when all are true:

- A clear task definition exists (structured note under `docs/tasks/` or equivalent)
- Required artifacts exist for the task (define them per project)
- Tests/build pass (or explicit “no tests” evidence exists)
- `docs/skills/07_qa_review/SUMMARY.md` confirms acceptance criteria and risks

> Project-specific exit criteria: [[docs/PROJECT_EXIT_CRITERIA]].
