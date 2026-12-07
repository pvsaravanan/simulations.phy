"""Every curated example gets its expected label; every plug-in scene cross-checks."""
import pytest

from physgate.examples import EXAMPLES
from physgate.pipeline import run_gates


@pytest.mark.parametrize("ex", EXAMPLES, ids=lambda e: e.id)
def test_example_label(ex):
    r = run_gates(ex.text, ex.scene_model(), parser_info={"source": "gold"})
    assert r["label"] == ex.expect, r["gates"]


def test_plugin_examples_count():
    assert sum(e.expect == "cross_checked" for e in EXAMPLES) == 28
    assert len(EXAMPLES) >= 32


def test_abstention_names_gate_span_and_fix():
    ex = next(e for e in EXAMPLES if e.expect == "abstained")
    r = run_gates(ex.text, ex.scene_model(), parser_info={})
    failed = next(g for g in r["gates"] if g["status"] == "fail")
    assert failed["gate"] == "G1a" and failed["spans"] == ["at rest"] and failed["fix"]
    assert r["answer"] is None and r["simulation"] is None


def test_inconsistent_shows_both_numbers_and_no_animation():
    ex = next(e for e in EXAMPLES if e.expect == "inconsistent")
    r = run_gates(ex.text, ex.scene_model(), parser_info={})
    assert r["answer"]["sim_value"] is not None and r["simulation"] is None


def test_slider_edit_keeps_gates_and_marks_changes():
    ex = next(e for e in EXAMPLES if e.id == "projectile-range")
    r = run_gates(ex.text, ex.scene_model(), parser_info={}, edits={"v0": 30.0})
    assert r["edited"] and r["label"] == "cross_checked"
    k = next(k for k in r["inspector"]["knowns"] if k["symbol"] == "v0")
    assert k["status"] == "edited" and k["value_si"] == 30.0
    assert abs(r["q_sym"] - 30.0 ** 2 * 0.8660254037844386 / 9.81) < 1e-9
