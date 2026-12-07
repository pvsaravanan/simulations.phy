"""Mass–spring (linear) and simple pendulum (full nonlinear sin θ) ODEs."""

from __future__ import annotations

import math

import numpy as np
from scipy.integrate import solve_ivp

from physgate.plugins.base import ATOL, RTOL, Series, SimResult, Unsupported, g_of, resample
from physgate.schema import SceneWithoutLaws

SMALL_AMPLITUDE = 1e-3  # rad, used only when the text says "small oscillations"


class OscillatorPlugin:
    family = "oscillator"
    supported_targets = {"T", "v_max", "f", "omega"}

    def _system(self, scene: SceneWithoutLaws) -> str:
        s = (scene.fact("system") or "").lower()
        if "pendulum" in s:
            return "pendulum"
        if "spring" in s:
            return "spring"
        if scene.value("k") is not None:
            return "spring"
        if scene.value("L") is not None:
            return "pendulum"
        raise Unsupported("cannot tell whether this is a spring or a pendulum")

    def can_simulate(self, scene: SceneWithoutLaws) -> tuple[bool, str]:
        try:
            sysname = self._system(scene)
        except Unsupported as e:
            return False, str(e)
        if sysname == "spring":
            if scene.value("m") is None or scene.value("k") is None:
                return False, "spring needs m and k"
            if scene.target.symbol == "v_max" and scene.value("A") is None:
                return False, "maximum speed needs the amplitude A"
        else:
            if scene.value("L") is None:
                return False, "pendulum needs its length L"
            if scene.value("theta0") is None and (scene.fact("amplitude") or "").lower() != "small":
                return False, "pendulum amplitude is neither given nor stated as small"
        return True, ""

    @staticmethod
    def _period(sol, t_max: float) -> float:
        ups = sol.t_events[0]
        if ups.size < 2:
            raise Unsupported("fewer than two cycles in the simulated window")
        return float(ups[1] - ups[0])

    def simulate(self, scene: SceneWithoutLaws) -> SimResult:
        sysname = self._system(scene)
        notes: list[str] = []

        def up(_t, y):
            return y[0]
        up.direction = 1

        if sysname == "spring":
            m, k = scene.value("m"), scene.value("k")
            if m is None or k is None or m <= 0 or k <= 0:
                raise Unsupported("spring needs positive m and k")
            A = scene.value("A")
            if A is None:
                A = 0.1
                notes.append("amplitude 0.1 m chosen for the animation (not in the text)")
            w_guess = math.sqrt(k / m)  # only to size the time window
            t_max = 3.2 * 2 * math.pi / w_guess

            def rhs(_t, y):
                return [y[1], -(k / m) * y[0]]

            sol = solve_ivp(rhs, (0, t_max), [A, 0.0], events=[up], rtol=RTOL, atol=ATOL * A,
                            dense_output=True, max_step=t_max / 400)
            T = self._period(sol, t_max)
            t = np.linspace(0, t_max, 800)
            x, v = sol.sol(t)
            vmax = float(np.max(np.abs(sol.sol(np.linspace(0, T, 4001))[1])))
            traj = resample(t, {"x": x, "v": v, "KE": 0.5 * m * v ** 2, "PE": 0.5 * k * x ** 2}, n=600)
            series = [Series("x", "displacement", "m"), Series("v", "velocity", "m/s"),
                      Series("KE", "kinetic energy", "J"), Series("PE", "spring energy", "J")]
            meta = {"system": "spring", "m": m, "k": k, "A": A}
            assumptions = ["massless spring", "no damping", "horizontal frictionless track", *notes]
        else:
            L = scene.value("L")
            if L is None or L <= 0:
                raise Unsupported("pendulum needs a positive length")
            g, gnotes = g_of(scene)
            th0 = scene.value("theta0")
            if th0 is None:
                th0 = SMALL_AMPLITUDE
                notes.append("small swing simulated at 0.06° amplitude")
            w_guess = math.sqrt(g / L)
            t_max = 3.6 * 2 * math.pi / w_guess

            def rhs(_t, y):
                return [y[1], -(g / L) * math.sin(y[0])]

            sol = solve_ivp(rhs, (0, t_max), [th0, 0.0], events=[up], rtol=RTOL, atol=ATOL * th0,
                            dense_output=True, max_step=t_max / 400)
            T = self._period(sol, t_max)
            t = np.linspace(0, t_max, 800)
            th, om = sol.sol(t)
            vmax = float(np.max(np.abs(sol.sol(np.linspace(0, T, 4001))[1]))) * L
            m = scene.value("m") or 1.0
            traj = resample(t, {"theta": th, "omega": om, "KE": 0.5 * m * (L * om) ** 2,
                                "PE": m * g * L * (1 - np.cos(th))}, n=600)
            series = [Series("theta", "angle", "rad"), Series("omega", "angular velocity", "rad/s"),
                      Series("KE", "kinetic energy", "J"), Series("PE", "potential energy", "J")]
            meta = {"system": "pendulum", "L": L, "theta0": th0, "g": g}
            assumptions = ["massless rigid string", "no damping", "point bob", "full sin θ dynamics (no small-angle approximation)",
                           *notes, *gnotes]

        return SimResult(
            values={"T": T, "f": 1.0 / T, "omega": 2 * math.pi / T, "v_max": vmax},
            trajectory=traj,
            series=series,
            events=[{"t": T, "kind": "one period", "value": T}],
            assumptions=assumptions,
            meta=meta,
        )
