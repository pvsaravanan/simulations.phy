import os

os.environ["PHYSGATE_DB"] = "/tmp/physgate-test.db" if os.name != "nt" else "physgate-test.db"

from fastapi.testclient import TestClient  # noqa: E402

from physgate.api import app  # noqa: E402
from physgate.examples import EXAMPLES  # noqa: E402


def test_examples_and_solve_gold():
    with TestClient(app) as c:
        ex = c.get("/api/examples").json()
        assert len(ex) == len(EXAMPLES)
        r = c.post("/api/solve", json={"text": EXAMPLES[0].text}).json()
        assert r["label"] == "cross_checked" and r["parser"]["source"] == "gold"
        assert r["simulation"]["trajectory"]["t"]
        r2 = c.post("/api/rerun", json={"text": r["text"], "scene": r["scene"], "edits": {"v0": 25}}).json()
        assert r2["edited"] and r2["label"] == "cross_checked"
        logs = c.get("/api/logs").json()
        assert logs["requests"][0]["kind"] == "rerun"


def test_input_limit():
    with TestClient(app) as c:
        assert c.post("/api/solve", json={"text": "x" * 2001}).status_code == 422
