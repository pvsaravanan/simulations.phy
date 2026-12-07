"""Law library v1.0 — 28 laws.

Each law has an ID, a SymPy equation over its own symbol names, a validity
condition, a plain-words name (shown in the L4 view), the idealizations it
carries into the G3 ledger, and its siblings (used by fault injection to plant
wrong-law errors).

A scene cites a law as ``id`` or ``id[sym=scene_sym,...]`` to rename symbols.
Simulator plug-ins must never import this module.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field

import sympy as sp

LAW_LIBRARY_VERSION = "1.0"


@dataclass(frozen=True)
class Law:
    id: str
    name: str
    lhs: str
    rhs: str
    symbols: dict[str, str]               # symbol -> SI unit
    validity: str
    idealizations: tuple[str, ...] = ()
    siblings: tuple[str, ...] = ()
    family: str = "general"

    @property
    def equation_text(self) -> str:
        return f"{self.lhs} = {self.rhs}"

    def sympy_eq(self, bind: dict[str, str] | None = None) -> sp.Eq:
        bind = bind or {}
        local = {s: sp.Symbol(bind.get(s, s)) for s in self.symbols}
        local.update({"pi": sp.pi, "sin": sp.sin, "cos": sp.cos, "sqrt": sp.sqrt, "tan": sp.tan})
        return sp.Eq(sp.sympify(self.lhs, locals=local), sp.sympify(self.rhs, locals=local))


_L = Law
LAWS: dict[str, Law] = {law.id: law for law in [
    # --- constant-acceleration kinematics ---------------------------------
    _L("kin.v_uat", "velocity after constant acceleration", "v", "u + a*t",
       {"v": "m/s", "u": "m/s", "a": "m/s^2", "t": "s"}, "acceleration is constant",
       ("constant acceleration",), ("kin.s_uat", "kin.v2_uas"), "kinematics"),
    _L("kin.s_uat", "displacement under constant acceleration", "s", "u*t + a*t**2/2",
       {"s": "m", "u": "m/s", "a": "m/s^2", "t": "s"}, "acceleration is constant",
       ("constant acceleration",), ("kin.v_uat", "kin.s_rest"), "kinematics"),
    _L("kin.v2_uas", "speed–distance relation under constant acceleration", "v**2", "u**2 + 2*a*s",
       {"v": "m/s", "u": "m/s", "a": "m/s^2", "s": "m"}, "acceleration is constant",
       ("constant acceleration",), ("kin.v_rest", "kin.s_uat"), "kinematics"),
    _L("kin.s_rest", "distance covered from rest", "s", "a*t**2/2",
       {"s": "m", "a": "m/s^2", "t": "s"}, "starts from rest; acceleration is constant",
       ("starts from rest", "constant acceleration"), ("kin.s_uat",), "kinematics"),
    _L("kin.v_rest", "speed reached from rest after a distance", "v**2", "2*a*s",
       {"v": "m/s", "a": "m/s^2", "s": "m"}, "starts from rest; acceleration is constant",
       ("starts from rest", "constant acceleration"), ("kin.v2_uas",), "kinematics"),
    # --- projectile ---------------------------------------------------------
    _L("proj.range_level", "range of a projectile on level ground", "R", "v0**2*sin(2*theta)/g",
       {"R": "m", "v0": "m/s", "theta": "rad", "g": "m/s^2"},
       "launch and landing at the same height; no air resistance",
       ("no air resistance", "level ground", "point mass"), ("proj.max_height", "proj.time_level"), "projectile"),
    _L("proj.max_height", "maximum height above the launch point", "H", "v0**2*sin(theta)**2/(2*g)",
       {"H": "m", "v0": "m/s", "theta": "rad", "g": "m/s^2"}, "no air resistance",
       ("no air resistance", "point mass"), ("proj.range_level",), "projectile"),
    _L("proj.time_level", "time of flight on level ground", "T", "2*v0*sin(theta)/g",
       {"T": "s", "v0": "m/s", "theta": "rad", "g": "m/s^2"},
       "launch and landing at the same height; no air resistance",
       ("no air resistance", "level ground"), ("proj.range_level", "proj.horiz_time"), "projectile"),
    _L("proj.horiz_time", "fall time for a horizontal launch from a height", "h", "g*T**2/2",
       {"h": "m", "g": "m/s^2", "T": "s"}, "launched horizontally; no air resistance",
       ("no air resistance", "launched horizontally"), ("proj.time_level",), "projectile"),
    _L("proj.horiz_range", "horizontal distance at constant horizontal speed", "R", "v0*T",
       {"R": "m", "v0": "m/s", "T": "s"}, "horizontal velocity is constant (no air resistance)",
       ("no air resistance",), ("proj.range_level",), "projectile"),
    # --- incline -----------------------------------------------------------
    _L("incline.newton2_frictionless", "Newton's second law along a frictionless slope", "a", "g*sin(theta)",
       {"a": "m/s^2", "g": "m/s^2", "theta": "rad"}, "surface is frictionless",
       ("frictionless surface", "point mass"), ("incline.newton2_kinetic",), "incline"),
    _L("incline.newton2_kinetic", "Newton's second law along a slope with kinetic friction",
       "a", "g*(sin(theta) - mu_k*cos(theta))",
       {"a": "m/s^2", "g": "m/s^2", "theta": "rad", "mu_k": "1"},
       "block is sliding down; kinetic friction coefficient is constant",
       ("constant friction coefficient", "point mass"), ("incline.newton2_frictionless",), "incline"),
    # --- Atwood ------------------------------------------------------------
    _L("atwood.accel", "acceleration of an ideal Atwood machine", "a", "(m1 - m2)*g/(m1 + m2)",
       {"a": "m/s^2", "m1": "kg", "m2": "kg", "g": "m/s^2"},
       "massless inextensible rope; massless frictionless pulley; m1 is the heavier mass",
       ("massless rope", "inextensible rope", "massless frictionless pulley"), ("atwood.tension",), "atwood"),
    _L("atwood.tension", "rope tension in an ideal Atwood machine", "T", "2*m1*m2*g/(m1 + m2)",
       {"T": "N", "m1": "kg", "m2": "kg", "g": "m/s^2"},
       "massless inextensible rope; massless frictionless pulley",
       ("massless rope", "inextensible rope", "massless frictionless pulley"), ("atwood.accel",), "atwood"),
    # --- collision ---------------------------------------------------------
    _L("coll.momentum", "conservation of momentum in 1-D", "m1*u1 + m2*u2", "m1*v1 + m2*v2",
       {"m1": "kg", "m2": "kg", "u1": "m/s", "u2": "m/s", "v1": "m/s", "v2": "m/s"},
       "no external horizontal force during the collision",
       ("no external force during impact", "1-D motion"), ("coll.perfectly_inelastic",), "collision"),
    _L("coll.elastic_rel", "relative speed reverses in an elastic collision", "v2 - v1", "u1 - u2",
       {"v1": "m/s", "v2": "m/s", "u1": "m/s", "u2": "m/s"}, "collision is perfectly elastic",
       ("perfectly elastic collision",), ("coll.momentum",), "collision"),
    _L("coll.perfectly_inelastic", "bodies move together after a perfectly inelastic collision",
       "(m1 + m2)*v", "m1*u1 + m2*u2",
       {"m1": "kg", "m2": "kg", "u1": "m/s", "u2": "m/s", "v": "m/s"},
       "bodies stick together; no external force during impact",
       ("bodies stick together", "no external force during impact"), ("coll.momentum",), "collision"),
    # --- DC circuits -------------------------------------------------------
    _L("dc.ohm", "Ohm's law", "V", "I*R", {"V": "V", "I": "A", "R": "ohm"}, "ohmic resistor at constant temperature",
       ("ideal ohmic resistors",), ("dc.power",), "dc_circuit"),
    _L("dc.series2", "two resistors in series", "R_eq", "R1 + R2", {"R_eq": "ohm", "R1": "ohm", "R2": "ohm"},
       "same current through both resistors", ("ideal wires",), ("dc.parallel2", "dc.series3"), "dc_circuit"),
    _L("dc.series3", "three resistors in series", "R_eq", "R1 + R2 + R3",
       {"R_eq": "ohm", "R1": "ohm", "R2": "ohm", "R3": "ohm"},
       "same current through all resistors", ("ideal wires",), ("dc.series2",), "dc_circuit"),
    _L("dc.parallel2", "two resistors in parallel", "R_eq", "R1*R2/(R1 + R2)",
       {"R_eq": "ohm", "R1": "ohm", "R2": "ohm"}, "same voltage across both resistors",
       ("ideal wires",), ("dc.series2",), "dc_circuit"),
    _L("dc.power", "electrical power", "P", "V*I", {"P": "W", "V": "V", "I": "A"}, "DC steady state",
       (), ("dc.ohm",), "dc_circuit"),
    _L("dc.emf_internal", "current from a cell with internal resistance", "I", "E/(R + r)",
       {"I": "A", "E": "V", "R": "ohm", "r": "ohm"}, "single loop; constant EMF",
       ("constant EMF",), ("dc.ohm",), "dc_circuit"),
    # --- oscillators -------------------------------------------------------
    _L("osc.spring_period", "period of a mass on a spring", "T", "2*pi*sqrt(m/k)",
       {"T": "s", "m": "kg", "k": "N/m"}, "ideal (Hookean) massless spring; no damping",
       ("massless spring", "no damping", "Hooke's law holds"), ("osc.pendulum_small",), "oscillator"),
    _L("osc.pendulum_small", "period of a simple pendulum (small swings)", "T", "2*pi*sqrt(L/g)",
       {"T": "s", "L": "m", "g": "m/s^2"}, "small amplitude (sin θ ≈ θ); massless string; no damping",
       ("small-angle approximation", "massless string", "no damping"), ("osc.spring_period",), "oscillator"),
    _L("osc.spring_vmax", "maximum speed of a mass on a spring", "v_max", "A*sqrt(k/m)",
       {"v_max": "m/s", "A": "m", "k": "N/m", "m": "kg"}, "simple harmonic motion; no damping",
       ("massless spring", "no damping"), ("osc.spring_period",), "oscillator"),
    # --- general -----------------------------------------------------------
    _L("energy.kinetic", "kinetic energy", "K", "m*v**2/2", {"K": "J", "m": "kg", "v": "m/s"},
       "non-relativistic speed", ("point mass",), (), "general"),
    _L("mech.newton2", "Newton's second law", "F", "m*a", {"F": "N", "m": "kg", "a": "m/s^2"},
       "constant mass; inertial frame", ("constant mass",), (), "general"),
]}

assert len(LAWS) == 28, len(LAWS)

_CITE = re.compile(r"^\s*(?P<id>[A-Za-z0-9_.]+)\s*(?:\[(?P<bind>[^\]]*)\])?\s*$")


@dataclass
class Citation:
    raw: str
    law: Law
    bind: dict[str, str] = field(default_factory=dict)

    def eq(self) -> sp.Eq:
        return self.law.sympy_eq(self.bind)

    def bound_symbols(self) -> dict[str, str]:
        """law symbol -> scene symbol"""
        return {s: self.bind.get(s, s) for s in self.law.symbols}

    def bound_equation_text(self) -> str:
        e = self.eq()
        return f"{sp.sstr(e.lhs)} = {sp.sstr(e.rhs)}"


class CitationError(ValueError):
    pass


def parse_citation(raw: str) -> Citation:
    m = _CITE.match(raw)
    if not m:
        raise CitationError(f"'{raw}' is not a law ID")
    law = LAWS.get(m.group("id"))
    if law is None:
        raise CitationError(f"'{m.group('id')}' is not in law library v{LAW_LIBRARY_VERSION}")
    bind: dict[str, str] = {}
    if m.group("bind"):
        for part in m.group("bind").split(","):
            if not part.strip():
                continue
            if "=" not in part:
                raise CitationError(f"bad binding '{part}' in '{raw}'")
            k, v = (x.strip() for x in part.split("=", 1))
            if k not in law.symbols:
                raise CitationError(f"'{k}' is not a symbol of {law.id}")
            if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*", v):
                raise CitationError(f"binding target '{v}' must be a symbol name")
            bind[k] = v
    return Citation(raw=raw, law=law, bind=bind)


def library_for_prompt() -> str:
    lines = []
    for law in LAWS.values():
        syms = ", ".join(f"{s} [{u}]" for s, u in law.symbols.items())
        lines.append(f"- {law.id}: {law.equation_text}   ({law.name}; symbols: {syms}; valid when: {law.validity})")
    return "\n".join(lines)


def library_json() -> list[dict]:
    from physgate.examples import EXAMPLES  # local imports: keep this module light for the gates
    from physgate.law_docs import DOCS

    used_in: dict[str, list[dict]] = {}
    for ex in EXAMPLES:
        if not ex.scene:
            continue
        for raw in ex.scene.get("laws", []):
            law_id = raw.split("[", 1)[0].strip()
            lst = used_in.setdefault(law_id, [])
            if all(e["id"] != ex.id for e in lst):
                lst.append({"id": ex.id, "title": ex.title})
    return [
        {
            "id": law.id, "name": law.name, "equation": law.equation_text, "lhs": law.lhs, "rhs": law.rhs,
            "symbols": law.symbols, "validity": law.validity, "idealizations": list(law.idealizations),
            "siblings": list(law.siblings), "family": law.family, "doc": DOCS.get(law.id),
            "examples": used_in.get(law.id, []),
        }
        for law in LAWS.values()
    ]
