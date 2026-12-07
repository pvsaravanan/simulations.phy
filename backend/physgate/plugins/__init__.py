"""Plug-in registry: scene family -> simulator."""

from physgate.plugins.atwood import AtwoodPlugin
from physgate.plugins.base import SimResult, SimulatorPlugin, Unsupported
from physgate.plugins.collision import CollisionPlugin
from physgate.plugins.dc_circuit import DCCircuitPlugin
from physgate.plugins.incline import InclinePlugin
from physgate.plugins.oscillator import OscillatorPlugin
from physgate.plugins.projectile import ProjectilePlugin

REGISTRY: dict[str, SimulatorPlugin] = {
    p.family: p
    for p in (ProjectilePlugin(), InclinePlugin(), AtwoodPlugin(), CollisionPlugin(), DCCircuitPlugin(), OscillatorPlugin())
}

__all__ = ["REGISTRY", "SimResult", "SimulatorPlugin", "Unsupported"]
