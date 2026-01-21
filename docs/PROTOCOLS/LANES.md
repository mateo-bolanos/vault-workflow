---
tags: [protocol, lanes, workflow]
---

# LANES.md — Standard vs Slow (with Micro escape hatch)

This repo supports two execution lanes:

- **Standard (default):** normal changes, fast feedback.
- **Slow:** risky/big changes, extra isolation + gates.

Optional:
- **Micro:** tiny, low-risk edits that should not trigger overhead.

Related:
- [[docs/ORCHESTRATOR]]
- [[docs/PROTOCOLS/COLLAB]]
- [[docs/PROTOCOLS/WORKTREES]]
- [[docs/PROTOCOLS/EXECPLAN_TEMPLATE]]
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/PATCH_GATE]]

---

## Lane selection (choose in <2 minutes)

Start with **Standard**. Upgrade to **Slow** when risk/uncertainty is high.

### Choose **Slow** if ANY are true
- Touches auth/security/permissions/secrets.
- Data loss risk (migrations, deletes, irreversible transforms).
- Build/CI/deploy/config that can break the repo for others.
- Cross-cutting refactor (many call sites) or **>5 files** with unclear scope.
- Unknown architecture / weak evidence / no clear rollback.
- “Hard to test” changes (no easy verification).

### Choose **Micro** only if ALL are true (escape hatch)
- Change is **≤10 lines** (or equivalent) and **1 file**.
- Purely mechanical: typo, link fix, formatting, comment, README tweak.
- No behavior change, no config risk, no dependency changes.
- You can verify immediately (render/read/build fast).

If unsure: **Standard**.

---

## Lane rules (what changes)

### Always-on (all lanes)
- **Probe-first** is mandatory: [[docs/PROTOCOLS/VAULT_PROBE]].
- Evidence for non-trivial claims: [[docs/PROTOCOLS/EVIDENCE]].
- Log what you ran: [[docs/PROTOCOLS/RUN_LOGGING]].

### Standard lane (default)
- Collab is the preferred accelerator: [[docs/PROTOCOLS/COLLAB]].
- Patch-gate is **recommended**, not required (use judgment).

### Slow lane (risky/big)
Slow lane requires ALL of the following:
1) **Worktree isolation**: [[docs/PROTOCOLS/WORKTREES]]
2) **ExecPlan** written before edits: [[docs/PROTOCOLS/EXECPLAN_TEMPLATE]]
3) **Patch gate** for intentional repo edits: [[docs/PROTOCOLS/PATCH_GATE]]
4) **Patch gate as a checkpoint**: review the diff before applying

### Micro lane (optional)
- Skip Collab and heavy ceremony.
- Keep it small, do the minimal verification, then stop.

---

## Patch-gate policy (summary)

- **Slow:** mandatory for intentional edits.
- **Standard/Micro:** optional, but strongly preferred when:
  - touching multiple files,
  - making structural refactors,
  - editing anything high-risk (config/security/build),
  - you want an explicit review step.

