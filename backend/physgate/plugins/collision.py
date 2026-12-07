"""Two bodies on a line meeting through a contact spring.

Elastic: undamped contact spring that only pushes.
Perfectly inelastic: once touching, a critically damped spring that also pulls
(the bodies are glued), so they end with a common velocity.
"""

from __future__ import annotations

import math

import numpy as np
from scipy.integrate import solve_ivp

from physgate.plugins.base import Series, SimResult, Unsupported, resample
from physgate.schema import SceneWithoutLaws

HALF = 0.15  # body half-width, m (drawing only; contact uses it as the gap offset)


class CollisionPlugin:
    family = "collision"
    supported_targets = {"v1", "v2", "v"}

    def _kind(self, scene: SceneWithoutLaws) -> str | None:
        k = (scene.fact("collision") or "").lower().replace("-", " ").replace("_", " ")
        if "inelastic" in k and ("perfect" in k or "stick" in k or "completely" in k or "totally" in k):
            return "perfectly_inelastic"
        if "stick" in k or "together" in k:
            return "perfectly_inelastic"
        if k in ("elastic", "perfectly elastic"):
            return "elastic"
        return None

    def can_simulate(self, scene: SceneWithoutLaws) -> tuple[bool, str]:
        if self._kind(scene) is None:
            return False, "collision type (elastic / perfectly inelastic) is not stated as a fact"
        for s in ("m1", "m2", "u1"):
            if scene.value(s) is None:
                return False, f"{s} is missing"
        return True, ""

    def simulate(self, scene: SceneWithoutLaws) -> SimResult:
        kind = self._kind(scene)
        if kind is None:
            raise Unsupported("collision type not stated")
        m1, m2, u1 = scene.value("m1"), scene.value("m2"), scene.value("u1")
        u2 = scene.value("u2")
        notes = []
        if u2 is None:
            if (scene.fact("initial_state") or "").lower() in ("rest", "at rest", "body 2 at rest", "m2 at rest"):
                u2 = 0.0
            else:
                raise Unsupported("velocity of body 2 (u2) is missing")
        if u1 <= u2:
            raise Unsupported("the bodies never meet (u1 must exceed u2)")
        mu = m1 * m2 / (m1 + m2)
        t_contact = 0.004
        k = mu * (math.pi / t_contact) ** 2
        c = 2 * math.sqrt(k * mu) if kind == "perfectly_inelastic" else 0.0
        t_meet = 1.0
        gap = (u1 - u2) * t_meet
        x2_0 = gap + 2 * HALF
        glued = {"on": False}

        def force(y):
            pen = (y[0] + HALF) - (y[1] - HALF)
            rate = y[2] - y[3]
            if kind == "elastic":
                return k * pen if pen > 0 else 0.0
            if pen > 0:
                glued["on"] = True
            if glued["on"]:
                return k * pen + c * rate
            return 0.0

        def rhs(_t, y):
            F = force(y)
            return [y[2], y[3], -F / m1, F / m2]

        t_end = 2.0 * t_meet
        sol = solve_ivp(rhs, (0, t_end), [0.0, x2_0, u1, u2], method="LSODA", rtol=1e-11, atol=1e-13,
                        dense_output=True, max_step=t_contact / 40)
        v1, v2 = float(sol.y[2][-1]), float(sol.y[3][-1])
        values = {"v1": v1, "v2": v2}
        if kind == "perfectly_inelastic":
            values["v"] = 0.5 * (v1 + v2)
        t = np.linspace(0, t_end, 800)
        Y = sol.sol(t)
        KE = 0.5 * m1 * Y[2] ** 2 + 0.5 * m2 * Y[3] ** 2
        p = m1 * Y[2] + m2 * Y[3]
        traj = resample(t, {"x1": Y[0], "x2": Y[1], "v1": Y[2], "v2": Y[3], "KE": KE, "p": p}, n=500)
        return SimResult(
            values=values,
            trajectory=traj,
            series=[Series("v1", "velocity of body 1", "m/s"), Series("v2", "velocity of body 2", "m/s"),
                    Series("KE", "total kinetic energy", "J"), Series("p", "total momentum", "kg·m/s")],
            events=[{"t": t_meet, "kind": "impact", "value": 0.0}],
            assumptions=["1-D motion", "no friction with the ground",
                         "contact modelled as a stiff spring" + (" with glue damping" if c else ""), *notes],
            meta={"m1": m1, "m2": m2, "u1": u1, "u2": u2, "kind": kind, "half": HALF},
        )
