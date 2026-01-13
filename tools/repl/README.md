# Executor CLI (`tools/repl/repl.mjs`)

Deterministic “executor” used for tight debug loops: **suggest patches** and **apply them through a single gated write path**.

## Key properties
- Read-only by default; the only repo-write operation is `patch apply`.
- Patch application is policy-checked (allow/deny lists, max touched files, destructive gating).
- Uses `git apply --check` before applying.

## Commands

### Suggest patches (read-only)

Replace a string (prints a unified diff to stdout):
```bash
node tools/repl/repl.mjs suggest replace --path docs/ORCHESTRATOR.md --find "Max iterations: 30" --replace "Max iterations: 20"
```

Set JSON values (prints a unified diff to stdout):
```bash
node tools/repl/repl.mjs suggest json-set --path package.json --set scripts.repl='"node tools/repl/repl.mjs"'
```

Write/replace a full file (creates it if missing; prints a unified diff to stdout):
```bash
cat <<'EOF' | node tools/repl/repl.mjs suggest write --path docs/notes/example.md --in -
# Example
Hello
EOF
```

### Apply patches (write-gated)

Check a patch (policy + `git apply --check`):
```bash
node tools/repl/repl.mjs patch check --patch /path/to/PATCH.diff
```

Apply a patch (runs `git apply --check` first):
```bash
node tools/repl/repl.mjs patch apply --patch /path/to/PATCH.diff
```

## Policy controls

Default allowlist (editable via `--allow`, repeatable):
- `apps/**`, `docs/**`, `artifacts/**`, `tools/**`, `src/**`, `.github/**`
- `README.md`, `package.json`, `.gitignore`, `LICENSE`

Default denylist (extend via `--deny`, repeatable; deny always wins):
- `.git/**`, `node_modules/**`, `dist/**`, `build/**`, `out/**`
- `.next/**`, `.turbo/**`, `coverage/**`

Other gates:
- `--max-files N` defaults to `10` (touching more requires `--force`)
- `--force` required for deletes and renames

## JSON output

With `--json`, all commands return a consistent shape:
```json
{
  "ok": true,
  "command": "patch apply",
  "touched": [{"path":"docs/x.md","status":"modified","hunks":2}],
  "blocked": [],
  "warnings": [],
  "gitAvailable": true
}
```

To log JSONL results, redirect stdout yourself:
```bash
node tools/repl/repl.mjs patch check --patch PATCH.diff --json >> artifacts/_runs/<ts>_skill/REPL.jsonl
```


## Typical Skill 99 workflow

```bash
node tools/repl/repl.mjs suggest replace --path docs/ORCHESTRATOR.md --find "Max iterations: 30" --replace "Max iterations: 20" > artifacts/_runs/<ts>_99_wildcard_debugger/PATCH.diff
node tools/repl/repl.mjs patch check --patch artifacts/_runs/<ts>_99_wildcard_debugger/PATCH.diff
node tools/repl/repl.mjs patch apply --patch artifacts/_runs/<ts>_99_wildcard_debugger/PATCH.diff
```
