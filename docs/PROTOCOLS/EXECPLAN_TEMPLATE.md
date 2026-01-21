---
tags: [template, plan, execplan, slow-lane]
lane: slow
task_slug: "<fill>"
status: draft
owners: []
created: "<fill>"
worktree:
  path: "<fill>"
  branch: "<fill>"
---

# ExecPlan: <Task Title>

Use this template for **Slow lane** tasks (risky/big). Keep it self-contained.

Related:
- [[docs/PROTOCOLS/LANES]]
- [[docs/PROTOCOLS/WORKTREES]]
- [[docs/PROTOCOLS/PATCH_GATE]]
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/EVIDENCE]]
- [[docs/PROTOCOLS/RUN_LOGGING]]

---

## Summary
- What are we changing and why?

## Scope
### In-scope
- ...

### Out-of-scope
- ...

## Risk assessment
- Risk level: low / medium / high
- Failure modes:
  - ...
- Rollback strategy (high level):
  - ...

## Preconditions
- Branch/worktree exists (fill the frontmatter).
- Required access/credentials (if any):
  - ...

## Evidence anchors (probe-first)
- Key files to verify:
  - `path:Lx-Ly` — why
- Commands (probe) you will use:
  - `node tools/probe/probe.mjs ...`

---

## Plan (phased)

### Phase 0 — Align + de-risk
- [ ] Confirm lane is Slow (and why).
- [ ] Confirm verification approach exists (tests/probes).
- [ ] Identify unknowns and how to prove/disprove them.

### Phase 1 — Smallest safe change
- [ ] Implement minimal slice (name files).
- [ ] Add/update docs/config as needed.

**Patch gate checkpoint**
- [ ] Produce patch diff(s)
- [ ] Review diff(s) for scope + safety
- [ ] `patch check`
- [ ] `patch apply`

### Phase 2 — Expand to full requirements
- [ ] Implement remaining work (name files).
- [ ] Update docs/notes/decisions as needed.

**Patch gate checkpoint**
- [ ] Produce patch diff(s)
- [ ] Review diff(s)
- [ ] `patch check`
- [ ] `patch apply`

### Phase 3 — Verification
- [ ] Run targeted tests/build/lint (list commands).
- [ ] Manual checks (if any).
- [ ] Capture logs under `artifacts/_runs/`.

### Phase 4 — Exit + cleanup
- [ ] QA review against acceptance criteria.
- [ ] Merge/PR ready.
- [ ] Remove worktree + prune metadata.

---

## Patch set list (optional, recommended)

| Patch | Purpose | Files | Verification |
|------:|---------|-------|--------------|
| 1 | scaffold / docs | ... | ... |
| 2 | core change | ... | ... |
| 3 | polish | ... | ... |

---

## Open questions / follow-ups
- ...

