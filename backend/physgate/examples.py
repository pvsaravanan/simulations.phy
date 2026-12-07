"""Curated example problems with hand-written gold scenes.

28 of them have a plug-in and must cross-check (tested in CI). Three are
formula-only (label: solved, not cross-checked), one shows the small-angle law
failing G2 (inconsistent), and one shows a strict-G1a abstention ("at rest").
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from physgate.schema import Scene

G = {"symbol": "g", "value_si": 9.81, "unit": "m/s^2", "span": "constant"}


def K(symbol: str, value: float, unit: str, span: str, entity: str | None = None) -> dict:
    return {"symbol": symbol, "value_si": value, "unit": unit, "span": span, "entity": entity}


def deg(x: float) -> float:
    return math.radians(x)


def U(symbol: str, unit: str, sign: str = "positive") -> dict:
    return {"symbol": symbol, "unit": unit, "sign": sign}


@dataclass(frozen=True)
class Example:
    id: str
    title: str
    family: str
    blurb: str
    text: str
    scene: dict
    expect: str = "cross_checked"

    def scene_model(self) -> Scene:
        return Scene.model_validate(self.scene)


def S(family, knowns, target, question, laws, unknowns, facts=(), entities=(), assumptions=()) -> dict:
    return {
        "schema_version": "1.0",
        "family": family,
        "entities": [dict(zip(("id", "kind", "label"), e)) for e in entities],
        "facts": [dict(zip(("key", "value"), f)) for f in facts],
        "knowns": list(knowns),
        "unknowns": list(unknowns),
        "target": {"symbol": target, "question_span": question},
        "laws": list(laws),
        "assumptions": list(assumptions),
    }


EXAMPLES: list[Example] = [
    # ------------------------------------------------------------------ projectile
    Example("projectile-range", "Kick Across the Field", "projectile",
            "A ball kicked at an angle: how far does it travel before landing?",
            "A ball is kicked from level ground at 20 m/s at an angle of 30° above the horizontal. Find the horizontal range.",
            S("projectile", [K("v0", 20, "m/s", "20 m/s", "b1"), K("theta", deg(30), "rad", "30°"), G], "R",
              "Find the horizontal range", ["proj.range_level"], [U("R", "m")],
              entities=[("b1", "ball", "ball")])),
    Example("projectile-height", "How High Does It Go?", "projectile",
            "Find the peak height of a stone thrown at 45 degrees.",
            "A stone is thrown at 15 m/s at 45° to the ground. How high does it rise above the launch point?",
            S("projectile", [K("v0", 15, "m/s", "15 m/s", "s1"), K("theta", deg(45), "rad", "45°"), G], "H",
              "How high does it rise above the launch point", ["proj.max_height"], [U("H", "m")],
              entities=[("s1", "ball", "stone")])),
    Example("projectile-flight-time", "Time in the Air", "projectile",
            "How long a kicked football stays airborne over level ground.",
            "A football is kicked at 25 m/s at 53° above level ground. Find its time of flight.",
            S("projectile", [K("v0", 25, "m/s", "25 m/s", "f1"), K("theta", deg(53), "rad", "53°"), G], "T",
              "Find its time of flight", ["proj.time_level"], [U("T", "s")],
              entities=[("f1", "ball", "football")])),
    Example("projectile-cliff-time", "Off the Cliff", "projectile",
            "A ball rolls horizontally off a cliff. When does it land?",
            "A ball rolls off a 20 m high cliff horizontally at 8 m/s. How long does it take to hit the ground?",
            S("projectile", [K("h", 20, "m", "20 m"), K("v0", 8, "m/s", "8 m/s", "b1"), G], "T",
              "How long does it take to hit the ground", ["proj.horiz_time"], [U("T", "s")],
              facts=[("launch", "horizontal")], entities=[("b1", "ball", "ball")])),
    Example("projectile-cliff-range", "Where Does It Land?", "projectile",
            "Distance from the cliff base for a horizontal launch.",
            "A ball rolls off a 45 m high cliff horizontally at 12 m/s. How far from the base of the cliff does it land?",
            S("projectile", [K("h", 45, "m", "45 m"), K("v0", 12, "m/s", "12 m/s", "b1"), G], "R",
              "How far from the base of the cliff does it land", ["proj.horiz_time", "proj.horiz_range"],
              [U("T", "s"), U("R", "m")], facts=[("launch", "horizontal")], entities=[("b1", "ball", "ball")])),
    # ------------------------------------------------------------------ incline
    Example("incline-frictionless", "Frictionless Slide", "incline",
            "The classic: a block on a smooth 30° incline.",
            "A 2 kg block slides down a frictionless 30° incline. Find its acceleration.",
            S("incline", [K("m", 2, "kg", "2 kg", "b1"), K("theta", deg(30), "rad", "30°"), G], "a",
              "Find its acceleration", ["incline.newton2_frictionless"], [U("a", "m/s^2")],
              facts=[("surface", "frictionless")], entities=[("b1", "block", "block")], assumptions=["point mass"])),
    Example("incline-kinetic-friction", "Rough Ramp", "incline",
            "Kinetic friction slows a crate sliding down a ramp.",
            "A crate slides down a 37° ramp. The coefficient of kinetic friction is 0.25. Find the crate's acceleration.",
            S("incline", [K("theta", deg(37), "rad", "37°"), K("mu_k", 0.25, "1", "0.25"), G], "a",
              "Find the crate's acceleration", ["incline.newton2_kinetic"], [U("a", "m/s^2")],
              facts=[("surface", "rough")], entities=[("c1", "block", "crate")])),
    Example("incline-time-to-bottom", "Race to the Bottom", "incline",
            "Released from rest on a smooth slope: how long to reach the end?",
            "A block is released from rest at the top of a frictionless 25° slope that is 4 m long. How long does it take to reach the bottom?",
            S("incline", [K("theta", deg(25), "rad", "25°"), K("L", 4, "m", "4 m"), G], "t",
              "How long does it take to reach the bottom", ["incline.newton2_frictionless", "kin.s_rest[s=L]"],
              [U("a", "m/s^2"), U("t", "s")], facts=[("surface", "frictionless"), ("initial_state", "rest")],
              entities=[("b1", "block", "block")])),
    Example("incline-speed-at-bottom", "Icy Sled", "incline",
            "Speed of a sled at the bottom of an icy slope.",
            "A sled starts from rest at the top of a 6 m long icy slope inclined at 20°. Treat the ice as frictionless. What is its speed at the bottom?",
            S("incline", [K("L", 6, "m", "6 m"), K("theta", deg(20), "rad", "20°"), G], "v",
              "What is its speed at the bottom", ["incline.newton2_frictionless", "kin.v_rest[s=L]"],
              [U("a", "m/s^2"), U("v", "m/s")], facts=[("surface", "frictionless"), ("initial_state", "rest")],
              entities=[("s1", "block", "sled")])),
    Example("incline-friction-time", "Box on a Steep Ramp", "incline",
            "Friction and distance together: time to slide 3 m.",
            "A box starts from rest and slides 3 m down a 40° incline with a kinetic friction coefficient of 0.3. Find the time taken.",
            S("incline", [K("L", 3, "m", "3 m"), K("theta", deg(40), "rad", "40°"), K("mu_k", 0.3, "1", "0.3"), G],
              "t", "Find the time taken", ["incline.newton2_kinetic", "kin.s_rest[s=L]"],
              [U("a", "m/s^2"), U("t", "s")], facts=[("initial_state", "rest")], entities=[("b1", "block", "box")])),
    # ------------------------------------------------------------------ atwood
    Example("atwood-accel", "Atwood Machine", "atwood",
            "Two hanging masses over a pulley: find the acceleration.",
            "Two masses of 5 kg and 3 kg hang over a light frictionless pulley on a light string. Find the acceleration of the masses.",
            S("atwood", [K("m1", 5, "kg", "5 kg", "m1"), K("m2", 3, "kg", "3 kg", "m2"), G], "a",
              "Find the acceleration of the masses", ["atwood.accel"], [U("a", "m/s^2")],
              entities=[("m1", "block", "5 kg mass"), ("m2", "block", "3 kg mass"), ("p", "pulley", "pulley")])),
    Example("atwood-tension", "String Tension", "atwood",
            "Same machine, different question: how hard does the string pull?",
            "Two masses of 5 kg and 3 kg hang over a light frictionless pulley on a light string. Find the tension in the string.",
            S("atwood", [K("m1", 5, "kg", "5 kg", "m1"), K("m2", 3, "kg", "3 kg", "m2"), G], "T",
              "Find the tension in the string", ["atwood.tension"], [U("T", "N")],
              entities=[("m1", "block", "5 kg mass"), ("m2", "block", "3 kg mass"), ("p", "pulley", "pulley")])),
    Example("atwood-close-masses", "Nearly Balanced", "atwood",
            "Masses that almost balance give a slow, gentle motion.",
            "An Atwood machine holds 2.5 kg and 2.0 kg masses. What is the magnitude of their acceleration?",
            S("atwood", [K("m1", 2.5, "kg", "2.5 kg", "m1"), K("m2", 2.0, "kg", "2.0 kg", "m2"), G], "a",
              "What is the magnitude of their acceleration", ["atwood.accel"], [U("a", "m/s^2")],
              entities=[("m1", "block", "2.5 kg mass"), ("m2", "block", "2.0 kg mass")])),
    Example("atwood-counterweight", "Counterweight Lift", "atwood",
            "A heavy load against a light counterweight: rope tension.",
            "A 12 kg load is balanced over a pulley by a 4 kg counterweight. Find the tension in the rope.",
            S("atwood", [K("m1", 12, "kg", "12 kg", "m1"), K("m2", 4, "kg", "4 kg", "m2"), G], "T",
              "Find the tension in the rope", ["atwood.tension"], [U("T", "N")],
              entities=[("m1", "block", "load"), ("m2", "block", "counterweight")])),
    # ------------------------------------------------------------------ collision
    Example("collision-elastic-headon", "Head-On Carts", "collision",
            "Two carts meet head-on and bounce apart elastically.",
            "A 2 kg cart moving right at 6 m/s collides elastically with a 4 kg cart moving left at 3 m/s. Find the velocity of the 2 kg cart after the collision.",
            S("collision", [K("m1", 2, "kg", "2 kg", "c1"), K("u1", 6, "m/s", "6 m/s", "c1"),
                            K("m2", 4, "kg", "4 kg", "c2"), K("u2", -3, "m/s", "3 m/s", "c2")], "v1",
              "Find the velocity of the 2 kg cart after the collision", ["coll.momentum", "coll.elastic_rel"],
              [U("v1", "m/s", "any"), U("v2", "m/s", "any")], facts=[("collision", "elastic")],
              entities=[("c1", "cart", "2 kg cart"), ("c2", "cart", "4 kg cart")],
              assumptions=["right is positive"])),
    Example("collision-lock-bumpers", "Locked Bumpers", "collision",
            "A rear-end crash where the cars move off together.",
            "A 1500 kg car travelling at 20 m/s rear-ends a 1000 kg car moving at 10 m/s in the same direction, and the two lock bumpers. Find their common velocity just after the crash.",
            S("collision", [K("m1", 1500, "kg", "1500 kg", "c1"), K("u1", 20, "m/s", "20 m/s", "c1"),
                            K("m2", 1000, "kg", "1000 kg", "c2"), K("u2", 10, "m/s", "10 m/s", "c2")], "v",
              "Find their common velocity just after the crash", ["coll.perfectly_inelastic"], [U("v", "m/s", "any")],
              facts=[("collision", "perfectly inelastic")], entities=[("c1", "cart", "car 1"), ("c2", "cart", "car 2")])),
    Example("collision-pucks", "Puck Swap", "collision",
            "Equal masses colliding elastically swap their velocities.",
            "Two 0.5 kg pucks slide toward each other on frictionless ice, one at 4 m/s and the other at 2 m/s. They collide elastically. Find the final velocity of the first puck.",
            S("collision", [K("m1", 0.5, "kg", "0.5 kg", "p1"), K("m2", 0.5, "kg", "0.5 kg", "p2"),
                            K("u1", 4, "m/s", "4 m/s", "p1"), K("u2", -2, "m/s", "2 m/s", "p2")], "v1",
              "Find the final velocity of the first puck", ["coll.momentum", "coll.elastic_rel"],
              [U("v1", "m/s", "any"), U("v2", "m/s", "any")], facts=[("collision", "elastic")],
              entities=[("p1", "puck", "first puck"), ("p2", "puck", "second puck")])),
    Example("collision-bullet-block", "Bullet in a Block", "collision",
            "A bullet embeds in a sliding block: the ballistic pendulum's first step.",
            "A 0.01 kg bullet travelling at 400 m/s embeds itself in a 2 kg wooden block sliding at 1 m/s in the same direction. Find the speed of the block and bullet just after impact.",
            S("collision", [K("m1", 0.01, "kg", "0.01 kg", "b1"), K("u1", 400, "m/s", "400 m/s", "b1"),
                            K("m2", 2, "kg", "2 kg", "w1"), K("u2", 1, "m/s", "1 m/s", "w1")], "v",
              "Find the speed of the block and bullet just after impact", ["coll.perfectly_inelastic"],
              [U("v", "m/s")], facts=[("collision", "perfectly inelastic")],
              entities=[("b1", "ball", "bullet"), ("w1", "block", "wooden block")])),
    Example("collision-catch-up", "Catch-Up Collision", "collision",
            "A fast ball catches a slow one and knocks it forward.",
            "A 3 kg ball moving at 5 m/s strikes a 1 kg ball moving at 1 m/s in the same direction. The collision is elastic. Find the velocity of the 1 kg ball afterwards.",
            S("collision", [K("m1", 3, "kg", "3 kg", "b1"), K("u1", 5, "m/s", "5 m/s", "b1"),
                            K("m2", 1, "kg", "1 kg", "b2"), K("u2", 1, "m/s", "1 m/s", "b2")], "v2",
              "Find the velocity of the 1 kg ball afterwards", ["coll.momentum", "coll.elastic_rel"],
              [U("v1", "m/s", "any"), U("v2", "m/s", "any")], facts=[("collision", "elastic")],
              entities=[("b1", "ball", "3 kg ball"), ("b2", "ball", "1 kg ball")])),
    # ------------------------------------------------------------------ dc circuits
    Example("dc-series-current", "Series Circuit", "dc_circuit",
            "A battery and two resistors in a single loop.",
            "A 12 V battery is connected to a 4 Ω resistor and an 8 Ω resistor in series. Find the current in the circuit.",
            S("dc_circuit", [K("V", 12, "V", "12 V", "bat"), K("R1", 4, "ohm", "4 Ω", "r1"), K("R2", 8, "ohm", "8 Ω", "r2")],
              "I", "Find the current in the circuit", ["dc.series2", "dc.ohm[R=R_eq]"], [U("R_eq", "ohm"), U("I", "A")],
              facts=[("edge", "V 1 0"), ("edge", "R1 1 2"), ("edge", "R2 2 0")],
              entities=[("bat", "battery", "battery"), ("r1", "resistor", "4 Ω"), ("r2", "resistor", "8 Ω")])),
    Example("dc-parallel-current", "Parallel Branches", "dc_circuit",
            "Two resistors side by side share the battery's voltage.",
            "A 6 Ω resistor and a 3 Ω resistor are connected in parallel across a 9 V battery. Find the total current drawn from the battery.",
            S("dc_circuit", [K("R1", 6, "ohm", "6 Ω", "r1"), K("R2", 3, "ohm", "3 Ω", "r2"), K("V", 9, "V", "9 V", "bat")],
              "I", "Find the total current drawn from the battery", ["dc.parallel2", "dc.ohm[R=R_eq]"],
              [U("R_eq", "ohm"), U("I", "A")], facts=[("edge", "V a 0"), ("edge", "R1 a 0"), ("edge", "R2 a 0")],
              entities=[("bat", "battery", "battery"), ("r1", "resistor", "6 Ω"), ("r2", "resistor", "3 Ω")])),
    Example("dc-voltage-divider", "Voltage Divider", "dc_circuit",
            "How the cell's voltage splits between two series resistors.",
            "A 10 Ω and a 20 Ω resistor are in series with a 6 V cell. What is the voltage across the 20 Ω resistor?",
            S("dc_circuit", [K("R1", 10, "ohm", "10 Ω", "r1"), K("R2", 20, "ohm", "20 Ω", "r2"), K("V", 6, "V", "6 V", "cell")],
              "V_R2", "What is the voltage across the 20 Ω resistor", ["dc.series2", "dc.ohm[R=R_eq]", "dc.ohm[V=V_R2,R=R2]"],
              [U("R_eq", "ohm"), U("I", "A"), U("V_R2", "V")],
              facts=[("edge", "V 1 0"), ("edge", "R1 1 2"), ("edge", "R2 2 0")],
              entities=[("cell", "battery", "cell"), ("r1", "resistor", "10 Ω"), ("r2", "resistor", "20 Ω")])),
    Example("dc-internal-resistance", "Tired Battery", "dc_circuit",
            "A cell's internal resistance eats into the current.",
            "A cell of EMF 1.5 V and internal resistance 0.5 Ω drives current through a 2.5 Ω lamp. Find the current.",
            S("dc_circuit", [K("E", 1.5, "V", "1.5 V", "cell"), K("r", 0.5, "ohm", "0.5 Ω", "cell"), K("R", 2.5, "ohm", "2.5 Ω", "lamp")],
              "I", "Find the current", ["dc.emf_internal"], [U("I", "A")],
              facts=[("edge", "E 1 0"), ("edge", "r 1 2"), ("edge", "R 2 0")],
              entities=[("cell", "battery", "cell"), ("lamp", "resistor", "lamp")], assumptions=["lamp is ohmic"])),
    Example("dc-heater-power", "Heater Power", "dc_circuit",
            "Total power delivered to two heaters in series.",
            "A 24 V supply powers two 6 Ω heaters connected in series. What total power does the supply deliver?",
            S("dc_circuit", [K("V", 24, "V", "24 V", "sup"), K("R1", 6, "ohm", "6 Ω", "h1"), K("R2", 6, "ohm", "6 Ω", "h2")],
              "P", "What total power does the supply deliver", ["dc.series2", "dc.ohm[R=R_eq]", "dc.power"],
              [U("R_eq", "ohm"), U("I", "A"), U("P", "W")],
              facts=[("edge", "V 1 0"), ("edge", "R1 1 2"), ("edge", "R2 2 0")],
              entities=[("sup", "battery", "supply"), ("h1", "resistor", "heater 1"), ("h2", "resistor", "heater 2")])),
    # ------------------------------------------------------------------ oscillators
    Example("spring-period", "Spring Bounce", "oscillator",
            "Period of a mass bouncing on a spring.",
            "A 0.5 kg mass on a spring of stiffness 200 N/m oscillates on a smooth table. Find the period.",
            S("oscillator", [K("m", 0.5, "kg", "0.5 kg", "m1"), K("k", 200, "N/m", "200 N/m", "sp")], "T",
              "Find the period", ["osc.spring_period"], [U("T", "s")], facts=[("system", "spring")],
              entities=[("m1", "block", "mass"), ("sp", "spring", "spring")])),
    Example("spring-max-speed", "Spring Speed", "oscillator",
            "Pull, release, and find the fastest moment.",
            "A 2 kg block attached to a 50 N/m spring is pulled 0.1 m from equilibrium and released. Find its maximum speed.",
            S("oscillator", [K("m", 2, "kg", "2 kg", "b1"), K("k", 50, "N/m", "50 N/m", "sp"), K("A", 0.1, "m", "0.1 m")],
              "v_max", "Find its maximum speed", ["osc.spring_vmax"], [U("v_max", "m/s")], facts=[("system", "spring")],
              entities=[("b1", "block", "block"), ("sp", "spring", "spring")])),
    Example("pendulum-small", "Grandfather Clock", "oscillator",
            "Small swings of a simple pendulum.",
            "A simple pendulum 1.2 m long makes small oscillations. Find its period.",
            S("oscillator", [K("L", 1.2, "m", "1.2 m"), G], "T", "Find its period", ["osc.pendulum_small"], [U("T", "s")],
              facts=[("system", "pendulum"), ("amplitude", "small")], entities=[("bob", "bob", "bob")])),
    Example("pendulum-5deg", "Gentle Swing", "oscillator",
            "Released from 5°: still small enough for the simple formula?",
            "A pendulum of length 0.8 m is released from 5° to the vertical. Find its period.",
            S("oscillator", [K("L", 0.8, "m", "0.8 m"), K("theta0", deg(5), "rad", "5°"), G], "T",
              "Find its period", ["osc.pendulum_small"], [U("T", "s")], facts=[("system", "pendulum")],
              entities=[("bob", "bob", "bob")])),
    # ------------------------------------------------------------------ showcase: inconsistent
    Example("pendulum-40deg", "Big Swing (Inconsistent)", "oscillator",
            "At 40° the small-angle law and the real swing disagree, and PhysGate says so.",
            "A pendulum of length 2 m is released from 40° to the vertical. Find its period.",
            S("oscillator", [K("L", 2, "m", "2 m"), K("theta0", deg(40), "rad", "40°"), G], "T",
              "Find its period", ["osc.pendulum_small"], [U("T", "s")], facts=[("system", "pendulum")],
              entities=[("bob", "bob", "bob")]), expect="inconsistent"),
    # ------------------------------------------------------------------ formula only
    Example("formula-kinetic-energy", "Car Kinetic Energy", "formula_only",
            "One formula, no simulator: labelled solved, not cross-checked.",
            "A 1200 kg car moves at 25 m/s. Find its kinetic energy.",
            S("formula_only", [K("m", 1200, "kg", "1200 kg", "car"), K("v", 25, "m/s", "25 m/s", "car")], "K",
              "Find its kinetic energy", ["energy.kinetic"], [U("K", "J")], entities=[("car", "cart", "car")]),
            expect="solved"),
    Example("formula-newton2", "Push a Box", "formula_only",
            "Newton's second law with a single force.",
            "A net force of 30 N acts on a 6 kg box. Find its acceleration.",
            S("formula_only", [K("F", 30, "N", "30 N"), K("m", 6, "kg", "6 kg", "box")], "a",
              "Find its acceleration", ["mech.newton2"], [U("a", "m/s^2")], entities=[("box", "block", "box")]),
            expect="solved"),
    Example("formula-train", "Speeding Train", "formula_only",
            "Constant acceleration between two speeds.",
            "A train accelerates uniformly from 10 m/s to 30 m/s in 8 s. Find its acceleration.",
            S("formula_only", [K("u", 10, "m/s", "10 m/s"), K("v", 30, "m/s", "30 m/s"), K("t", 8, "s", "8 s")], "a",
              "Find its acceleration", ["kin.v_uat"], [U("a", "m/s^2")], entities=[("tr", "cart", "train")]),
            expect="solved"),
    # ------------------------------------------------------------------ showcase: abstain
    Example("collision-at-rest-abstain", "“At Rest” (Abstains)", "collision",
            "A value implied only by words is refused by strict grounding. See how PhysGate says no.",
            "A 3 kg ball moving at 4 m/s hits a 1 kg ball at rest and they stick together. Find their common velocity.",
            S("collision", [K("m1", 3, "kg", "3 kg", "b1"), K("u1", 4, "m/s", "4 m/s", "b1"),
                            K("m2", 1, "kg", "1 kg", "b2"), K("u2", 0, "m/s", "at rest", "b2")], "v",
              "Find their common velocity", ["coll.perfectly_inelastic"], [U("v", "m/s")],
              facts=[("collision", "perfectly inelastic")], entities=[("b1", "ball", "3 kg ball"), ("b2", "ball", "1 kg ball")]),
            expect="abstained"),
]

BY_ID = {e.id: e for e in EXAMPLES}
BY_TEXT = {e.text.strip(): e for e in EXAMPLES}
