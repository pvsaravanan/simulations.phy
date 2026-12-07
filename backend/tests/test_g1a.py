import math

from physgate.gates import check_g1a
from physgate.schema import Scene
from physgate.units import parse_span


def scene(knowns, q="Find x"):
    return Scene.model_validate({"family": "formula_only", "knowns": knowns, "unknowns": [],
                                 "target": {"symbol": "x", "question_span": q}, "laws": ["mech.newton2"]})


def k(sym, v, unit, span):
    return {"symbol": sym, "value_si": v, "unit": unit, "span": span}


def test_parse_units():
    assert parse_span("30°")[0].value == math.radians(30)
    assert parse_span("72 km/h")[0].value == 20
    assert parse_span("9.8 m/s²")[0].dim == "m/s^2"
    assert parse_span("10 kΩ")[0].value == 1e4
    assert parse_span("3.0 × 10^8 m/s")[0].value == 3e8
    assert parse_span("2 masses")[0].dim == "1"


def test_value_must_match_span():
    t = "A 2 kg box. Find x"
    g, _ = check_g1a(scene([k("m", 2.0, "kg", "2 kg")]), t)
    assert g.status == "pass"
    g, reps = check_g1a(scene([k("m", 2.1, "kg", "2 kg")]), t)
    assert g.status == "fail" and reps[0].status == "mismatch"


def test_words_are_not_numbers():
    t = "It starts at rest. Find x"
    g, reps = check_g1a(scene([k("u", 0.0, "m/s", "at rest")]), t)
    assert g.status == "fail" and reps[0].status == "no_number"


def test_span_must_be_quoted_exactly():
    g, reps = check_g1a(scene([k("m", 2.0, "kg", "2kg")]), "A 2 kg box. Find x")
    assert g.status == "fail" and reps[0].status == "span_missing"


def test_unit_mismatch_and_conversion():
    t = "It moves at 36 km/h. Find x"
    assert check_g1a(scene([k("v", 10.0, "m/s", "36 km/h")]), t)[0].status == "pass"
    assert check_g1a(scene([k("v", 36.0, "m/s", "36 km/h")]), t)[0].status == "fail"
    assert check_g1a(scene([k("v", 10.0, "m", "36 km/h")]), t)[0].status == "fail"


def test_constants_whitelist():
    t = "Find x"
    assert check_g1a(scene([k("g", 9.81, "m/s^2", "constant")]), t)[0].status == "pass"
    assert check_g1a(scene([k("g", 10.0, "m/s^2", "constant")]), t)[0].status == "fail"
    assert check_g1a(scene([k("mu", 0.3, "1", "constant")]), t)[0].status == "fail"


def test_sign_from_words_is_flagged_not_refused():
    t = "moving left at 3 m/s. Find x"
    g, reps = check_g1a(scene([k("u2", -3.0, "m/s", "3 m/s")]), t)
    assert g.status == "pass" and reps[0].sign_from_words
