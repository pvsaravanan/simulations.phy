"""Modified nodal analysis over a netlist given as scene facts.

Each ``edge`` fact is ``"<component> <node+> <node->"``. A component named
like a source (V, E, V1, E1, emf) is an ideal voltage source with its + terminal
on node+; every other component is a resistor whose value is the known with the
same symbol. Ground is the - terminal of the first source.
"""

from __future__ import annotations

import numpy as np

from physgate.plugins.base import Series, SimResult, Unsupported
from physgate.schema import SceneWithoutLaws


def _is_source(name: str) -> bool:
    n = name.lower()
    return n in ("v", "e", "emf", "v0", "e0") or (n[0] in "ve" and n[1:].isdigit()) or n.startswith("emf")


class DCCircuitPlugin:
    family = "dc_circuit"
    supported_targets = {"I", "R_eq", "P", "V"}  # plus I_<R>, V_<R>, P_<R> per component

    def _netlist(self, scene: SceneWithoutLaws):
        edges = []
        for raw in scene.facts_all("edge"):
            parts = raw.replace(",", " ").split()
            if len(parts) != 3:
                raise Unsupported(f"edge '{raw}' is not '<component> <node+> <node->'")
            edges.append(tuple(parts))
        if not edges:
            raise Unsupported("no netlist edges in the scene facts")
        sources = [e for e in edges if _is_source(e[0])]
        if len(sources) != 1:
            raise Unsupported("exactly one voltage source is supported")
        for name, _, _ in edges:
            if scene.value(name) is None:
                raise Unsupported(f"component {name} has no known value")
        return edges, sources[0]

    def can_simulate(self, scene: SceneWithoutLaws) -> tuple[bool, str]:
        try:
            self._netlist(scene)
        except Unsupported as e:
            return False, str(e)
        t = scene.target.symbol
        if t not in self.supported_targets and not any(t.startswith(p) for p in ("I_", "V_", "P_")):
            return False, f"target {t} is not something the circuit plug-in reports"
        return True, ""

    def simulate(self, scene: SceneWithoutLaws) -> SimResult:
        edges, src = self._netlist(scene)
        ground = src[2]
        nodes = sorted({n for _, a, b in edges for n in (a, b)} - {ground})
        idx = {n: i for i, n in enumerate(nodes)}
        n = len(nodes)
        # unknowns: node voltages + source current
        A = np.zeros((n + 1, n + 1))
        z = np.zeros(n + 1)
        for name, a, b in edges:
            if _is_source(name):
                continue
            R = scene.value(name)
            if R is None or R <= 0:
                raise Unsupported(f"resistor {name} must be positive")
            G = 1.0 / R
            for p, q in ((a, b), (b, a)):
                if p in idx:
                    A[idx[p], idx[p]] += G
                    if q in idx:
                        A[idx[p], idx[q]] -= G
        name, a, b = src
        E = scene.value(name)
        # current I_s flows out of the + terminal into the circuit
        if a in idx:
            A[idx[a], n] += 1.0
            A[n, idx[a]] += 1.0
        if b in idx:
            A[idx[b], n] -= 1.0
            A[n, idx[b]] -= 1.0
        z[n] = E
        try:
            sol = np.linalg.solve(A, z)
        except np.linalg.LinAlgError as e:
            raise Unsupported("the netlist is not a solvable circuit") from e
        V = {nd: float(sol[idx[nd]]) for nd in nodes}
        V[ground] = 0.0
        I_src = -float(sol[n])  # MNA sign: positive when delivering current from +

        values: dict[str, float] = {"I": I_src, "P": E * I_src, "V": E}
        if abs(I_src) > 1e-15:
            values["R_eq"] = E / I_src
        comps = []
        for cname, p, q in edges:
            if _is_source(cname):
                comps.append({"name": cname, "kind": "source", "a": p, "b": q, "value": E,
                              "current": I_src, "voltage": E, "power": E * I_src})
                continue
            R = scene.value(cname)
            dv = V[p] - V[q]
            i = dv / R
            values[f"I_{cname}"] = abs(i)
            values[f"V_{cname}"] = abs(dv)
            values[f"P_{cname}"] = dv * dv / R
            comps.append({"name": cname, "kind": "resistor", "a": p, "b": q, "value": R,
                          "current": i, "voltage": dv, "power": dv * dv / R})
        bars = {c["name"]: [c["current"]] for c in comps}
        return SimResult(
            values=values,
            trajectory={"t": [0.0], **{f"I_{k}": v for k, v in bars.items()}},
            series=[Series(f"I_{c['name']}", f"current in {c['name']}", "A") for c in comps],
            events=[],
            assumptions=["ideal wires (zero resistance)", "ideal voltage source" if "r" not in [c["name"] for c in comps]
                         else "internal resistance modelled as a series resistor", "DC steady state"],
            meta={"components": comps, "nodes": {k: v for k, v in V.items()}, "ground": ground},
        )
