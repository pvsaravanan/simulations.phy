# Simulations.phy (PhysGate MVP)

An interactive physics platform: type a physics problem in plain words and watch it play out as a
live simulation. Every number is traced back to your own words, the answer is checked by an independent
simulator, and each result carries one of four honest labels: **Cross-checked**, **Solved (not
cross-checked)**, **Inconsistent**, or **Abstained**. Problems PhysGate can't check are refused, never
guessed. Today it covers motion, forces, collisions, oscillations and electric circuits.

## Sample simulation

*"A ball is kicked from level ground at 20 m/s at an angle of 30° above the horizontal. Find the
horizontal range."*

<p align="center">
  <img src="docs/sample-simulation.gif" width="716"
       alt="Projectile simulation: the ball flies 35.31 m; dragging the launch angle from 30° to 67.5° reshapes the arc live while the cross-checked range updates">
</p>

The law (R = v₀²·sin2θ/g) and an independent simulator that never sees that law both give
**R = 35.31 m**, so the result is labelled **Cross-checked**. Drag the angle slider and everything
re-runs live: the launch arrow rotates, the arc and range bracket reshape, and the answer counts to its
new value (28.83 m at 67.5°), then the ball is thrown again at the new angle.

### The workbench

Every number in the answer traces back to the words it came from (yellow highlights), the scene
inspector shows how each known was read, and the gate list explains the label.

![Workbench for the projectile problem: highlighted problem text, scene inspector, cross-checked result and canvas](docs/workbench.png)

### The law library

Each of the 28 laws has a page with a brief, a plain-language explanation, a worked example and a live
simulation that steps the motion from forces alone and compares it with the law. Here, the
small-angle pendulum law is pushed past its validity condition: at a 60° release the simulated period
(2.153 s) is 6.8% longer than the law's 2.006 s, and the page says why.

<p align="center">
  <img src="docs/law.png" width="560"
       alt="Pendulum law page at 60°: law predicts 2.006 s, simulation measures 2.153 s, with a warning that the small-angle condition fails">
</p>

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
- `backend/physgate/law_docs.py` — brief, explanation, worked example and common mistakes for each law
  (a test checks every law is covered)
- `frontend/src/` — React + Tailwind UI; `workbench/` holds the canvas renderers, clock, live plot,
  problem panel and gate/ledger/inspector panels
- `frontend/src/lawlab/` — the law-page simulations: RK4 integrator and circuit relaxation
  (`physics.ts`), runs (`sims.ts`), one demo per law (`demos.ts`) and drawings (`draw.ts`)
- `frontend/src/lib/morph.ts` — eases the picture between results so slider changes animate
- `docs/` — README images
