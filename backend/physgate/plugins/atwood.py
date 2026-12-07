"""Two masses over a pulley joined by a stiff, critically damped rope.

The rope is a spring-damper that only pulls (it goes slack under compression),
so tension and acceleration come out of the integration rather than from the
ideal-Atwood formulas.
"""

from __future__ import annotations

import math

import numpy as np
from scipy.integrate import solve_ivp

from physgate.plugins.base import Series, SimResult, Unsupported, g_of, resample
from physgate.schema import SceneWithoutLaws

K_ROPE = 1e7  # N/m


class AtwoodPlugin:
    family = "atwood"
    supported_targets = {"a", "T"}

    def can_simulate(self, scene: SceneWithoutLaws) -> tuple[bool, str]:
        if scene.value("m1") is None or scene.value("m2") is None:
            return False, "both masses m1 and m2 are needed"
        if scene.fact("pulley") not in (None, "ideal", "massless", "frictionless"):
            return False, "only an ideal pulley is modelled"
        return True, ""

    def simulate(self, scene: SceneWithoutLaws) -> SimResult:
        m1, m2 = scene.value("m1"), scene.value("m2")
        if m1 is None or m2 is None or m1 <= 0 or m2 <= 0:
            raise Unsupported("masses must be positive")
        g, gnotes = g_of(scene)
        mu = m1 * m2 / (m1 + m2)
        c = 2.0 * math.sqrt(K_ROPE * mu)  # critical damping of the stretch mode

        # y1, y2 measured downward from each mass's start; stretch = y1 + y2
        def tension(y):
            d, dd = y[0] + y[1], y[2] + y[3]
            T = K_ROPE * d + c * dd
            return max(T, 0.0) if d > 0 else 0.0

        def rhs(_t, y):
            T = tension(y)
            return [y[2], y[3], g - T / m1, g - T / m2]

        travel = 1.2

        def far(_t, y):
            return max(abs(y[0]), abs(y[1])) - travel
        far.terminal = True

        sol = solve_ivp(rhs, (0, 4.0), [0, 0, 0, 0], method="Radau", events=[far], rtol=1e-10, atol=1e-13,
                        dense_output=True)
        t_end = float(sol.t[-1])
        if t_end < 0.05:
            raise Unsupported("motion too fast to measure")
        t_a, t_b = 0.5 * t_end, t_end
        ya, yb = sol.sol(t_a), sol.sol(t_b)
        a1 = (yb[2] - ya[2]) / (t_b - t_a)          # acceleration of m1, downward positive
        T_sim = tension(yb)

        t = np.linspace(0, t_end, 600)
        Y = sol.sol(t)
        T_series = np.array([tension(Y[:, i]) for i in range(Y.shape[1])])
        traj = resample(t, {"y1": Y[0], "y2": Y[1], "v": Y[2], "T": T_series,
                            "KE": 0.5 * (m1 + m2) * Y[2] ** 2})
        return SimResult(
            values={"a": float(a1), "T": float(T_sim)},
            trajectory=traj,
            series=[Series("v", "speed of m1 (down +)", "m/s"), Series("y1", "drop of m1", "m"),
                    Series("T", "rope tension", "N"), Series("KE", "kinetic energy", "J")],
            events=[{"t": t_end, "kind": "end of travel", "value": float(Y[0][-1])}],
            assumptions=["massless frictionless pulley", "rope modelled as stiff damped spring (nearly inextensible)",
                         "massless rope", *gnotes],
            meta={"m1": m1, "m2": m2, "g": g},
        )
