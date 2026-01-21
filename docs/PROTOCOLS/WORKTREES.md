---
tags: [protocol, git, worktrees]
---

# WORKTREES.md — Git Worktrees (Slow-lane isolation)

Worktrees provide a clean, isolated working directory for risky/big tasks without stashing or branch juggling.

Related:
- [[docs/PROTOCOLS/LANES]]
- [[docs/PROTOCOLS/EXECPLAN_TEMPLATE]]
- [[docs/PROTOCOLS/PATCH_GATE]]

---

## Slow-lane rule (mandatory)

If the task is in **Slow** lane, do the work in a dedicated worktree.

---

## Quick start

From the main repo root:

```bash
# 1) pick names
TASK_SLUG="my_task"
BRANCH="slow/${TASK_SLUG}"
WT_DIR="../vault-workflow__${TASK_SLUG}"

# 2) create a new worktree + branch
git worktree add -b "${BRANCH}" "${WT_DIR}"

# 3) work inside the worktree
cd "${WT_DIR}"
git status
```

Notes:
- Place worktrees **outside** the repo folder (sibling directory).
- Keep one task per worktree/branch.

---

## Common commands

```bash
# list all worktrees
git worktree list

# remove a worktree (run from main repo or any worktree)
git worktree remove ../vault-workflow__my_task

# prune stale metadata (after deletes/moves)
git worktree prune
```

---

## Integration tips

- Write the ExecPlan inside the worktree (then commit/merge as usual).
- Run patch-gate commands from the worktree so `git apply` matches that working tree.
- When done: merge or open PR, then remove the worktree.

