---
tags: [protocol, context, cost]
---

# CONTEXT_BUDGET.md — Keep Token Use Under Control

This is a practical checklist for skills to avoid “context bloat”.

Related:
- [[docs/PROTOCOLS/VAULT_PROBE]]

---

## Defaults

- Prefer **≤ 120 lines** per slice.
- Prefer **≤ 6 slices** before you act.
- If you need more, stop and write a tighter query.

---

## “Stop signs” (you are probably bloating context)

- You are about to paste an entire file.
- You are reading multiple large markdown notes end-to-end.
- You have not run `probe search` yet.

---

## Preferred pattern

1) `probe search` (narrow)
2) `probe open` / `probe section` (slice)
3) act
4) verify (tests / re-search)
5) write summary + evidence

