"""2-D point mass under uniform gravity with a ground-hit event."""

from __future__ import annotations

import math

import numpy as np
from scipy.integrate import solve_ivp

from physgate.plugins.base import ATOL, RTOL, Series, SimResult, Unsupported, g_of, resample
from physgate.schema import SceneWithoutLaws


class ProjectilePlugin:
    family = "projectile"
    supported_targets = {"R", "H", "T", "v_f", "v"}

    def _launch(self, scene: SceneWithoutLaws) -> tuple[float, float, float, list[str]]:
        notes: list[str] = []
        v0 = scene.value("v0") if scene.value("v0") is not None else scene.value("u")
        if v0 is None:
            raise Unsupported("no launch speed v0 in the scene")
        theta = scene.value("theta")
        if theta is None:
            if (scene.fact("launch") or "").lower() == "horizontal":
                theta = 0.0
            else:
                raise Unsupported("no launch angle theta and the launch is not stated as horizontal")
        h0 = scene.value("h")
        if h0 is None:
            h0 = 0.0
            notes.append("launched from ground level")
        return v0, theta, h0, notes

    def can_simulate(self, scene: SceneWithoutLaws) -> tuple[bool, str]:
        if scene.fact("air_resistance") not in (None, "none", "negligible"):
            return False, "air resistance is not modelled by the projectile plug-in"
        try:
            self._launch(scene)
        except Unsupported as e:
            return False, str(e)
        return True, ""

    def simulate(self, scene: SceneWithoutLaws) -> SimResult:
        v0, theta, h0, notes = self._launch(scene)
        g, gnotes = g_of(scene)

        def rhs(_t, y):
            return [y[2], y[3], 0.0, -g]

        def ground(_t, y):
            return y[1]
        ground.terminal = True
        ground.direction = -1

        def apex(_t, y):
            return y[3]
        apex.direction = -1

        y0 = [0.0, h0, v0 * math.cos(theta), v0 * math.sin(theta)]
        if h0 <= 0 and y0[3] <= 0:
            raise Unsupported("the projectile never leaves the ground")
        # generous horizon; the ground event ends the run
        horizon = 10.0 * (abs(y0[3]) + math.sqrt(2 * g * max(h0, 0.0)) + 1.0) / g + 1.0
        sol = solve_ivp(rhs, (0, horizon), y0, events=[ground, apex], rtol=RTOL, atol=ATOL,
                        dense_output=True, max_step=horizon / 200)
        if not sol.t_events[0].size:
            raise Unsupported("projectile did not land within the horizon")
        T = float(sol.t_events[0][0])
        yl = sol.y_events[0][0]
        R = float(yl[0])
        v_f = float(math.hypot(yl[2], yl[3]))
        if sol.t_events[1].size:
            H = float(sol.y_events[1][0][1] - h0)
            t_apex = float(sol.t_events[1][0])
        else:
            H, t_apex = 0.0, 0.0

        t = np.linspace(0, T, 600)
        y = sol.sol(t)
        x, yy, vx, vy = y
        speed = np.hypot(vx, vy)
        m = scene.value("m") or 1.0
        traj = resample(t, {"x": x, "y": yy, "vx": vx, "vy": vy, "speed": speed,
                            "KE": 0.5 * m * speed ** 2, "PE": m * g * yy})
        return SimResult(
            values={"R": R, "H": H, "T": T, "v_f": v_f, "v": v_f},
            trajectory=traj,
            series=[Series("y", "height", "m"), Series("x", "horizontal distance", "m"),
                    Series("speed", "speed", "m/s"), Series("vy", "vertical velocity", "m/s"),
                    Series("KE", "kinetic energy" + ("" if scene.value("m") else " (per kg)"), "J"),
                    Series("PE", "potential energy" + ("" if scene.value("m") else " (per kg)"), "J")],
            events=[{"t": t_apex, "kind": "max height", "value": H}, {"t": T, "kind": "landing", "value": R}],
            assumptions=["no air resistance", "point mass", *notes, *gnotes],
            meta={"v0": v0, "theta": theta, "h0": h0, "g": g},
        )
