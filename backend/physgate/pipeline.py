"""Orchestrates schema → G1a → G1b (solve) → G2 → G3 and builds the result object."""

from __future__ import annotations

import math
import time
from dataclasses import asdict
from typing import Any

from physgate.gates import (
    GateResult,
    KnownReport,
    build_ledger,
    check_g1a,
    check_g1b,
    check_g2,
    check_schema,
)
from physgate.laws import LAW_LIBRARY_VERSION, Citation
from physgate.plugins import SimResult
from physgate.schema import Scene
from physgate.units import numbers_in_text

BADGES = {
    "cross_checked": "Solver and simulator agree on this reading of the problem.",
    "solved": "Computed from the laws the model chose; no independent simulation checked it.",
    "inconsistent": "Solver and simulator disagree on this reading of the problem.",
    "abstained": "PhysGate could not check this problem, so no answer is shown.",
}

LABEL_TEXT = {
    "cross_checked": "Cross-checked",
    "solved": "Solved (not cross-checked)",
    "inconsistent": "Inconsistent",
    "abstained": "Abstained",
}


def _fmt(v: float) -> str:
    if v == 0:
        return "0"
    a = abs(v)
    if 1e-3 <= a < 1e5:
        s = f"{v:.4g}"
    else:
        s = f"{v:.3e}"
    return s


def _unit_for_target(scene: Scene, cits: list[Citation]) -> str:
    for u in scene.unknowns:
        if u.symbol == scene.target.symbol:
            return u.unit
    for c in cits:
        for law_sym, scene_sym in c.bound_symbols().items():
            if scene_sym == scene.target.symbol:
                return c.law.symbols[law_sym]
    return ""


def _inspector(text: str, scene: Scene | None, cits: list[Citation], reports: list[KnownReport]) -> dict[str, Any]:
    if scene is None:
        return {"knowns": [], "unused_numbers": [], "target": None, "laws": [], "entities": [], "facts": []}
    used_syms: set[str] = set()
    for c in cits:
        used_syms.update(c.bound_symbols().values())
    knowns = []
    covered: list[tuple[int, int]] = []
    for r in reports:
        d = asdict(r)
        d["used"] = r.symbol in used_syms
        d["assumed"] = r.status == "constant"
        knowns.append(d)
        if r.start is not None:
            covered.append((r.start, r.end))
    unused = []
    for s, e, raw in numbers_in_text(text):
        if not any(a <= s < b for a, b in covered):
            unused.append({"start": s, "end": e, "text": raw, "reason": "not used by the scene"})
    # numbers whose known exists but no law uses it are also "unused" (L2)
    for k in knowns:
        if not k["used"] and k["start"] is not None:
            unused.append({"start": k["start"], "end": k["end"], "text": k["span"],
                           "reason": f"{k['symbol']} is read but no law uses it"})
    q = scene.target.question_span
    qpos = text.find(q) if q else -1
    sign = next((u.sign for u in scene.unknowns if u.symbol == scene.target.symbol), "any")
    return {
        "knowns": knowns,
        "unused_numbers": unused,
        "target": {"symbol": scene.target.symbol, "question_span": q, "start": qpos if qpos >= 0 else None,
                   "end": qpos + len(q) if qpos >= 0 else None, "sign": sign},
        "laws": [{"id": c.law.id, "cited": c.raw, "name": c.law.name, "equation": c.law.equation_text,
                  "bound_equation": c.bound_equation_text(), "validity": c.law.validity} for c in cits],
        "entities": [e.model_dump() for e in scene.entities],
        "facts": [f.model_dump() for f in scene.facts],
        "unknowns": [u.model_dump() for u in scene.unknowns],
    }


def _sim_json(sim: SimResult) -> dict[str, Any]:
    return {
        "values": sim.values,
        "trajectory": sim.trajectory,
        "series": [asdict(s) for s in sim.series],
        "events": sim.events,
        "meta": sim.meta,
    }


def run_gates(text: str, scene: Scene | None, *, parser_info: dict[str, Any],
              abstain_reason: str | None = None, edits: dict[str, float] | None = None) -> dict[str, Any]:
    t0 = time.perf_counter()
    gates: list[GateResult] = []
    cits: list[Citation] = []
    reports: list[KnownReport] = []
    label = "abstained"
    answer = None
    q_sym = q_sim = None
    sim: SimResult | None = None
    ledger: list[dict[str, str]] = []
    edits = {k: float(v) for k, v in (edits or {}).items() if math.isfinite(float(v))}

    original = scene
    if scene is not None and edits:
        data = scene.model_dump()
        for k in data["knowns"]:
            if k["symbol"] in edits:
                k["value_si"] = edits[k["symbol"]]
        scene = Scene.model_validate(data)

    def finish() -> dict[str, Any]:
        inspector = _inspector(text, scene, cits, reports)
        unit = _unit_for_target(scene, cits) if scene else ""
        return {
            "text": text,
            "scene": scene.model_dump() if scene else None,
            "original_scene": original.model_dump() if (original and edits) else None,
            "parser": parser_info,
            "law_library_version": LAW_LIBRARY_VERSION,
            "gates": [g.to_json() for g in gates],
            "label": label,
            "label_text": LABEL_TEXT[label],
            "badge_text": BADGES[label],
            "answer": answer if answer is None else {**answer, "unit": unit},
            "q_sym": q_sym,
            "q_sim": q_sim,
            "ledger": ledger,
            "inspector": inspector,
            "simulation": _sim_json(sim) if (sim is not None and label == "cross_checked") else None,
            "edited": bool(edits),
            "edits": edits,
            "latency_ms": round((time.perf_counter() - t0) * 1000, 1),
        }

    if scene is None:
        gates.append(GateResult("schema", "fail", "Scene schema",
                                abstain_reason or "The problem could not be written as a scene.",
                                fix="Try one of the six supported situations (projectile, incline, Atwood, "
                                    "collision, DC circuit, oscillator) or a single-formula problem."))
        return finish()

    g, cits = check_schema(scene, text)
    gates.append(g)
    if g.status == "fail":
        return finish()

    g, reports = check_g1a(original if original is not None else scene, text, edited=set(edits))
    # values reported to the inspector should be the edited ones
    if edits:
        for r in reports:
            if r.symbol in edits:
                r.value_si = edits[r.symbol]
    gates.append(g)
    if g.status == "fail":
        return finish()

    g, q_sym, _sol = check_g1b(scene, cits)
    gates.append(g)
    if g.status == "fail" or q_sym is None:
        return finish()

    g, q_sim, sim = check_g2(scene, q_sym)
    gates.append(g)
    ledger = build_ledger(scene, cits, sim)
    gates.append(GateResult("G3", "pass", "G3 · Assumption ledger",
                            f"{len(ledger)} idealizations recorded beside the answer."))
    if g.status == "pass":
        label = "cross_checked"
    elif g.status == "fail":
        label = "inconsistent"
    else:
        label = "solved"
    answer = {"symbol": scene.target.symbol, "value": q_sym, "display": _fmt(q_sym)}
    if label == "inconsistent":
        answer["sim_value"] = q_sim
        answer["sim_display"] = _fmt(q_sim) if q_sim is not None else None
    return finish()
