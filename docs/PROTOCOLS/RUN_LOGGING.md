---
tags: [protocol, runs, logging]
---

# RUN_LOGGING.md — Run Logs & Artifacts Convention

Skills must write durable outputs that the Orchestrator can validate without reading long context.

Related:
- [[docs/PROTOCOLS/VAULT_PROBE]]
- [[docs/PROTOCOLS/EVIDENCE]]

---

## Required directory layout

Every skill run must create:

```
artifacts/_runs/<timestamp>_<skill_name>/
  COMMANDS.md
  LOG.txt              # or STDOUT.txt + STDERR.txt
  NOTES.md             # optional, but recommended
```

Optional:
- `DIFF.patch` — if you can capture a patch
- `FILES.json` — list of files created/modified
- `METRICS.json` — durations, counts, etc.

---

## Timestamp format

Recommended: `YYYY-MM-DDTHH-mm-ssZ` (safe for filenames)

Example:
`2026-01-12T19-04-33Z_02_context_researcher/`

---

## Artifact naming rules

- Prefer stable names:
  - `artifacts/research_findings.json`
  - `artifacts/test_results.json`
- When multiple versions exist, use suffixes:
  - `artifacts/test_results.v2.json`

---

## What the orchestrator checks

For each skill, Orchestrator should verify:
- expected files exist
- `SUMMARY.md` exists and cites evidence pointers
- the run log folder exists for the latest run

