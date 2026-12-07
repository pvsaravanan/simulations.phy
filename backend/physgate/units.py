"""Number + unit re-parsing used by gate G1a.

``parse_span`` reads every number in a span and the unit that follows it, and
converts the value to SI. G1a then compares that against the parser's
``value_si``. Nothing here knows about laws.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass

# unit text -> (factor to SI, SI dimension key)
_UNITS: dict[str, tuple[float, str]] = {
    # length
    "km": (1e3, "m"), "m": (1.0, "m"), "cm": (1e-2, "m"), "mm": (1e-3, "m"),
    "metres": (1.0, "m"), "meters": (1.0, "m"), "metre": (1.0, "m"), "meter": (1.0, "m"),
    # time
    "s": (1.0, "s"), "sec": (1.0, "s"), "secs": (1.0, "s"), "second": (1.0, "s"), "seconds": (1.0, "s"),
    "ms": (1e-3, "s"), "min": (60.0, "s"), "minutes": (60.0, "s"), "h": (3600.0, "s"), "hr": (3600.0, "s"),
    # mass
    "kg": (1.0, "kg"), "g": (1e-3, "kg"), "grams": (1e-3, "kg"), "gram": (1e-3, "kg"),
    # speed
    "m/s": (1.0, "m/s"), "km/h": (1 / 3.6, "m/s"), "km/hr": (1 / 3.6, "m/s"), "kmph": (1 / 3.6, "m/s"),
    "cm/s": (1e-2, "m/s"),
    # acceleration
    "m/s^2": (1.0, "m/s^2"), "m/s2": (1.0, "m/s^2"),
    # force, energy, power
    "N": (1.0, "N"), "kN": (1e3, "N"), "J": (1.0, "J"), "kJ": (1e3, "J"), "W": (1.0, "W"), "kW": (1e3, "W"),
    # electrical
    "V": (1.0, "V"), "kV": (1e3, "V"), "mV": (1e-3, "V"),
    "A": (1.0, "A"), "mA": (1e-3, "A"),
    "ohm": (1.0, "ohm"), "ohms": (1.0, "ohm"), "Ω": (1.0, "ohm"), "kΩ": (1e3, "ohm"), "kohm": (1e3, "ohm"),
    "MΩ": (1e6, "ohm"),
    # angle
    "°": (math.pi / 180, "rad"), "deg": (math.pi / 180, "rad"), "degree": (math.pi / 180, "rad"),
    "degrees": (math.pi / 180, "rad"), "rad": (1.0, "rad"), "radians": (1.0, "rad"),
    # spring constant, frequency
    "N/m": (1.0, "N/m"), "N/cm": (100.0, "N/m"), "Hz": (1.0, "Hz"),
}

# SI unit strings the parser may write in Known.unit -> dimension key
_SI_ALIASES: dict[str, str] = {
    "m": "m", "s": "s", "kg": "kg", "m/s": "m/s", "m/s^2": "m/s^2", "m/s²": "m/s^2", "N": "N", "J": "J",
    "W": "W", "V": "V", "A": "A", "ohm": "ohm", "Ω": "ohm", "rad": "rad", "N/m": "N/m", "Hz": "Hz",
    "1": "1", "": "1", "dimensionless": "1", "-": "1",
}

_SORTED_UNITS = sorted(_UNITS, key=len, reverse=True)

_NUM = re.compile(
    r"(?P<sign>[-+−–])?\s*"
    r"(?P<num>\d+(?:,\d{3})*(?:\.\d+)?|\.\d+)"
    r"(?:\s*(?:[eE](?P<e>[-+−]?\d+)|\s*[×x*]\s*10\s*(?:\^|\*\*)?\s*(?P<p>[-+−]?\d+)))?"
)


def normalise_text(s: str) -> str:
    return (
        s.replace("²", "^2")
        .replace("⁻", "-")
        .replace(" ", " ")
        .replace("−", "-")
        .replace("–", "-")
    )


@dataclass
class Quantity:
    raw: str
    value: float          # in SI
    dim: str              # SI dimension key, "1" when no unit
    unit_text: str
    explicit_sign: bool
    start: int
    end: int


def _read_unit(rest: str) -> tuple[str, int]:
    """Longest unit at the start of ``rest`` (after optional spaces)."""
    stripped = rest.lstrip(" ")
    lead = len(rest) - len(stripped)
    for u in _SORTED_UNITS:
        if stripped.startswith(u):
            after = stripped[len(u):len(u) + 1]
            # a unit must not run into a letter ("m" in "moves")
            if after and (after.isalpha() and u not in ("°",)):
                continue
            return u, lead + len(u)
    return "", 0


def parse_span(span: str) -> list[Quantity]:
    text = normalise_text(span)
    out: list[Quantity] = []
    for m in _NUM.finditer(text):
        # skip digits that are part of a symbol name such as R1, m2, theta0
        if m.start("num") > 0 and (text[m.start("num") - 1].isalpha() or text[m.start("num") - 1] == "_"):
            continue
        num = float(m.group("num").replace(",", ""))
        exp = m.group("e") or m.group("p")
        if exp:
            num *= 10 ** int(exp.replace("−", "-"))
        sign_txt = m.group("sign")
        explicit = bool(sign_txt) and sign_txt in "-−–" and (m.start() == 0 or not text[m.start() - 1].isalnum())
        if explicit:
            num = -num
        unit, ulen = _read_unit(text[m.end():])
        factor, dim = _UNITS.get(unit, (1.0, "1"))
        out.append(Quantity(
            raw=text[m.start():m.end() + ulen].strip(), value=num * factor, dim=dim, unit_text=unit,
            explicit_sign=explicit, start=m.start("num") if not explicit else m.start(), end=m.end() + ulen,
        ))
    return out


def si_dim(unit: str) -> str | None:
    u = normalise_text(unit.strip())
    if u in _SI_ALIASES:
        return _SI_ALIASES[u]
    if u in _UNITS and _UNITS[u][0] == 1.0:
        return _UNITS[u][1]
    return None


_NUMBER_IN_TEXT = re.compile(r"(?<![A-Za-z_\d.])[-−]?\d+(?:\.\d+)?(?:\s*(?:[eE][-+]?\d+|[×x]\s*10\^?[-−]?\d+))?")


def numbers_in_text(text: str) -> list[tuple[int, int, str]]:
    """Every standalone number in the problem text, with its position (for L2)."""
    res = []
    for m in _NUMBER_IN_TEXT.finditer(text):
        res.append((m.start(), m.end(), m.group(0)))
    return res


# Whitelisted constants (span "constant"). Several accepted values for g.
CONSTANTS: dict[str, tuple[str, tuple[float, ...], str]] = {
    "g": ("m/s^2", (9.81, 9.8, 9.80665), "acceleration due to gravity"),
    "c": ("m/s", (2.99792458e8, 3.0e8), "speed of light"),
    "h_planck": ("J*s", (6.62607015e-34,), "Planck constant"),
    "R_gas": ("J/(mol*K)", (8.314462618, 8.314), "gas constant"),
}
