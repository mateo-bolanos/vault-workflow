# probe-repl-vault-template — Orchestrator + Skills + Probe Toolbelt (Obsidian-friendly)

> A repo template for **Codex Exec** workflows: one main **Orchestrator** delegates work to **Skills** (sub-agents),
> while everyone uses a shared **Probe** toolbelt to **search → slice → verify** instead of reading huge contexts.

This repo is designed to be:
- **Agent-optimized**: explicit contracts, artifacts, summaries, evidence pointers.
- **Human-optimized**: Obsidian-style wiki links (`[[...]]`) that create a navigable graph.
- **Repo-agnostic**: the same structure works across projects (dashboards, web apps, APIs, scripts).

---

## Start here (Obsidian entry point)

Open `docs/INDEX.md` in Obsidian (`[[docs/INDEX]]`). It links to everything else.

---

## Key ideas

1. **Orchestrator owns the loop**
   - It decides which skill to run next, validates outputs, and stops when exit criteria are met.
   - It does **not** do deep work itself.

2. **Skills do the work**
   - Each skill writes:
     - outputs under `artifacts/`
     - a short, evidence-linked summary to `docs/skills/<skill>/SUMMARY.md`

3. **Probe-first context**
   - Nobody reads whole files by default.
   - Everyone uses the Probe toolbelt (`tools/probe/probe.mjs`) to:
     - `search` → find relevant locations
     - `open` / `section` → pull only the lines needed
     - `tree` / `stats` → understand structure cheaply

See: `docs/PROTOCOLS/VAULT_PROBE.md`

4. **Patch-gated repo edits (RLM-style)**
   - When a skill needs to create/edit repo files, it should generate a unified diff and apply it through `tools/repl/` (policy + `git apply --check`).
   - See: `docs/PROTOCOLS/PATCH_GATE.md`

---

## Repo layout

- `docs/`
  - `ORCHESTRATOR.md` — main agent contract + enforcement rules
  - `SKILLS_INDEX.md` — skill registry + invocation snippets
  - `PROTOCOLS/` — shared rules (probe-first, evidence format, run logs)
  - `skills/<skill>/SKILL.md` — prompt/contract for each skill
- `tools/probe/` — deterministic “search & slice” CLI
- `tools/repl/` — deterministic “suggest + patch-apply” executor (patch-gated writes)
- `artifacts/` — durable outputs + `_runs/` logs

---

## Using with Codex Exec (pattern)

Your Orchestrator can invoke skills like:

```bash
codex exec --skill docs/skills/02_context_researcher
codex exec --skill docs/skills/04_change_executor
```

And skills can run probe commands like:

```bash
node tools/probe/probe.mjs search --root . --q "TODO:" --ext ts,tsx,js
node tools/probe/probe.mjs section --path docs/ORCHESTRATOR.md --heading "## Rules"
```

---

## What to customize first

1. Update `docs/ORCHESTRATOR.md` exit criteria to match your project.
2. Add / remove skills from `docs/SKILLS_INDEX.md`.
3. Extend `tools/probe/probe.mjs` if you need extra subcommands.

---

## Inspiration / References

This repo is inspired by ideas from Recursive Language Models (RLMs):

- Project: `https://github.com/alexzhang13/rlm`
- Paper: `https://arxiv.org/abs/2512.24601`

---

## License

MIT — see `LICENSE`.
