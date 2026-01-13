---
tags: [protocol, skills]
---

# SKILL_WRITING.md — How to Write/Extend Skills

Related:
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/EVIDENCE]]
- [[docs/PROTOCOLS/RUN_LOGGING]]
- [[docs/PROTOCOLS/PATCH_GATE]]
- [[docs/SKILLS_INDEX]]

---

## A good skill is a contract

A skill should be describable as:
- **one purpose**
- **clear inputs**
- **clear outputs**
- **a definition of done**

If two skills overlap, merge them.

---

## Required files per skill folder

```
docs/skills/<skill_name>/
  SKILL.md      # prompt + contract
  SUMMARY.md    # produced by runs
```

---

## Mandatory sections inside SKILL.md

1) Purpose
2) Inputs (what you expect from Orchestrator)
3) Outputs (exact paths)
4) Rules (probe-first, evidence, logs)
5) Steps (short)
6) Definition of Done

---

## Context rules (keep it small)

- Do not copy large files into the prompt.
- Use `tools/probe/probe.mjs`:
  - `search` → locate
  - `open` / `section` → slice
- Cite evidence pointers in summary.

---

## Patch-gated writes

When a skill needs to create or modify files in the repo (docs/code/config + durable artifacts), prefer the patch gate:

- [[tools/repl/README]] for generating patches (`suggest ...`)
- `node tools/repl/repl.mjs patch check` before applying
- `node tools/repl/repl.mjs patch apply` for the actual write

See: [[docs/PROTOCOLS/PATCH_GATE]].

## Suggested SUMMARY.md structure

- What you did (1–5 bullets)
- Artifacts created (paths)
- Commands run
- Evidence pointers
- Next recommended step (if any)

