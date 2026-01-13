---
tags: [protocol, evidence]
---

# EVIDENCE.md — Evidence Pointer Format

Evidence pointers make skill outputs verifiable without bloating context.

Related:
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/RUN_LOGGING]]

---

## Format

### File + line range (preferred)
```
relative/path/to/file.ext:L12-L48
```

Examples:
- `apps/web/components/Navbar.tsx:L40-L88`
- `docs/ORCHESTRATOR.md:L10-L34`

### File + single line
```
docs/README.md:L77
```

### Markdown heading (optional shortcut)
When line numbers are not available yet:
```
docs/decisions/auth.md#Decision
```

But skills should prefer line ranges using `probe open` or `probe section`.

---

## How to produce evidence pointers (recommended)

1) Find location:
```bash
node tools/probe/probe.mjs search --root . --q "some string"
```

2) Slice:
```bash
node tools/probe/probe.mjs open --path path/to/file --from 120 --to 160 --numbers
```

3) Cite:
Use the `Lx-Ly` range in your summaries.

---

## Where evidence must appear

Every `docs/skills/<skill>/SUMMARY.md` must include:
- at least 2 evidence pointers (when applicable)
- commands run (probe + tests)
- links/paths to created artifacts

