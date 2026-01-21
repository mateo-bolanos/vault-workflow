---
tags: [protocol, patch, repl, rlm]
---

# PATCH_GATE.md — Patch-gated Writes (repl)

This repo is designed for an **RLM-style “probe → patch → verify” loop**:

- **Probe-first** for context (use `tools/probe/`)
- Generate **small, reviewable patches**
- Apply changes through a **single write gate** (`tools/repl/ patch apply`)

Related:
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/RUN_LOGGING]]
- [[docs/PROTOCOLS/LANES]]
- [[tools/repl/README]]

---

## Rule (Slow lane): repo edits go through the patch gate

Patch-gated writes are **mandatory in Slow lane** (see [[docs/PROTOCOLS/LANES]]). In Standard/Micro lanes, use the patch gate when you want an explicit diff review checkpoint.

When a skill needs to **create or edit a repo file** (code, docs, durable artifacts), it should:

1) **Generate** a unified diff (read-only)
2) **Validate** the diff against policy + `git apply --check`
3) **Apply** the diff via the single gate

### Minimal loop

```bash
# 1) generate
node tools/repl/repl.mjs suggest replace --path docs/ORCHESTRATOR.md --find "Max iterations: 30" --replace "Max iterations: 20" > PATCH.diff

# 2) validate
node tools/repl/repl.mjs patch check --patch PATCH.diff

# 3) apply (the only write path inside repl)
node tools/repl/repl.mjs patch apply --patch PATCH.diff
```

---

## Creating / replacing whole files

Use `suggest write` (read-only) and pipe the desired content:

```bash
cat <<'EOF' | node tools/repl/repl.mjs suggest write --path docs/notes/example.md --in - > PATCH.diff
---
tags: [note]
---

# Example
Hello
EOF

node tools/repl/repl.mjs patch check --patch PATCH.diff
node tools/repl/repl.mjs patch apply --patch PATCH.diff
```

This pattern is useful for skills that **write new markdown or JSON outputs** under:

- `docs/**`
- `artifacts/**` (durable outputs; typically git-ignored)

---

## Policy & blocks

`tools/repl/` enforces an allow/deny policy **before** it runs `git apply`:

- **Allowlist** defaults to repo-relevant paths like `docs/**`, `tools/**`, `src/**`, `artifacts/**`
- **Denylist** blocks dangerous/irrelevant paths like `.git/**`, `node_modules/**`, build output folders, etc.

Deny always wins. Use `--allow` / `--deny` to tune, and `--force` for deletes/renames.

---

## Exception: capturing run logs

Run logs (under `artifacts/_runs/`) are often best captured via normal shell redirection (`>`, `2>`, `tee`) because:

- they can be large,
- they often contain raw command output.

That’s OK — the patch gate is primarily for **intentional repo edits** (code/docs/config + durable artifacts), not for capturing stdout/stderr.
