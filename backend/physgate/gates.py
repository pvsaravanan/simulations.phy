"""PhysGate: deterministic checks on a parsed scene.

schema  — the scene is well-formed and cites only library laws
G1a     — every known's value re-parses from its own text span
G1b     — the cited laws + knowns pin the target to exactly one value (SymPy)
G2      — an independent simulator plug-in reproduces the target
G3      — assumption ledger (always passes)

Pure functions; no I/O.
"""

from __future__ import annotations

import concurrent.futures as cf
import math
import re
from dataclasses import asdict, dataclass, field
from typing import Any, Literal

import sympy as sp

from physgate.laws import Citation, CitationError, parse_citation
from physgate.plugins import REGISTRY, SimResult, Unsupported
from physgate.schema import Scene
from physgate.units import CONSTANTS, parse_span, si_dim

G1A_REL_TOL = 1e-6
G1B_TIMEOUT_S = 10.0
G2_REL_TOL = 1e-3
G2_ABS_TOL = 1e-6

Status = Literal["pass", "fail", "skip"]


@dataclass
class GateResult:
    gate: str
    status: Status
    title: str
    reason: str
    fix: str | None = None
    spans: list[str] = field(default_factory=list)
    detail: dict[str, Any] = field(default_factory=dict)

    def to_json(self) -> dict:
        return asdict(self)


# --------------------------------------------------------------------------- schema

_SYM = re.compile(r"^[A-Za-z][A-Za-z0-9_]*$")


def check_schema(scene: Scene, text: str) -> tuple[GateResult, list[Citation]]:
    title = "Scene schema"
    cits: list[Citation] = []
    for raw in scene.laws:
        try:
            cits.append(parse_citation(raw))
        except CitationError as e:
            return GateResult("schema", "fail", title, f"The model cited an unknown law: {e}.",
                              fix="Rephrase the problem so it matches one of the supported situations."), []
    if not cits:
        return GateResult("schema", "fail", title, "The scene cites no laws, so nothing can be solved.",
                          fix="Rephrase the problem so the question is about one of the supported situations."), []
    for sym in [k.symbol for k in scene.knowns] + [u.symbol for u in scene.unknowns] + [scene.target.symbol]:
        if not _SYM.match(sym):
            return GateResult("schema", "fail", title, f"'{sym}' is not a valid symbol name."), []
    seen = set()
    for k in scene.knowns:
        if k.symbol in seen:
            return GateResult("schema", "fail", title, f"The symbol {k.symbol} is given two values.",
                              fix="Make sure each quantity is stated once."), []
        seen.add(k.symbol)
    if not math.isfinite(sum(k.value_si for k in scene.knowns)):
        return GateResult("schema", "fail", title, "A known value is not a finite number."), []
    return GateResult("schema", "pass", title, "Scene validates against schema 1.0 and cites library laws only.",
                      detail={"laws": [c.raw for c in cits]}), cits


# --------------------------------------------------------------------------- G1a

@dataclass
class KnownReport:
    symbol: str
    value_si: float
    unit: str
    span: str
    start: int | None
    end: int | None
    status: str          # ok | constant | edited | span_missing | no_number | many_numbers | unit_mismatch | mismatch | bad_constant
    parsed_value: float | None = None
    sign_from_words: bool = False
    message: str = ""
    entity: str | None = None


def _rel_close(a: float, b: float, rel: float) -> bool:
    return abs(a - b) <= rel * max(abs(a), abs(b), 1e-300)


def check_g1a(scene: Scene, text: str, edited: set[str] | None = None) -> tuple[GateResult, list[KnownReport]]:
    edited = edited or set()
    reports: list[KnownReport] = []
    failures: list[KnownReport] = []
    for k in scene.knowns:
        rep = KnownReport(k.symbol, k.value_si, k.unit, k.span, None, None, "ok", entity=k.entity)
        if k.span.strip().lower() == "constant":
            const = CONSTANTS.get(k.symbol)
            if const is None:
                rep.status, rep.message = "bad_constant", f"{k.symbol} is not on the constants whitelist"
            elif not any(_rel_close(k.value_si, v, G1A_REL_TOL) for v in const[1]):
                rep.status, rep.message = "bad_constant", f"{k.symbol} = {k.value_si:g} is not the standard value"
            else:
                rep.status, rep.message = "constant", f"assumed constant ({const[2]})"
            reports.append(rep)
            if rep.status == "bad_constant":
                failures.append(rep)
            continue
        pos = text.find(k.span)
        if pos >= 0:
            rep.start, rep.end = pos, pos + len(k.span)
        if k.symbol in edited:
            rep.status, rep.message = "edited", "changed with a slider (your changes)"
            reports.append(rep)
            continue
        if pos < 0:
            rep.status, rep.message = "span_missing", f"the quoted text “{k.span}” is not in the problem"
        else:
            qs = parse_span(k.span)
            if not qs:
                rep.status, rep.message = "no_number", f"“{k.span}” holds no number, so {k.symbol} is implied by words"
            elif len(qs) > 1:
                rep.status, rep.message = "many_numbers", f"“{k.span}” holds more than one number"
            else:
                q = qs[0]
                rep.parsed_value = q.value
                want_dim = si_dim(k.unit)
                if want_dim is None or want_dim != q.dim:
                    rep.status = "unit_mismatch"
                    rep.message = f"the text gives {q.unit_text or 'no unit'} but the scene says {k.unit or 'no unit'}"
                elif q.explicit_sign:
                    if not _rel_close(q.value, k.value_si, G1A_REL_TOL):
                        rep.status, rep.message = "mismatch", f"text says {q.value:.6g}, scene says {k.value_si:.6g}"
                else:
                    if not _rel_close(abs(k.value_si), q.value, G1A_REL_TOL):
                        rep.status, rep.message = "mismatch", f"text says {q.value:.6g}, scene says {k.value_si:.6g}"
                    elif k.value_si < 0:
                        rep.sign_from_words = True
                        rep.message = "sign taken from the words (direction), not from the number"
        reports.append(rep)
        if rep.status not in ("ok", "constant", "edited"):
            failures.append(rep)

    title = "G1a · Grounding"
    if scene.target.question_span and text.find(scene.target.question_span) < 0:
        return GateResult("G1a", "fail", title,
                          f"The question “{scene.target.question_span}” is not quoted from the problem text.",
                          fix="Ask the question explicitly, e.g. “Find the range.”",
                          spans=[scene.target.question_span]), reports
    if failures:
        f = failures[0]
        fixes = {
            "no_number": f"Write {f.symbol} as a number with its unit.",
            "span_missing": "Paste the problem exactly as written and try again.",
            "many_numbers": "Put each quantity in its own phrase.",
            "unit_mismatch": "Check the unit written next to the number.",
            "mismatch": "Check the number in the text; the reading disagrees with it.",
            "bad_constant": "State the constant's value in the problem text.",
        }
        return GateResult("G1a", "fail", title,
                          f"{f.symbol}: {f.message}.", fix=fixes.get(f.status),
                          spans=[x.span for x in failures],
                          detail={"failed": [x.symbol for x in failures]}), reports
    return GateResult("G1a", "pass", title,
                      f"All {len(reports)} knowns re-parse from their own words (within 1e-6).",
                      detail={"checked": len(reports)}), reports


# --------------------------------------------------------------------------- G1b

def _num(v) -> float | None:
    try:
        c = complex(sp.N(v, 30))
    except (TypeError, ValueError):
        return None
    if abs(c.imag) > 1e-9 * max(1.0, abs(c.real)):
        return None
    return c.real


def _solve(scene: Scene, cits: list[Citation]) -> dict[str, Any]:
    eqs = [c.eq() for c in cits]
    known = {sp.Symbol(k.symbol): sp.Float(k.value_si, 30) for k in scene.knowns}
    target = sp.Symbol(scene.target.symbol)
    if target in known:
        return {"ok": False, "why": "known_target"}
    sub = []
    for e in eqs:
        s = e.subs(known)
        if s is sp.true:
            continue
        if s is sp.false:
            return {"ok": False, "why": "contradiction"}
        sub.append(s)
    free = sorted(set().union(*(e.free_symbols for e in sub)) if sub else set(), key=str)
    if target not in free:
        return {"ok": False, "why": "target_absent"}
    sols = sp.solve(sub, free, dict=True)
    signs = {u.symbol: u.sign for u in scene.unknowns}
    vals: list[float] = []
    full: list[dict[str, float]] = []
    undetermined = False
    for sol in sols:
        if target not in sol:
            undetermined = True
            continue
        tv = sol[target]
        if tv.free_symbols:
            undetermined = True
            continue
        x = _num(tv)
        if x is None:
            continue
        good = True
        numeric: dict[str, float] = {}
        for s, v in sol.items():
            if v.free_symbols:
                continue
            n = _num(v)
            if n is None:
                good = False
                break
            numeric[str(s)] = n
            sg = signs.get(str(s), "any")
            if (sg == "positive" and n <= 0) or (sg == "negative" and n >= 0):
                good = False
                break
        if good:
            vals.append(x)
            full.append(numeric)
    distinct: list[float] = []
    for v in vals:
        if not any(_rel_close(v, d, 1e-9) or abs(v - d) < 1e-12 for d in distinct):
            distinct.append(v)
    return {"ok": len(distinct) == 1, "values": distinct, "undetermined": undetermined, "full": full,
            "free": [str(s) for s in free], "n_raw": len(sols)}


_POOL = cf.ThreadPoolExecutor(max_workers=4)


def check_g1b(scene: Scene, cits: list[Citation]) -> tuple[GateResult, float | None, dict[str, float]]:
    title = "G1b · Determinability"
    fut = _POOL.submit(_solve, scene, cits)
    try:
        r = fut.result(timeout=G1B_TIMEOUT_S)
    except cf.TimeoutError:
        return GateResult("G1b", "fail", title, "The symbolic solve did not finish within 10 s.",
                          fix="Simplify the problem or split it into parts."), None, {}
    except Exception as e:  # sympy can raise on odd systems
        return GateResult("G1b", "fail", title, f"The cited laws could not be solved ({type(e).__name__}).",
                          fix="Rephrase the problem so it matches one supported situation."), None, {}
    t = scene.target.symbol
    if r.get("why") == "known_target":
        return GateResult("G1b", "fail", title, f"The target {t} is also listed as a known."), None, {}
    if r.get("why") == "contradiction":
        return GateResult("G1b", "fail", title, "The knowns contradict one of the cited laws.",
                          fix="Check the numbers in the problem."), None, {}
    if r.get("why") == "target_absent":
        return GateResult("G1b", "fail", title, f"None of the cited laws involves the target {t}, so it cannot be found.",
                          fix="Ask for one quantity the problem determines."), None, {}
    if r["ok"]:
        q = r["values"][0]
        sol = r["full"][0] if r["full"] else {}
        return GateResult("G1b", "pass", title, f"The laws and knowns give exactly one value of {t}.",
                          detail={"q_sym": q, "solution": sol}), q, sol
    if not r["values"]:
        if r["undetermined"]:
            return GateResult("G1b", "fail", title, f"Not enough information: {t} is not pinned down by the given values.",
                              fix="Add the missing quantity to the problem as a number.",
                              detail={"free": r["free"]}), None, {}
        return GateResult("G1b", "fail", title, f"No value of {t} satisfies the laws with the stated signs.",
                          fix="Check the directions and signs in the problem."), None, {}
    return GateResult("G1b", "fail", title,
                      f"More than one answer: {t} could be " + " or ".join(f"{v:.4g}" for v in r["values"][:4]) + ".",
                      fix="Say which case the question means (e.g. the smaller angle).",
                      detail={"values": r["values"]}), None, {}


# --------------------------------------------------------------------------- G2

def check_g2(scene: Scene, q_sym: float) -> tuple[GateResult, float | None, SimResult | None]:
    title = "G2 · Cross-check"
    plugin = REGISTRY.get(scene.family)
    if plugin is None:
        return GateResult("G2", "skip", title, "No simulator plug-in for formula-only problems."), None, None
    swl = scene.without_laws()
    ok, why = plugin.can_simulate(swl)
    t = scene.target.symbol
    if ok and scene.family != "dc_circuit" and t not in plugin.supported_targets:
        ok, why = False, f"the {scene.family} plug-in does not report {t}"
    if not ok:
        return GateResult("G2", "skip", title, f"The simulator could not run: {why}."), None, None
    try:
        sim = plugin.simulate(swl)
    except Unsupported as e:
        return GateResult("G2", "skip", title, f"The simulator could not run: {e}."), None, None
    q_sim = sim.q(t)
    if q_sim is None:
        return GateResult("G2", "skip", title, f"The simulator does not report {t} for this scene."), None, sim
    diff = abs(q_sym - q_sim)
    tol = G2_REL_TOL * max(abs(q_sym), abs(q_sim)) + G2_ABS_TOL
    detail = {"q_sym": q_sym, "q_sim": q_sim, "diff": diff, "tol": tol,
              "rel": diff / max(abs(q_sym), abs(q_sim), 1e-300)}
    if diff <= tol:
        return GateResult("G2", "pass", title,
                          f"Solver {q_sym:.6g} and simulator {q_sim:.6g} agree (difference {detail['rel']:.1e} relative).",
                          detail=detail), q_sim, sim
    return GateResult("G2", "fail", title,
                      f"Solver gives {q_sym:.6g} but the simulator gives {q_sim:.6g} "
                      f"({detail['rel'] * 100:.2g}% apart, limit 0.1%).",
                      fix="A law the model chose may not fit this situation; read the ledger for idealizations.",
                      detail=detail), q_sim, sim


# --------------------------------------------------------------------------- G3

def build_ledger(scene: Scene, cits: list[Citation], sim: SimResult | None) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    seen: set[str] = set()

    def add(text: str, source: str):
        key = text.strip().lower()
        if key and key not in seen:
            seen.add(key)
            out.append({"text": text.strip(), "source": source})

    for a in scene.assumptions:
        add(a, "parser")
    for c in cits:
        for i in c.law.idealizations:
            add(i, f"law · {c.law.id}")
    if sim:
        for a in sim.assumptions:
            add(a, f"simulator · {scene.family}")
    return out
