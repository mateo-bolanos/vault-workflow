---
tags: [obsidian, human, navigation]
---

# OBSIDIAN_GUIDE.md — Human-friendly Linking (without hurting agents)

Obsidian features (graph/backlinks) are for humans, but we can structure notes so **agents also benefit**.

## What helps agents
- Small notes with clear headings
- Consistent folders (`docs/tasks`, `docs/research`, `docs/plans`, `docs/decisions`)
- Evidence pointers (`path:Lx-Ly`)
- Links between notes (`[[...]]`) so agents can jump directly (via `probe search` / `probe section`)

## What does NOT help agents (and can hurt)
- Giant “daily log” notes that grow forever
- Unstructured dumping of full command outputs into docs (put big logs in `artifacts/_runs/` instead)
- Relying on the visual graph alone (agents cannot see graphs)

## Linking conventions
- Prefer links to stable control-plane docs:
  - `[[docs/ORCHESTRATOR]]`
  - `[[docs/SKILLS_INDEX]]`
  - `[[docs/PROTOCOLS/VAULT_PROBE]]`
- For tasks:
  - `[[docs/tasks/<task_slug>]]`
  - `[[docs/research/<task_slug>]]`
  - `[[docs/plans/<task_slug>]]`
- For decisions:
  - `[[docs/decisions/<date>-<title>]]`

## Best practice
Treat docs as **index + explanation**, and artifacts as **raw truth**.

