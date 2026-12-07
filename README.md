# Simulations.phy (PhysGate MVP)

Type a mechanics or DC-circuit problem; PhysGate turns it into a Physical Scene Spec, runs the gates
(schema → G1a grounding → G1b determinability → G2 independent-simulator cross-check → G3 assumption
ledger), and shows one of four honest labels: **Cross-checked**, **Solved (not cross-checked)**,
**Inconsistent**, or **Abstained**.

## Run

```bash
# backend (Python 3.13, uv)
cd backend
uv run uvicorn physgate.api:app --port 8000

# frontend (Node 22.12+; `nvm use` reads frontend/.nvmrc)
cd frontend
nvm use
npm install
npm run dev          # http://localhost:5173  (proxies /api → :8000)
```

The 33 curated examples work offline (hand-checked gold scenes). Free-text problems are parsed by
Claude **through your local Claude Code login**: the backend runs `claude -p --json-schema ...`
headless, with no tools, no MCP servers and no settings or CLAUDE.md, in an empty temp dir. No API key
is needed; just have `claude` installed and signed in (`claude auth status`). Each parse uses your
Claude Code plan's usage.

Environment:
- `PHYSGATE_PARSER_BACKEND`: `claude_code` (default) or `api` (anthropic SDK; needs `ant auth login`
  or `ANTHROPIC_API_KEY`)
- `PHYSGATE_CLAUDE_BIN`: path to `claude` if it is not on `PATH`
- `PHYSGATE_CLAUDE_TIMEOUT`: seconds, default 180
- `PHYSGATE_MODEL` (default `claude-opus-5-5`), `PHYSGATE_EFFORT` (default `low`)
- `PHYSGATE_DB`: SQLite path, default `backend/physgate.db`
- `PHYSGATE_API`: frontend proxy target

## Test

```bash
cd backend && uv run pytest
```

## Layout

- `backend/physgate/` — schema, units, law library, parser, gates, pipeline, store, API
- `backend/physgate/plugins/` — independent simulators (projectile, incline, Atwood, collision,
  DC circuit, oscillator); they never import the law library (enforced by a test)
- `frontend/src/` — React + Tailwind UI; `workbench/` holds the canvas renderers, clock, live plot,
  problem panel and gate/ledger/inspector panels
