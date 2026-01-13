# Probe toolbelt (`tools/probe/probe.mjs`)

Deterministic CLI used by all skills to support **search → slice → verify**.

## Quick help
```bash
node tools/probe/probe.mjs --help
```

## Common usage

### Search
```bash
node tools/probe/probe.mjs search --root . --q "export function" --ext ts,tsx
```

### Open a slice
```bash
node tools/probe/probe.mjs open --path src/index.ts --from 1 --to 120 --numbers
```

### Extract a markdown section
```bash
node tools/probe/probe.mjs section --path docs/ORCHESTRATOR.md --heading "## Global rules"
```

### Tree / stats
```bash
node tools/probe/probe.mjs tree --root . --depth 4
node tools/probe/probe.mjs stats --root . --json
```

### Recent runs
```bash
node tools/probe/probe.mjs recent --runs artifacts/_runs --max 10
```

## Notes
- The probe tool defaults to ignoring `node_modules`, `.git`, and common build output folders.
- Prefer JSON output (`--json`) when another script needs to parse results.
