"""Physical Scene Spec (schema 1.0).

The scene is the only thing that flows from the parser to the solver, the
simulator and the screen. Every known carries the exact text span it came from,
and every law is a library ID (optionally with symbol bindings, e.g.
``dc.ohm[V=V_R1,R=R1]``).
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

SCHEMA_VERSION = "1.0"

Family = Literal[
    "projectile",
    "incline",
    "atwood",
    "collision",
    "dc_circuit",
    "oscillator",
    "formula_only",
]

FAMILIES: tuple[str, ...] = (
    "projectile",
    "incline",
    "atwood",
    "collision",
    "dc_circuit",
    "oscillator",
    "formula_only",
)


class Entity(BaseModel):
    id: str
    kind: str = Field(description="block, ball, rope, pulley, resistor, battery, spring, bob, cart ...")
    label: str


class Fact(BaseModel):
    key: str = Field(description="Non-numeric fact key, e.g. surface, collision, launch, initial_state, system, amplitude, edge")
    value: str
    entity: str | None = None


class Known(BaseModel):
    symbol: str
    value_si: float
    unit: str = Field(description="SI unit of value_si, e.g. m, s, kg, m/s, m/s^2, N, J, W, V, A, ohm, rad, N/m, 1")
    span: str = Field(description="Exact substring of the problem text holding this number and unit, or 'constant'")
    entity: str | None = None


class Unknown(BaseModel):
    symbol: str
    unit: str
    sign: Literal["positive", "negative", "any"] = "any"


class Target(BaseModel):
    symbol: str
    question_span: str = Field(description="Exact substring of the problem text that asks the question")


class SceneBase(BaseModel):
    schema_version: str = SCHEMA_VERSION
    family: Family
    entities: list[Entity] = Field(default_factory=list)
    facts: list[Fact] = Field(default_factory=list)
    knowns: list[Known]
    unknowns: list[Unknown] = Field(default_factory=list)
    target: Target
    assumptions: list[str] = Field(default_factory=list)

    def known(self, symbol: str) -> Known | None:
        for k in self.knowns:
            if k.symbol == symbol:
                return k
        return None

    def value(self, symbol: str) -> float | None:
        k = self.known(symbol)
        return None if k is None else k.value_si

    def fact(self, key: str) -> str | None:
        for f in self.facts:
            if f.key == key:
                return f.value
        return None

    def facts_all(self, key: str) -> list[str]:
        return [f.value for f in self.facts if f.key == key]


class SceneWithoutLaws(SceneBase):
    """What a simulator plug-in is allowed to see."""


class Scene(SceneBase):
    laws: list[str]

    def without_laws(self) -> SceneWithoutLaws:
        data = self.model_dump()
        data.pop("laws", None)
        return SceneWithoutLaws.model_validate(data)


class ParserOutput(BaseModel):
    """What the language model returns. It may decline instead of guessing."""

    scene: Scene | None = None
    abstain_reason: str | None = Field(
        default=None,
        description="Set (and leave scene null) when the problem is outside the covered families or cannot be written as a scene.",
    )
