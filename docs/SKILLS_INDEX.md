---
tags: [probe-repl-vault-template, skills, registry]
---

# SKILLS_INDEX.md — Skills Registry

All skills live under `docs/skills/<skill>/`.

Each skill has:
- `SKILL.md` — prompt + contract
- `SUMMARY.md` — generated output summary (written after each run)

Global rules:
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/EVIDENCE]]
- [[docs/PROTOCOLS/RUN_LOGGING]]
- [[docs/PROTOCOLS/LANES]]
- [[docs/PROTOCOLS/PATCH_GATE]] (Slow lane mandatory)

---

## Skill 00 — Bootstrap Repo Overview
Path: `docs/skills/00_bootstrap_repo/`  
Link: [[docs/skills/00_bootstrap_repo/SKILL]]  
Purpose: generate a lightweight repo overview (tree + stats) for fast orientation.  
Outputs:
- `artifacts/repo_tree.txt`
- `artifacts/repo_stats.json`
- `docs/REPO_OVERVIEW.md`
- `docs/skills/00_bootstrap_repo/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/00_bootstrap_repo
```

---

## Skill 01 — Task Refiner
Path: `docs/skills/01_task_refiner/`  
Link: [[docs/skills/01_task_refiner/SKILL]]  
Purpose: turn messy input (PRD, note, chat) into a structured task file.  
Outputs:
- `docs/tasks/<task_slug>.md`
- `artifacts/task_meta.json`
- `docs/skills/01_task_refiner/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/01_task_refiner
```

---

## Skill 02 — Context Researcher (Probe-first)
Path: `docs/skills/02_context_researcher/`  
Link: [[docs/skills/02_context_researcher/SKILL]]  
Purpose: find the minimum relevant repo + vault context for the task (with evidence).  
Outputs:
- `docs/research/<task_slug>.md`
- `artifacts/research_findings.json`
- `docs/skills/02_context_researcher/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/02_context_researcher
```

---

## Skill 03 — Plan Builder
Path: `docs/skills/03_plan_builder/`  
Link: [[docs/skills/03_plan_builder/SKILL]]  
Purpose: write an implementation plan based on evidence + acceptance criteria.  
Outputs:
- `docs/plans/<task_slug>.md`
- `artifacts/plan_steps.json`
- `docs/skills/03_plan_builder/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/03_plan_builder
```

---

## Skill 04 — Change Executor
Path: `docs/skills/04_change_executor/`  
Link: [[docs/skills/04_change_executor/SKILL]]  
Purpose: implement code changes safely, referencing plan + evidence.  
Outputs:
- repo changes (tracked by git)
- `artifacts/changeset_summary.json`
- `docs/skills/04_change_executor/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/04_change_executor
```

---

## Skill 05 — Test Runner
Path: `docs/skills/05_test_runner/`  
Link: [[docs/skills/05_test_runner/SKILL]]  
Purpose: run tests/build/lint and capture logs + outcomes.  
Outputs:
- `artifacts/test_report.md`
- `artifacts/test_results.json`
- `docs/skills/05_test_runner/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/05_test_runner
```

---

## Skill 06 — Docs Sync (Optional)
Path: `docs/skills/06_docs_sync/`  
Link: [[docs/skills/06_docs_sync/SKILL]]  
Purpose: write durable notes: decisions, run summaries, “what changed”.  
Outputs:
- updates under `docs/decisions/` or `docs/notes/`
- `docs/skills/06_docs_sync/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/06_docs_sync
```

---

## Skill 07 — QA Review
Path: `docs/skills/07_qa_review/`  
Link: [[docs/skills/07_qa_review/SKILL]]  
Purpose: verify acceptance criteria, edge cases, and regressions with evidence.  
Outputs:
- `artifacts/qa_checklist.md`
- `docs/skills/07_qa_review/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/07_qa_review
```

---

## Skill 08 — Lane Classifier
Path: `docs/skills/08_lane_classifier/`  
Link: [[docs/skills/08_lane_classifier/SKILL]]  
Purpose: choose Standard vs Slow (or Micro) and spell out required gates.  
Outputs:
- `docs/notes/<task_slug>_lane.md`
- `artifacts/lane_decision.json`
- `docs/skills/08_lane_classifier/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/08_lane_classifier
```

---

## Skill 09 — Collab Coordinator
Path: `docs/skills/09_collab_coordinator/`  
Link: [[docs/skills/09_collab_coordinator/SKILL]]  
Purpose: coordinate Codex Collab helpers (read-only) and synthesize findings for the single writer.  
Outputs:
- `docs/notes/<task_slug>_collab.md`
- `artifacts/collab_summary.json`
- `docs/skills/09_collab_coordinator/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/09_collab_coordinator
```

---

## Skill 99 — Wildcard Debugger (Fallback)
Path: `docs/skills/99_wildcard_debugger/`  
Link: [[docs/skills/99_wildcard_debugger/SKILL]]  
Purpose: deep debugging loop when stuck. Builds hypotheses + proves root cause.  
Outputs:
- `artifacts/debug_report.md`
- `artifacts/debug_steps.json`
- `docs/skills/99_wildcard_debugger/SUMMARY.md`

Invoke:
```bash
codex exec --skill docs/skills/99_wildcard_debugger
```
