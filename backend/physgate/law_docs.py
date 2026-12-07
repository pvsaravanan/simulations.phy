"""Plain-language documentation for every law in the library.

Kept separate from ``laws.py`` (which the gates use) so the prose can change
without touching the law library version. ``tests/test_law_docs.py`` checks
that every law has complete docs and that every symbol is explained.

Each entry:
- brief:       one or two sentences: what the law says.
- explanation: short paragraphs: the idea behind it, when it applies, what it hides.
- symbols:     symbol -> meaning (units come from the law itself).
- example:     a worked example (problem, steps, answer), g = 9.81 m/s².
- pitfalls:    common mistakes.
"""

from __future__ import annotations

from typing import TypedDict


class Example(TypedDict):
    problem: str
    steps: list[str]
    answer: str


class LawDoc(TypedDict):
    brief: str
    explanation: list[str]
    symbols: dict[str, str]
    example: Example
    pitfalls: list[str]


G = "acceleration due to gravity (9.81 m/s² near Earth's surface)"

DOCS: dict[str, LawDoc] = {
    # ------------------------------------------------------------------ kinematics
    "kin.v_uat": {
        "brief": "When acceleration is constant, velocity changes by the same amount every second: "
                 "final velocity = starting velocity + acceleration × time.",
        "explanation": [
            "Acceleration is the rate at which velocity changes. If that rate never changes, then after t seconds "
            "the velocity has changed by exactly a × t, and you just add that to where you started.",
            "On a velocity–time graph this is a straight line: u is where it starts and a is its slope.",
            "Signs matter. Pick one direction as positive. A negative a means the object is slowing down if it is "
            "moving in the positive direction, and v can pass through zero and turn negative (the object turns around).",
        ],
        "symbols": {"v": "velocity after time t", "u": "initial velocity (at t = 0)", "a": "constant acceleration",
                    "t": "time elapsed"},
        "example": {
            "problem": "A car moving at 5 m/s accelerates at 2 m/s² for 4 s. How fast is it going?",
            "steps": ["v = u + a·t", "v = 5 + 2 × 4", "v = 5 + 8"],
            "answer": "v = 13 m/s",
        },
        "pitfalls": [
            "Using it when acceleration changes (for example a car whose driver eases off the pedal).",
            "Mixing up speed and velocity: when an object reverses, v changes sign.",
        ],
    },
    "kin.s_uat": {
        "brief": "Under constant acceleration, the distance covered is what you would cover at the starting speed "
                 "(u·t) plus the extra from speeding up (½·a·t²).",
        "explanation": [
            "If nothing accelerated you, you'd cover u·t. Accelerating adds distance that grows with the square of "
            "the time, because you keep going faster: in each second you travel further than in the one before.",
            "On a velocity–time graph, s is the area under the line: a rectangle (u·t) plus a triangle (½·a·t²).",
            "The t² is why a dropped object falls 4.9 m in the first second but 44 m in the first three.",
        ],
        "symbols": {"s": "displacement (change in position) after time t", "u": "initial velocity",
                    "a": "constant acceleration", "t": "time elapsed"},
        "example": {
            "problem": "A car moving at 5 m/s accelerates at 2 m/s² for 4 s. How far does it go?",
            "steps": ["s = u·t + ½·a·t²", "s = 5 × 4 + ½ × 2 × 4²", "s = 20 + 16"],
            "answer": "s = 36 m",
        },
        "pitfalls": [
            "Forgetting the ½ in ½·a·t².",
            "s is displacement, not total distance travelled: if the object turns around, the two differ.",
        ],
    },
    "kin.v2_uas": {
        "brief": "Links speed and distance directly, with no time involved: v² = u² + 2·a·s.",
        "explanation": [
            "Combine v = u + a·t and s = u·t + ½·a·t² and eliminate t, and this is what remains. Use it when a "
            "problem gives a distance but says nothing about time.",
            "It is also the work–energy theorem in disguise: multiply by ½m and you get "
            "½mv² − ½mu² = (ma)·s, change in kinetic energy = force × distance.",
            "If u² + 2·a·s comes out negative, the object never reaches that distance: it stops and turns back first.",
        ],
        "symbols": {"v": "speed after covering distance s", "u": "initial speed", "a": "constant acceleration",
                    "s": "displacement"},
        "example": {
            "problem": "A cyclist at 4 m/s accelerates at 1.5 m/s² over 12 m. What is her final speed?",
            "steps": ["v² = u² + 2·a·s", "v² = 4² + 2 × 1.5 × 12 = 16 + 36 = 52", "v = √52"],
            "answer": "v ≈ 7.21 m/s",
        },
        "pitfalls": [
            "Forgetting to take the square root at the end.",
            "The equation gives v², so it cannot tell you the direction of v.",
        ],
    },
    "kin.s_rest": {
        "brief": "Starting from rest with constant acceleration, distance grows with the square of time: s = ½·a·t².",
        "explanation": [
            "This is s = u·t + ½·a·t² with u = 0. Double the time and you cover four times the distance.",
            "That's why the dots of a falling object photographed at equal time steps get further and further apart: "
            "the gaps grow as 1, 3, 5, 7, ... (odd numbers), and their running total is 1, 4, 9, 16, ...",
            "Notice there is no u in this law: \"starts from rest\" is built into the law itself. That is how "
            "PhysGate handles \"from rest\" honestly. It never turns words like \"at rest\" into a known "
            "value of 0; it picks the law whose validity condition says so, and records it in the ledger.",
        ],
        "symbols": {"s": "distance covered from rest", "a": "constant acceleration", "t": "time elapsed"},
        "example": {
            "problem": "A sled starts from rest and accelerates at 3 m/s² for 5 s. How far does it go?",
            "steps": ["s = ½·a·t²", "s = ½ × 3 × 5²", "s = ½ × 3 × 25"],
            "answer": "s = 37.5 m",
        },
        "pitfalls": [
            "Using it when the object was already moving: then you need s = u·t + ½·a·t².",
        ],
    },
    "kin.v_rest": {
        "brief": "Starting from rest, the speed after a distance s under constant acceleration a is v = √(2·a·s).",
        "explanation": [
            "This is v² = u² + 2·a·s with u = 0. Speed grows with the square root of distance: to double your "
            "speed you need four times the runway.",
            "It explains why stopping distances grow so fast with speed: braking is the same law run backwards, "
            "so twice the speed needs four times the distance to stop.",
        ],
        "symbols": {"v": "speed reached", "a": "constant acceleration", "s": "distance covered from rest"},
        "example": {
            "problem": "A plane starts from rest and accelerates at 2.5 m/s² down a 20 m track. What speed does it reach?",
            "steps": ["v² = 2·a·s", "v² = 2 × 2.5 × 20 = 100", "v = √100"],
            "answer": "v = 10 m/s",
        },
        "pitfalls": [
            "Assuming speed is proportional to distance. It's proportional to the square root.",
        ],
    },
    # ------------------------------------------------------------------ projectile
    "proj.range_level": {
        "brief": "A projectile launched and landing at the same height travels R = v₀²·sin(2θ)/g horizontally.",
        "explanation": [
            "Split the launch velocity into a horizontal part v₀·cosθ, which never changes, and a vertical part "
            "v₀·sinθ, which gravity slows, reverses, and brings back. The time in the air is 2·v₀·sinθ/g; "
            "multiply by the horizontal speed and use 2·sinθ·cosθ = sin2θ.",
            "Range peaks at 45°, and complementary angles (30° and 60°, say) land at the same spot: one flies low "
            "and fast, the other high and slow.",
            "Range grows with the square of launch speed: kick twice as hard and the ball goes four times as far.",
        ],
        "symbols": {"R": "horizontal range (launch point to landing point)", "v0": "launch speed",
                    "theta": "launch angle above the horizontal", "g": G},
        "example": {
            "problem": "A ball is kicked from level ground at 20 m/s at 30° above the horizontal. How far does it land?",
            "steps": ["R = v₀²·sin(2θ)/g", "R = 20² × sin(60°) / 9.81", "R = 400 × 0.8660 / 9.81"],
            "answer": "R ≈ 35.31 m",
        },
        "pitfalls": [
            "Using it when the landing point is higher or lower than the launch point (a cliff, a table).",
            "Calculators in radian mode: sin(60) in radians is a very different number.",
            "Real balls have air resistance, so real ranges are shorter, and the best angle is below 45°.",
        ],
    },
    "proj.max_height": {
        "brief": "The highest point a projectile reaches above its launch point is H = v₀²·sin²θ/(2g).",
        "explanation": [
            "Only the vertical part of the velocity, v₀·sinθ, fights gravity. At the top that vertical part is zero "
            "(the ball is moving purely sideways), so apply v² = u² − 2gH vertically with v = 0.",
            "The horizontal speed plays no part in how high the ball goes: a ball thrown straight up at 10 m/s and "
            "one thrown at 10 m/s vertically while also moving sideways peak at the same height.",
        ],
        "symbols": {"H": "maximum height above the launch point", "v0": "launch speed",
                    "theta": "launch angle above the horizontal", "g": G},
        "example": {
            "problem": "A stone is thrown at 20 m/s at 30° above the horizontal. How high does it rise above the launch point?",
            "steps": ["H = v₀²·sin²θ / (2g)", "H = 20² × sin²(30°) / (2 × 9.81)", "H = 400 × 0.25 / 19.62"],
            "answer": "H ≈ 5.10 m",
        },
        "pitfalls": [
            "sin²θ means (sinθ)², not sin(θ²).",
            "H is measured from the launch point. If it was thrown from a 2 m height, add 2 m to get the height "
            "above the ground.",
        ],
    },
    "proj.time_level": {
        "brief": "A projectile on level ground stays in the air for T = 2·v₀·sinθ/g.",
        "explanation": [
            "Vertically the ball goes up at v₀·sinθ and gravity removes g of that speed each second, so it takes "
            "v₀·sinθ/g to reach the top, and the same time again to come back down.",
            "The flight time depends only on the vertical part of the launch velocity. A steeper launch at the same "
            "speed stays up longer.",
        ],
        "symbols": {"T": "time of flight (launch to landing)", "v0": "launch speed",
                    "theta": "launch angle above the horizontal", "g": G},
        "example": {
            "problem": "A football is kicked at 20 m/s at 30° from level ground. How long is it in the air?",
            "steps": ["T = 2·v₀·sinθ / g", "T = 2 × 20 × sin(30°) / 9.81", "T = 20 / 9.81"],
            "answer": "T ≈ 2.04 s",
        },
        "pitfalls": [
            "Using it for a launch from a height: then the descent is longer than the ascent.",
        ],
    },
    "proj.horiz_time": {
        "brief": "An object launched horizontally from height h takes time T to land, where h = ½·g·T². "
                 "Its sideways speed doesn't change that time.",
        "explanation": [
            "Launched horizontally, the object starts with zero vertical velocity, so vertically it is just "
            "falling from rest: h = ½·g·T², which gives T = √(2h/g).",
            "This is the surprising part: a bullet fired horizontally and a bullet dropped from the same height hit "
            "the ground at the same moment. Horizontal and vertical motion are independent.",
        ],
        "symbols": {"h": "launch height above the landing level", "g": G, "T": "time to fall"},
        "example": {
            "problem": "A ball rolls horizontally off a 45 m cliff. How long until it lands?",
            "steps": ["h = ½·g·T²  →  T = √(2h/g)", "T = √(2 × 45 / 9.81)", "T = √9.174"],
            "answer": "T ≈ 3.03 s",
        },
        "pitfalls": [
            "Thinking a faster horizontal launch falls more slowly. It doesn't: it just lands further away.",
            "Only for a horizontal launch. An upward or downward launch angle adds a vertical starting speed.",
        ],
    },
    "proj.horiz_range": {
        "brief": "With no air resistance, horizontal speed is constant, so horizontal distance = horizontal speed × time.",
        "explanation": [
            "Gravity pulls straight down, so nothing speeds up or slows down the sideways motion. The horizontal "
            "position just grows steadily: R = v₀·T.",
            "Pair it with a law that gives the time of flight, for example h = ½·g·T² for a horizontal launch, "
            "to find where something lands.",
        ],
        "symbols": {"R": "horizontal distance travelled", "v0": "horizontal speed (constant)", "T": "time in the air"},
        "example": {
            "problem": "A ball rolls off a cliff at 12 m/s and is in the air for 3.03 s. How far from the base does it land?",
            "steps": ["R = v₀·T", "R = 12 × 3.03"],
            "answer": "R ≈ 36.4 m",
        },
        "pitfalls": [
            "For an angled launch, use the horizontal part v₀·cosθ, not the full launch speed.",
        ],
    },
    # ------------------------------------------------------------------ incline
    "incline.newton2_frictionless": {
        "brief": "On a frictionless slope, a block slides down with acceleration a = g·sinθ, whatever its mass.",
        "explanation": [
            "Split gravity into two parts: one pressing into the slope (g·cosθ), cancelled by the surface pushing "
            "back, and one along the slope (g·sinθ), which nothing opposes. That leftover part is the acceleration.",
            "At θ = 0 (flat) nothing happens, and at θ = 90° (a vertical drop) it becomes free fall, a = g. "
            "The slope \"dilutes\" gravity.",
            "Mass cancels: a heavy block and a light one slide down together.",
        ],
        "symbols": {"a": "acceleration down the slope", "g": G, "theta": "slope angle above the horizontal"},
        "example": {
            "problem": "A block slides down a smooth 30° ramp. What is its acceleration?",
            "steps": ["a = g·sinθ", "a = 9.81 × sin(30°)", "a = 9.81 × 0.5"],
            "answer": "a ≈ 4.91 m/s²",
        },
        "pitfalls": [
            "Using cosθ instead of sinθ. Check the limits: a flat surface (θ = 0) must give a = 0.",
        ],
    },
    "incline.newton2_kinetic": {
        "brief": "A block sliding down a slope with kinetic friction accelerates at a = g·(sinθ − μₖ·cosθ).",
        "explanation": [
            "Gravity pulls down the slope with g·sinθ (per kilogram). The surface pushes back with a normal force of "
            "g·cosθ, and friction opposes the sliding with μₖ times that normal force. The difference is what's "
            "left to accelerate the block.",
            "If tanθ < μ the formula gives a negative number. That doesn't mean the block slides uphill: friction "
            "simply holds it still (static friction takes over). The law's validity condition, \"block is sliding "
            "down\", is no longer met.",
            "Steeper slopes help twice: more pull along the slope and less normal force, so less friction.",
        ],
        "symbols": {"a": "acceleration down the slope", "g": G, "theta": "slope angle above the horizontal",
                    "mu_k": "coefficient of kinetic friction (no units)"},
        "example": {
            "problem": "A box slides down a 40° ramp with μₖ = 0.3. What is its acceleration?",
            "steps": ["a = g·(sinθ − μₖ·cosθ)", "a = 9.81 × (sin40° − 0.3 × cos40°)",
                      "a = 9.81 × (0.6428 − 0.2298) = 9.81 × 0.4130"],
            "answer": "a ≈ 4.05 m/s²",
        },
        "pitfalls": [
            "Applying it when the block doesn't slide (tanθ ≤ μ): the answer would be a nonsense negative acceleration.",
            "For a block pushed UP a slope, friction points down the slope and the sign in front of μₖ flips.",
        ],
    },
    # ------------------------------------------------------------------ atwood
    "atwood.accel": {
        "brief": "Two masses hanging over an ideal pulley accelerate at a = (m₁ − m₂)·g/(m₁ + m₂).",
        "explanation": [
            "Think of the rope and both masses as one system. The force that drives it is the difference in the two "
            "weights, (m₁ − m₂)·g. The mass that has to be accelerated is all of it, m₁ + m₂. Newton's second law, "
            "a = net force / total mass, gives the formula.",
            "Nearly equal masses give a tiny acceleration. That's why Atwood built the machine (1784): to slow free "
            "fall down enough to measure it.",
            "The answer is always smaller than g. Only if m₂ were zero would m₁ fall freely.",
        ],
        "symbols": {"a": "acceleration of each mass", "m1": "the heavier mass (it moves down)",
                    "m2": "the lighter mass (it moves up)", "g": G},
        "example": {
            "problem": "Masses of 5 kg and 3 kg hang over a light frictionless pulley. Find the acceleration.",
            "steps": ["a = (m₁ − m₂)·g / (m₁ + m₂)", "a = (5 − 3) × 9.81 / (5 + 3)", "a = 19.62 / 8"],
            "answer": "a ≈ 2.45 m/s²",
        },
        "pitfalls": [
            "Dividing by m₁ − m₂ or by only one mass. Both masses must be accelerated.",
            "Real pulleys have mass and friction, which make the acceleration smaller.",
        ],
    },
    "atwood.tension": {
        "brief": "The rope in an ideal Atwood machine pulls with tension T = 2·m₁·m₂·g/(m₁ + m₂).",
        "explanation": [
            "The tension sits between the two weights: less than the heavier weight (or m₁ couldn't accelerate "
            "down) and more than the lighter weight (or m₂ couldn't accelerate up).",
            "Write Newton's second law for each mass: m₁g − T = m₁a and T − m₂g = m₂a. Solving them together gives "
            "this formula. It is the harmonic mean of the two weights.",
            "With equal masses T equals each weight and nothing accelerates.",
        ],
        "symbols": {"T": "tension in the rope (same on both sides)", "m1": "one hanging mass",
                    "m2": "the other hanging mass", "g": G},
        "example": {
            "problem": "Masses of 5 kg and 3 kg hang over a light frictionless pulley. Find the rope tension.",
            "steps": ["T = 2·m₁·m₂·g / (m₁ + m₂)", "T = 2 × 5 × 3 × 9.81 / 8", "T = 294.3 / 8"],
            "answer": "T ≈ 36.8 N",
        },
        "pitfalls": [
            "Assuming the tension equals the heavier weight. That's only true if nothing accelerates.",
        ],
    },
    # ------------------------------------------------------------------ collision
    "coll.momentum": {
        "brief": "In a collision with no outside push, total momentum (mass × velocity, added up) is the same "
                 "before and after.",
        "explanation": [
            "During the collision each body pushes on the other with equal and opposite forces (Newton's third law) "
            "for the same time. What one body gains in momentum, the other loses.",
            "This holds for every kind of collision: bouncy, squashy, or sticky. Kinetic energy is a different "
            "story: it is only kept in a perfectly elastic collision.",
            "Velocity has a sign. Choose a positive direction; a body moving the other way has negative velocity "
            "and negative momentum.",
        ],
        "symbols": {"m1": "mass of body 1", "m2": "mass of body 2", "u1": "velocity of body 1 before",
                    "u2": "velocity of body 2 before", "v1": "velocity of body 1 after",
                    "v2": "velocity of body 2 after"},
        "example": {
            "problem": "A 2 kg cart at 6 m/s hits a 4 kg cart at rest. Afterwards the 2 kg cart moves at −2 m/s "
                       "(it bounces back). How fast does the 4 kg cart move?",
            "steps": ["m₁u₁ + m₂u₂ = m₁v₁ + m₂v₂", "2 × 6 + 4 × 0 = 2 × (−2) + 4·v₂", "12 = −4 + 4·v₂  →  v₂ = 16/4"],
            "answer": "v₂ = 4 m/s",
        },
        "pitfalls": [
            "Dropping the minus sign for a body moving backwards.",
            "Applying it when an outside force acts during the impact (friction with the ground over a long crash, "
            "a wall, a rope).",
            "One equation, two unknowns: you need a second fact (the other final velocity, an elastic collision, or "
            "the bodies sticking together) to find both final velocities.",
        ],
    },
    "coll.elastic_rel": {
        "brief": "In a perfectly elastic collision, the bodies separate at the same relative speed they approached "
                 "with: v₂ − v₁ = u₁ − u₂.",
        "explanation": [
            "\"Elastic\" means no kinetic energy is lost. Combining energy conservation with momentum conservation "
            "gives this much simpler linear rule: the approach speed equals the separation speed.",
            "Together with momentum conservation it pins down both final velocities. For equal masses the result is "
            "striking: the bodies simply swap velocities (Newton's cradle).",
            "Real collisions lose some energy, so they separate a little slower than they approached. The ratio is "
            "called the coefficient of restitution.",
        ],
        "symbols": {"v1": "velocity of body 1 after", "v2": "velocity of body 2 after",
                    "u1": "velocity of body 1 before", "u2": "velocity of body 2 before"},
        "example": {
            "problem": "A 2 kg cart at 6 m/s hits a 4 kg cart at rest, elastically. Find both final velocities.",
            "steps": ["Relative speed: v₂ − v₁ = u₁ − u₂ = 6", "Momentum: 2·v₁ + 4·v₂ = 12",
                      "Substitute v₂ = v₁ + 6: 2·v₁ + 4·v₁ + 24 = 12  →  v₁ = −2, v₂ = 4"],
            "answer": "v₁ = −2 m/s (bounces back), v₂ = 4 m/s",
        },
        "pitfalls": [
            "Getting the order wrong: after the collision it's v₂ − v₁ (body 2 is ahead); before it's u₁ − u₂.",
            "Using it for a collision that loses energy (most real ones).",
        ],
    },
    "coll.perfectly_inelastic": {
        "brief": "When two bodies stick together, they move off at the common velocity "
                 "v = (m₁u₁ + m₂u₂)/(m₁ + m₂).",
        "explanation": [
            "Momentum is still conserved, and because the bodies end with one shared velocity, there is only one "
            "unknown, so the momentum equation alone gives the answer.",
            "This is the collision that loses the most kinetic energy possible (the rest goes into heat, sound and "
            "bending). A ballistic pendulum uses it to measure bullet speeds.",
        ],
        "symbols": {"m1": "mass of body 1", "m2": "mass of body 2", "u1": "velocity of body 1 before",
                    "u2": "velocity of body 2 before", "v": "common velocity after they stick"},
        "example": {
            "problem": "A 3 kg ball moving at 4 m/s hits a 1 kg ball at rest, and they stick. How fast do they move?",
            "steps": ["(m₁ + m₂)·v = m₁u₁ + m₂u₂", "(3 + 1)·v = 3 × 4 + 1 × 0", "v = 12 / 4"],
            "answer": "v = 3 m/s",
        },
        "pitfalls": [
            "Assuming kinetic energy is conserved. Here it isn't: in the example it drops from 24 J to 18 J.",
        ],
    },
    # ------------------------------------------------------------------ dc circuits
    "dc.ohm": {
        "brief": "The voltage across a resistor equals the current through it times its resistance: V = I·R.",
        "explanation": [
            "Voltage is the \"push\" that drives charge, resistance is how hard the component resists the flow, and "
            "current is how much charge flows per second. More push means more current; more resistance means less.",
            "Rearranged: I = V/R. Double the voltage across a resistor and the current doubles.",
            "It holds for \"ohmic\" components such as metal-film resistors at steady temperature. A filament lamp "
            "warms up and its resistance changes, and a diode doesn't obey it at all.",
        ],
        "symbols": {"V": "voltage across the component", "I": "current through it", "R": "its resistance"},
        "example": {
            "problem": "A current of 2 A flows through a 6 Ω resistor. What is the voltage across it?",
            "steps": ["V = I·R", "V = 2 × 6"],
            "answer": "V = 12 V",
        },
        "pitfalls": [
            "Using the battery's total voltage for one resistor in a series chain. Each resistor gets only its share.",
        ],
    },
    "dc.series2": {
        "brief": "Two resistors in series (one after the other) act like a single resistor of R₁ + R₂.",
        "explanation": [
            "In series the same current must pass through both resistors, one after the other, so their "
            "resistances stack up, like two narrow sections of the same pipe.",
            "The battery's voltage is shared in proportion to resistance: the bigger resistor takes the bigger share. "
            "That's a voltage divider.",
            "The combination is always bigger than either resistor alone.",
        ],
        "symbols": {"R_eq": "equivalent (total) resistance", "R1": "first resistor", "R2": "second resistor"},
        "example": {
            "problem": "A 10 Ω and a 20 Ω resistor are in series with a 6 V battery. Find the total resistance and the current.",
            "steps": ["R_eq = R₁ + R₂ = 10 + 20 = 30 Ω", "I = V / R_eq = 6 / 30"],
            "answer": "R_eq = 30 Ω, I = 0.2 A",
        },
        "pitfalls": [
            "Using the parallel formula. Series means a single path; there is no junction between the resistors.",
        ],
    },
    "dc.series3": {
        "brief": "Three resistors in series add up: R_eq = R₁ + R₂ + R₃.",
        "explanation": [
            "Exactly like two in series: one path, one current, and every resistor adds its own opposition to the flow.",
            "Remove any one resistor (break the chain) and the current stops everywhere. That's why old "
            "series-wired Christmas lights all went out when one bulb failed.",
        ],
        "symbols": {"R_eq": "equivalent (total) resistance", "R1": "first resistor", "R2": "second resistor",
                    "R3": "third resistor"},
        "example": {
            "problem": "Resistors of 2 Ω, 3 Ω and 5 Ω are connected in series. What is the total resistance?",
            "steps": ["R_eq = R₁ + R₂ + R₃", "R_eq = 2 + 3 + 5"],
            "answer": "R_eq = 10 Ω",
        },
        "pitfalls": [
            "Assuming the current is \"used up\" along the chain. It's the same in every resistor; the voltage is "
            "what drops.",
        ],
    },
    "dc.parallel2": {
        "brief": "Two resistors in parallel (side by side) act like a single resistor of R₁·R₂/(R₁ + R₂), "
                 "smaller than either.",
        "explanation": [
            "In parallel each resistor gets the full voltage and offers its own path, so the current has two ways "
            "through. More paths means less total opposition, like opening a second checkout lane.",
            "The product-over-sum form is 1/R_eq = 1/R₁ + 1/R₂ for two resistors. Two equal resistors in parallel "
            "give half the resistance of one.",
            "The current splits in inverse proportion to resistance: the smaller resistor carries more current.",
        ],
        "symbols": {"R_eq": "equivalent (total) resistance", "R1": "first branch resistor",
                    "R2": "second branch resistor"},
        "example": {
            "problem": "A 6 Ω and a 3 Ω resistor are connected in parallel. What is their combined resistance?",
            "steps": ["R_eq = R₁·R₂ / (R₁ + R₂)", "R_eq = 6 × 3 / (6 + 3)", "R_eq = 18 / 9"],
            "answer": "R_eq = 2 Ω",
        },
        "pitfalls": [
            "Adding them as if in series. A parallel combination is always smaller than the smallest resistor.",
            "The product-over-sum shortcut only works for exactly two resistors.",
        ],
    },
    "dc.power": {
        "brief": "The electrical power delivered to a component is voltage × current: P = V·I.",
        "explanation": [
            "Voltage is energy per unit of charge (joules per coulomb) and current is charge per second, so their "
            "product is energy per second: watts.",
            "Combined with Ohm's law it can also be written P = I²R or P = V²/R. The I²R form shows why power lines "
            "use high voltage: for the same power, a smaller current wastes much less energy heating the wires.",
            "In a resistor, all of this power becomes heat.",
        ],
        "symbols": {"P": "power delivered", "V": "voltage across the component", "I": "current through it"},
        "example": {
            "problem": "A heater draws 0.5 A from a 12 V supply. What power does it use?",
            "steps": ["P = V·I", "P = 12 × 0.5"],
            "answer": "P = 6 W",
        },
        "pitfalls": [
            "Using the supply voltage with the current of just one branch (or the other way round). V and I must "
            "belong to the same component.",
        ],
    },
    "dc.emf_internal": {
        "brief": "A real cell has internal resistance r, so the current it drives through a load R is I = E/(R + r).",
        "explanation": [
            "Inside every battery there is a small resistance that the current must also flow through. The cell's "
            "EMF, E, pushes current around the whole loop: through the outside load R and through r.",
            "Some voltage is \"lost\" inside the cell (I·r), so the terminal voltage you would measure is E − I·r, "
            "a little less than E. The harder you draw current, the more the voltage sags.",
            "That's why a flat or cold battery seems weak: its internal resistance has grown.",
        ],
        "symbols": {"I": "current in the loop", "E": "EMF of the cell (its voltage with no current)",
                    "R": "external load resistance", "r": "internal resistance of the cell"},
        "example": {
            "problem": "A 1.5 V cell with internal resistance 0.5 Ω drives a 2.5 Ω lamp. What current flows?",
            "steps": ["I = E / (R + r)", "I = 1.5 / (2.5 + 0.5)", "I = 1.5 / 3"],
            "answer": "I = 0.5 A",
        },
        "pitfalls": [
            "Forgetting r and using I = E/R, which overestimates the current.",
        ],
    },
    # ------------------------------------------------------------------ oscillators
    "osc.spring_period": {
        "brief": "A mass on an ideal spring oscillates with period T = 2π·√(m/k), however far you pull it.",
        "explanation": [
            "A heavier mass is harder to get moving, so it swings more slowly (bigger m, longer T). A stiffer spring "
            "pulls back harder, so it swings faster (bigger k, shorter T).",
            "The amplitude doesn't appear. Pull it further and the spring pulls back harder in exact proportion, so "
            "the mass covers the extra distance at higher speed in the same time. This is the defining feature of "
            "simple harmonic motion.",
            "Because of the square root, you need four times the mass to double the period.",
        ],
        "symbols": {"T": "period: time for one full back-and-forth", "m": "the oscillating mass",
                    "k": "spring constant (stiffness: force per metre of stretch)"},
        "example": {
            "problem": "A 0.5 kg mass bounces on a spring with k = 200 N/m. What is the period?",
            "steps": ["T = 2π·√(m/k)", "T = 2π × √(0.5/200) = 2π × √0.0025", "T = 2π × 0.05"],
            "answer": "T ≈ 0.314 s",
        },
        "pitfalls": [
            "Writing √(k/m). Check: a heavier mass must give a longer period.",
            "Confusing the period T (seconds per cycle) with the frequency f = 1/T (cycles per second).",
        ],
    },
    "osc.pendulum_small": {
        "brief": "A simple pendulum making small swings has period T = 2π·√(L/g), set only by its length.",
        "explanation": [
            "For small swings, the restoring pull of gravity is almost exactly proportional to how far the bob is "
            "displaced, the same condition that makes a spring oscillate in SHM, so the period doesn't depend on "
            "the amplitude.",
            "Neither the mass nor (for small swings) the amplitude matters. A 1 m pendulum ticks with a period of "
            "about 2 s anywhere on Earth, which is why pendulums kept time for 300 years.",
            "\"Small\" really matters. The law uses sinθ ≈ θ, and at large angles the true period is longer: about "
            "3% longer at 40° and 18% longer at 90°. Try the slider.",
        ],
        "symbols": {"T": "period of one full swing (there and back)", "L": "length from pivot to the bob's centre",
                    "g": G},
        "example": {
            "problem": "A pendulum is 1 m long and swings through small angles. What is its period?",
            "steps": ["T = 2π·√(L/g)", "T = 2π × √(1/9.81) = 2π × 0.3193"],
            "answer": "T ≈ 2.01 s",
        },
        "pitfalls": [
            "Using it for big swings. PhysGate flags this as Inconsistent because the simulator, which uses the "
            "full sinθ, disagrees.",
            "Thinking a heavier bob swings faster. It doesn't.",
        ],
    },
    "osc.spring_vmax": {
        "brief": "A mass oscillating on a spring moves fastest through the middle, at v_max = A·√(k/m).",
        "explanation": [
            "At the ends of the swing all the energy is stored in the stretched spring, ½kA². In the middle the "
            "spring is relaxed and all of it is kinetic, ½mv². Setting them equal gives this law.",
            "Equivalently, v_max = A·ω, where ω = √(k/m) is the angular frequency: a bigger swing covered in the "
            "same time means a faster pass through the middle.",
        ],
        "symbols": {"v_max": "maximum speed (at the equilibrium point)", "A": "amplitude: furthest distance from equilibrium",
                    "k": "spring constant", "m": "the oscillating mass"},
        "example": {
            "problem": "A 2 kg block on a 50 N/m spring is pulled 0.1 m and released. What is its top speed?",
            "steps": ["v_max = A·√(k/m)", "v_max = 0.1 × √(50/2) = 0.1 × √25", "v_max = 0.1 × 5"],
            "answer": "v_max = 0.5 m/s",
        },
        "pitfalls": [
            "Taking A as the full end-to-end distance. It is half of that (centre to one end).",
        ],
    },
    # ------------------------------------------------------------------ general
    "energy.kinetic": {
        "brief": "A moving object carries kinetic energy K = ½·m·v².",
        "explanation": [
            "Kinetic energy is the work you must do to bring a mass from rest up to speed v. Push with force F over "
            "a distance d and you give it F·d of energy. Do the algebra with constant acceleration and that work "
            "comes out as exactly ½mv².",
            "The v² is what makes speed so dangerous: a car at 100 km/h carries four times the energy of the same "
            "car at 50 km/h, and needs four times the distance to stop.",
            "It is valid at everyday speeds. Near the speed of light you need relativity.",
        ],
        "symbols": {"K": "kinetic energy", "m": "mass", "v": "speed"},
        "example": {
            "problem": "A 1200 kg car travels at 15 m/s. What is its kinetic energy?",
            "steps": ["K = ½·m·v²", "K = ½ × 1200 × 15²", "K = 600 × 225"],
            "answer": "K = 135 000 J (135 kJ)",
        },
        "pitfalls": [
            "Forgetting to square the speed, or squaring the mass instead.",
            "Using km/h. Convert to m/s first (divide by 3.6).",
        ],
    },
    "mech.newton2": {
        "brief": "The net force on an object equals its mass times its acceleration: F = m·a.",
        "explanation": [
            "Force is what changes motion. The same push gives a light object a big acceleration and a heavy object "
            "a small one: a = F/m.",
            "F means the net (total) force: add all forces with their directions. If they cancel, a = 0 and the "
            "object keeps doing what it was doing (Newton's first law).",
            "Acceleration points the same way as the net force, which isn't necessarily the way the object is moving.",
        ],
        "symbols": {"F": "net force on the object", "m": "its mass", "a": "its acceleration"},
        "example": {
            "problem": "What net force gives a 3 kg trolley an acceleration of 4 m/s²?",
            "steps": ["F = m·a", "F = 3 × 4"],
            "answer": "F = 12 N",
        },
        "pitfalls": [
            "Using one applied force when there is also friction or another force: F must be the net force.",
            "Using weight in newtons where the mass in kilograms is needed (or vice versa).",
        ],
    },
}
