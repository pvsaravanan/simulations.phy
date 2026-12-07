"""The Claude Code parser backend, with the CLI faked by a small script."""

import json
import os
import stat

import pytest

from physgate import parser
from physgate.examples import BY_ID


def _fake_cli(tmp_path, payload: dict, logged_in: bool = True):
    script = tmp_path / "claude"
    script.write_text(
        "#!/usr/bin/env python3\n"
        "import json, os, sys\n"
        "if sys.argv[1:3] == ['auth', 'status']:\n"
        f"    print(json.dumps({{'loggedIn': {logged_in!r}}})); sys.exit(0)\n"
        "assert 'ANTHROPIC_API_KEY' not in os.environ\n"
        "assert sys.argv[sys.argv.index('--tools') + 1] == ''\n"
        f"print({json.dumps(json.dumps(payload))})\n"
    )
    script.chmod(script.stat().st_mode | stat.S_IEXEC)
    return str(script)


@pytest.fixture
def cc(monkeypatch, tmp_path):
    monkeypatch.setattr(parser, "BACKEND", "claude_code")
    monkeypatch.setattr(parser, "_auth_checked", None)
    monkeypatch.setenv("ANTHROPIC_API_KEY", "should-be-stripped")
    monkeypatch.setenv("PHYSGATE_DB", str(tmp_path / "t.db"))

    def install(payload, logged_in=True):
        monkeypatch.setattr(parser, "CLAUDE_BIN", _fake_cli(tmp_path, payload, logged_in))
        monkeypatch.setattr(parser, "_auth_checked", None)
    return install


def test_structured_output_is_validated(cc):
    scene = BY_ID["projectile-range"].scene_model().model_dump()
    cc({"type": "result", "subtype": "success", "is_error": False,
        "structured_output": {"scene": scene, "abstain_reason": None}})
    out = parser._call_claude_code("whatever")
    assert out.scene is not None and out.scene.family == "projectile"


def test_not_logged_in_is_unavailable(cc):
    cc({}, logged_in=False)
    assert parser.available() is False
    assert "not logged in" in parser._unavailable_reason()


def test_error_result_maps_to_unavailable(cc):
    cc({"type": "result", "subtype": "success", "is_error": True, "result": "usage limit reached",
        "api_error_status": 429})
    with pytest.raises(parser.ParserUnavailable, match="usage limit"):
        parser._call_claude_code("whatever")
