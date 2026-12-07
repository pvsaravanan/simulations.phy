"""Plug-in interface. Plug-ins read the scene *without* its laws and must not
import ``physgate.laws`` (a test enforces this)."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Protocol

import numpy as np

from physgate.schema import SceneWithoutLaws

RTOL = 1e-10
ATOL = 1e-12


@dataclass
class Series:
    key: str
    label: str
    unit: str


@dataclass
class SimResult:
    values: dict[str, float]                       # every quantity the plug-in computed, SI
    trajectory: dict[str, list[float]]             # column-wise frames: t plus per-family fields
    series: list[Series]                           # which trajectory columns are worth plotting
    events: list[dict[str, Any]] = field(default_factory=list)
    assumptions: list[str] = field(default_factory=list)
    meta: dict[str, Any] = field(default_factory=dict)

    def q(self, symbol: str) -> float | None:
        return self.values.get(symbol)


class Unsupported(Exception):
    """Raised by simulate() when the scene can't be modelled without guessing."""


class SimulatorPlugin(Protocol):
    family: str
    supported_targets: set[str]

    def can_simulate(self, scene: SceneWithoutLaws) -> tuple[bool, str]: ...
    def simulate(self, scene: SceneWithoutLaws) -> SimResult: ...


def resample(t: np.ndarray, cols: dict[str, np.ndarray], n: int = 400) -> dict[str, list[float]]:
    """Uniform frames for the browser animation."""
    if len(t) < 2:
        return {"t": [float(x) for x in t], **{k: [float(x) for x in v] for k, v in cols.items()}}
    tt = np.linspace(float(t[0]), float(t[-1]), n)
    out = {"t": [round(float(x), 6) for x in tt]}
    for k, v in cols.items():
        out[k] = [round(float(x), 6) for x in np.interp(tt, t, v)]
    return out


def g_of(scene: SceneWithoutLaws) -> tuple[float, list[str]]:
    g = scene.value("g")
    if g is None:
        return 9.81, ["g = 9.81 m/s² (standard gravity)"]
    return g, []
