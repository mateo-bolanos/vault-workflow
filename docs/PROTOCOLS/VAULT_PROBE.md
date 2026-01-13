---
tags: [protocol, probe, context]
---

# VAULT_PROBE.md — Probe-first Context Protocol

This protocol is mandatory for:
- Orchestrator
- all Skills

Goal: **minimize context load** by using deterministic tools to retrieve only the evidence needed.

Related:
- [[docs/PROTOCOLS/EVIDENCE]]
- [[docs/PROTOCOLS/RUN_LOGGING]]
- [[docs/PROTOCOLS/SKILL_WRITING]]

---

## Core rule

> **Never read a whole file by default.**
> Always: **search → slice → verify**.

### Search
Use the probe tool to locate candidates.

### Slice
Open only the smallest relevant range (lines or markdown section).

### Verify
Prefer evidence and re-checking over guessing.

---

## Toolbelt: `tools/probe/probe.mjs`

Reference: [[tools/probe/README]]

Run via:

```bash
node tools/probe/probe.mjs --help
```

### Recommended subcommands (use these first)
- `search` — find matching lines across files
- `open` — open a line range from a file
- `section` — extract a markdown section by heading
- `headings` — list headings with line numbers (markdown)
- `tree` — lightweight directory tree
- `stats` — file-type counts and sizes
- `recent` — summarize recent runs under `artifacts/_runs`

---

## Practical rules (to avoid context bloat)

- Prefer **one search** + **2–4 slices** over opening large files.
- Default slice size: **≤ 120 lines** (unless strictly necessary).
- If you need more, open adjacent ranges instead of dumping the whole file.
- When citing evidence, use [[docs/PROTOCOLS/EVIDENCE]] format: `path:Lx-Ly`.

---

## Examples

### 1) Find where a component is defined (TS/React)
```bash
node tools/probe/probe.mjs search --root . --q "export function Navbar" --ext ts,tsx
```

Then open the minimal slice:
```bash
node tools/probe/probe.mjs open --path apps/web/components/Navbar.tsx --from 1 --to 120 --numbers
```

### 2) Find a decision in docs
```bash
node tools/probe/probe.mjs search --root docs --q "parity contract" --ext md
```

Open only the relevant section:
```bash
node tools/probe/probe.mjs section --path docs/decisions/2026-01-12-parity.md --heading "## Decision"
```

### 3) Use headings to avoid scrolling
```bash
node tools/probe/probe.mjs headings --path docs/ORCHESTRATOR.md
```

---

## Writing back (mandatory)

When a skill learns something important, it must:
1) write a note (or update an existing note)
2) include evidence pointers + the probe commands used

This keeps the vault useful without forcing other skills to reread everything.
