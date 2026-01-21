---
tags: [protocol, collab, multi-agent]
---

# COLLAB.md — Codex Collab (Standard-lane accelerator)

Collab is used to parallelize **read-only** work (probe/research/review) while keeping repo writes safe.

Default posture:
- **Many helpers (read-only)**
- **One writer (the Orchestrator)**

Related:
- [[docs/PROTOCOLS/LANES]]
- [[docs/ORCHESTRATOR]]
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/EVIDENCE]]

---

## Single-writer rule (mandatory)

When Collab is active:
- Exactly **one** agent is the **writer** for the working copy/worktree.
- Helpers must not apply patches, run write commands, or “fix things directly”.
- Helpers can propose diffs/snippets, but the writer decides and applies.

This prevents split-brain edits and keeps the patch/review flow coherent.

---

## Recommended helper roles (read-only)

Use 2–4 helpers max (avoid noise):
- **Context Scout:** locate key files/entrypoints with probe commands.
- **Risk/QA Reviewer:** identify edge cases, failure modes, test targets.
- **Spec/AC Checker:** map acceptance criteria to concrete checks and files.
- **Diff Reviewer (optional):** review a proposed patch for correctness.

---

## Collaboration loop (fast + bounded)

1) Writer posts a **brief**:
   - task + acceptance criteria
   - lane (usually Standard)
   - boundaries (“no writes”, max files, what to ignore)
2) Helpers return:
   - findings as bullets
   - probe commands used
   - evidence pointers (`path:Lx-Ly`)
   - open questions / risks
3) Writer synthesizes into the next artifact (research note, plan, patch).

---

## Control tips

- Prefer short, interruptible runs. Stop early if a helper drifts.
- Avoid duplicating work: give each helper a distinct slice of the problem.
- If the task upgrades to **Slow lane**, stop Collab until a worktree + ExecPlan exist.

