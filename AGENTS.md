# AGENTS.md

Instructions for AI agents working in this repository.

Before any work, read [HANDOFF.md](HANDOFF.md): project state, decisions already made, and open items. When you finish a change, update its "Current state", "Open items" and "Change log" in the same pull request.

## Git workflow

- Always create a new branch for changes. Never commit directly to `main`.
- After a branch is merged, delete it.
- When a run loops, stalls, or fails repeatedly, follow `.agents/skills/agent-introspection-debugging/SKILL.md` instead of retrying blindly.

## Tooling (mandatory)

- Node: use `pnpm` only. Never use npm, yarn, or bun, and never commit their lockfiles. Commit `pnpm-lock.yaml`.
- JavaScript/TypeScript linting: use `oxlint` only (`pnpm add -D oxlint`, run `pnpm exec oxlint`). Do not add ESLint or Biome.
- TypeScript type checking: `tsconfig.json` must enable `strict`. Install `pnpm add -D oxlint-tsgolint typescript` and run `pnpm exec oxlint --type-aware --type-check`. For `.vue` files also run `pnpm exec vue-tsc --noEmit` (needs `typescript@6`).
- Python: use `uv` only (`uv add`, `uv add --dev`, `uv run`, `uv sync`). Never use pip, poetry, pdm, pipenv, or `requirements.txt`. Commit `uv.lock`.
- Python linting and formatting: use `ruff` only (`uv add --dev ruff`, run `uv run ruff check` and `uv run ruff format`). Do not add black, flake8, isort, or pylint. Require type annotations (ruff `ANN` rules).
- Python type checking: use `ty` only (`uv add --dev ty`, run `uv run ty check --error-on-warning`). Do not add mypy or pyright.
- Dead code: `knip` for JS/TS (`pnpm add -D knip`) and `vulture` for Python (`uv add --dev vulture`, min confidence 60). Delete unused files, exports, dependencies, functions, and classes instead of suppressing them. The only allowed exceptions: tools that hook scripts call go in `knip.json` `ignoreDependencies`; framework entry points (route decorators, fixtures) go in `[tool.vulture]` in `pyproject.toml`. No vulture whitelist files.
- Do not disable lint rules, add ignore comments, or loosen configs to make a check pass. Fix the code.
- Source files are capped at 900 counted lines (blank lines and comments excluded). Include `.vue`. Exclude `tests/`. Split the file; never disable `max-lines`.
- Never bypass git hooks with `--no-verify`.

## Security

- Never leave credentials, API keys, or secrets in source files.
- Never commit or push `.env` files.
- Never read `.env` files.
- For auth, input, secrets, APIs, and sensitive features, follow `.agents/skills/security-audit/SKILL.md`.

## UI languages (German and English)

- The UI supports German and English, always. Every change that adds or changes visible UI text includes both languages in the same commit: no commit leaves one language behind.
- UI text lives only in `frontend/src/i18n/locales/de.ts` (source of truth) and `en.ts`. Never hard-code visible text in components; read it with `useI18n()`.
- Numbers, money and percentages on screen go through the locale formatters (`fmt` from `useI18n()`), never a fixed locale.
- Stay German in both languages: tender texts, law excerpts, and the letter to the bidder. If such German text appears in the English UI, the screen must say so.
- Before you push a UI change, switch to DE and to EN and check that the screen shows no missing or mixed-language labels. `corepack pnpm lint` catches a key missing from `en.ts`, because `en.ts` is typed from `de.ts`.

## Comments

- Do not add comments in source code (including JSDoc and inline narration).
- Names, structure, and tests must make intent obvious.
- Allowed: shebang lines and required license or legal headers.
- For naming, readability, immutability, and code-quality review, follow `.agents/skills/coding-standards/SKILL.md`.
- For REST contracts (resources, status codes, pagination, versioning), follow `.agents/skills/api-design/SKILL.md`.

## Documentation Rules (Docs-as-Code)

- For PRD, Arc42, and ADRs, follow `docs/AGENTS.md`.
- To turn a feature or PRD discussion into those files, interview with `.agents/skills/product-capability/SKILL.md`. Do not invent answers.
- ALWAYS add YAML Frontmatter to any Markdown file created or updated in `docs/`.
- Required fields for Frontmatter:

```yaml
---
title: "Clear Title"
type: "architecture-concept | adr | prd | guide"
status: "draft | active | deprecated"
tags: ["tag1", "tag2"]
created: "YYYY-MM-DD"
---
```
