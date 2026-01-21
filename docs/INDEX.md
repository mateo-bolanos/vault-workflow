---
tags: [probe-repl-vault-template, index]
---

# probe-repl-vault-template — Index

This is the Obsidian entry point for the repo.

## Control plane
- [[docs/ORCHESTRATOR]] — main agent contract (routing + enforcement)
- [[docs/SKILLS_INDEX]] — registry of skills + how to invoke them

## Protocols (shared rules)
- [[docs/OBSIDIAN_GUIDE]] — human-readable linking conventions
- [[docs/PROTOCOLS/LANES]] — Standard vs Slow (with Micro escape hatch)
- [[docs/PROTOCOLS/VAULT_PROBE]] — **search → slice → verify** (no linear reading)
- [[docs/PROTOCOLS/EVIDENCE]] — evidence pointer format (`path:Lx-Ly`)
- [[docs/PROTOCOLS/PATCH_GATE]] — patch-gated edits (Slow lane mandatory)
- [[docs/PROTOCOLS/RUN_LOGGING]] — run logs and artifacts conventions
- [[docs/PROTOCOLS/SKILL_WRITING]] — how to add/maintain skills
- [[docs/PROTOCOLS/COLLAB]] — Collab multi-agent coordination (single writer)
- [[docs/PROTOCOLS/WORKTREES]] — git worktree isolation (Slow lane)
- [[docs/PROTOCOLS/EXECPLAN_TEMPLATE]] — Slow-lane ExecPlan template

## Templates
- [[docs/templates/TASK_TEMPLATE]] — task definition skeleton
- [[docs/templates/RESEARCH_TEMPLATE]] — research note skeleton
- [[docs/templates/DECISION_TEMPLATE]] — decision record skeleton

## Tools
- [[tools/probe/README]] — deterministic “search & slice” CLI
- [[tools/repl/README]] — patch-gated executor CLI (suggest + apply)

## Skills (reusable set)
- [[docs/skills/00_bootstrap_repo/SKILL]] — bootstrap repo overview + stats
- [[docs/skills/01_task_refiner/SKILL]] — turn messy input into a structured task
- [[docs/skills/02_context_researcher/SKILL]] — probe-first repo/vault research
- [[docs/skills/03_plan_builder/SKILL]] — implementation plan + milestones
- [[docs/skills/04_change_executor/SKILL]] — implement code changes safely
- [[docs/skills/05_test_runner/SKILL]] — run tests/build/lint and capture evidence
- [[docs/skills/08_lane_classifier/SKILL]] — choose Standard vs Slow (or Micro)
- [[docs/skills/09_collab_coordinator/SKILL]] — coordinate Collab helpers (read-only)
- [[docs/skills/07_qa_review/SKILL]] — QA + acceptance criteria verification
- [[docs/skills/99_wildcard_debugger/SKILL]] — fallback “deep debug” loop

> Note: `tools/probe/` is the deterministic toolbelt used by all skills.
