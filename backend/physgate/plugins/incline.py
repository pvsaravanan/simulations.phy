"""Block on a slope: gravity, normal force and Coulomb friction (static and kinetic)."""

from __future__ import annotations

import math

import numpy as np
from scipy.integrate import solve_ivp

from physgate.plugins.base import ATOL, RTOL, Series, SimResult, Unsupported, g_of, resample
from physgate.schema import SceneWithoutLaws


class InclinePlugin:
    family = "incline"
    supported_targets = {"a", "t", "v"}

    def _params(self, scene: SceneWithoutLaws):
        theta = scene.value("theta")
        if theta is None:
            raise Unsupported("no slope angle theta in the scene")
        surface = (scene.fact("surface") or "").lower()
        mu_k = scene.value("mu_k")
        if mu_k is None:
            if surface in ("frictionless", "smooth"):
                mu_k = 0.0
            else:
                raise Unsupported("the scene does not say whether the slope has friction")
        mu_s = scene.value("mu_s")
        if mu_s is None:
            mu_s = mu_k
        u = scene.value("u")
        notes = []
        if u is None:
            if (scene.fact("initial_state") or "").lower() in ("rest", "at rest", "released from rest"):
                u = 0.0
            else:
                u = None
        L = scene.value("L") if scene.value("L") is not None else scene.value("s")
        if scene.fact("direction") not in (None, "down", "down the slope"):
            raise Unsupported("only motion down the slope is modelled")
        return theta, mu_k, mu_s, u, L, notes

    def can_simulate(self, scene: SceneWithoutLaws) -> tuple[bool, str]:
        try:
            self._params(scene)
        except Unsupported as e:
            return False, str(e)
        return True, ""

    def simulate(self, scene: SceneWithoutLaws) -> SimResult:
        theta, mu_k, mu_s, u, L, notes = self._params(scene)
        g, gnotes = g_of(scene)
        m = scene.value("m") or 1.0
        target = scene.target.symbol
        if target in ("t", "v") and (u is None or L is None):
            raise Unsupported("time or speed at the bottom needs the slope length and the starting speed")
        u0 = 0.0 if u is None else u

        # forces resolved along / normal to the slope
        W_par = m * g * math.sin(theta)
        N = m * g * math.cos(theta)

        def accel(v: float) -> float:
            if abs(v) < 1e-12:
                if W_par <= mu_s * N + 1e-12:
                    return 0.0  # static friction holds
                return (W_par - mu_k * N) / m
            return (W_par - math.copysign(mu_k * N, v)) / m

        def rhs(_t, y):
            return [y[1], accel(y[1])]

        events = []
        if L is not None:
            def bottom(_t, y):
                return y[0] - L
            bottom.terminal = True
            bottom.direction = 1
            events.append(bottom)

        def stop(_t, y):
            return y[1]
        stop.terminal = True
        stop.direction = -1
        events.append(stop)

        stuck = abs(u0) < 1e-12 and accel(0.0) == 0.0
        if stuck:
            t = np.linspace(0, 2, 100)
            x = np.zeros_like(t)
            v = np.zeros_like(t)
            values = {"a": 0.0}
            evs = [{"t": 0.0, "kind": "static friction holds", "value": 0.0}]
        else:
            horizon = 60.0
            sol = solve_ivp(rhs, (0, horizon), [0.0, u0], events=events, rtol=RTOL, atol=ATOL,
                            dense_output=True, max_step=0.05)
            t_end = float(sol.t[-1])
            # acceleration from the integrated motion
            a_sim = (float(sol.y[1][-1]) - u0) / t_end if t_end > 0 else 0.0
            values = {"a": a_sim}
            evs = []
            if L is not None and sol.t_events[0].size:
                values["t"] = float(sol.t_events[0][0])
                values["v"] = float(sol.y_events[0][0][1])
                evs.append({"t": values["t"], "kind": "reaches the bottom", "value": values["v"]})
            elif sol.t_events[-1].size:
                evs.append({"t": float(sol.t_events[-1][0]), "kind": "comes to rest", "value": float(sol.y[0][-1])})
            if L is None:
                t_end = min(t_end, 3.0)
            t = np.linspace(0, t_end, 600)
            x, v = sol.sol(t)

        length = L if L is not None else max(float(np.max(x)) * 1.1, 1.0)
        h = (length - x) * math.sin(theta)
        traj = resample(t, {"s": x, "v": v, "KE": 0.5 * m * v ** 2, "PE": m * g * h})
        mass_note = [] if scene.value("m") else ["mass cancels; energies shown per kg"]
        return SimResult(
            values=values,
            trajectory=traj,
            series=[Series("v", "speed along slope", "m/s"), Series("s", "distance along slope", "m"),
                    Series("KE", "kinetic energy", "J"), Series("PE", "potential energy", "J")],
            events=evs,
            assumptions=["point mass", "rigid slope", *(["frictionless surface"] if mu_k == 0 else
                         ["Coulomb friction (constant μ)"]), *notes, *gnotes, *mass_note],
            meta={"theta": theta, "length": length, "mu_k": mu_k, "mu_s": mu_s, "g": g, "m": m,
                  "N": N, "W_par": W_par, "friction": 0.0 if stuck else mu_k * N},
        )
