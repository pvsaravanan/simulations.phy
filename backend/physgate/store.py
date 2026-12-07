"""SQLite store: every request with model, prompt version, scene and gate outcomes,
plus a parse cache keyed by problem-text hash."""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any

DB_PATH = Path(os.environ.get("PHYSGATE_DB", Path(__file__).resolve().parent.parent / "physgate.db"))
_lock = threading.Lock()


def _conn() -> sqlite3.Connection:
    c = sqlite3.connect(DB_PATH, check_same_thread=False)
    c.row_factory = sqlite3.Row
    return c


def init() -> None:
    with _lock, _conn() as c:
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ts REAL NOT NULL,
                kind TEXT NOT NULL,              -- solve | rerun
                text TEXT NOT NULL,
                text_hash TEXT NOT NULL,
                parser_source TEXT,
                model TEXT,
                prompt_version TEXT,
                schema_version TEXT,
                law_library_version TEXT,
                scene TEXT,
                gates TEXT,
                label TEXT,
                answer REAL,
                q_sim REAL,
                edits TEXT,
                latency_ms REAL
            );
            CREATE TABLE IF NOT EXISTS parse_cache (
                text_hash TEXT NOT NULL,
                model TEXT NOT NULL,
                prompt_version TEXT NOT NULL,
                output TEXT NOT NULL,
                ts REAL NOT NULL,
                PRIMARY KEY (text_hash, model, prompt_version)
            );
            """
        )


def text_hash(text: str) -> str:
    return hashlib.sha256(" ".join(text.split()).encode()).hexdigest()


def cache_get(text: str, model: str, prompt_version: str) -> dict | None:
    with _lock, _conn() as c:
        row = c.execute("SELECT output FROM parse_cache WHERE text_hash=? AND model=? AND prompt_version=?",
                        (text_hash(text), model, prompt_version)).fetchone()
    return json.loads(row["output"]) if row else None


def cache_put(text: str, model: str, prompt_version: str, output: dict) -> None:
    with _lock, _conn() as c:
        c.execute("INSERT OR REPLACE INTO parse_cache VALUES (?,?,?,?,?)",
                  (text_hash(text), model, prompt_version, json.dumps(output), time.time()))


def log(kind: str, result: dict[str, Any], total_ms: float) -> int:
    p = result.get("parser") or {}
    scene = result.get("scene")
    with _lock, _conn() as c:
        cur = c.execute(
            "INSERT INTO requests (ts, kind, text, text_hash, parser_source, model, prompt_version, schema_version,"
            " law_library_version, scene, gates, label, answer, q_sim, edits, latency_ms)"
            " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (time.time(), kind, result["text"], text_hash(result["text"]), p.get("source"), p.get("model"),
             p.get("prompt_version"), (scene or {}).get("schema_version"), result.get("law_library_version"),
             json.dumps(scene) if scene else None, json.dumps(result.get("gates")), result.get("label"),
             result.get("q_sym"), result.get("q_sim"), json.dumps(result.get("edits") or {}), total_ms),
        )
        return int(cur.lastrowid)


def recent(limit: int = 50) -> list[dict]:
    with _lock, _conn() as c:
        rows = c.execute("SELECT * FROM requests ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        for k in ("scene", "gates", "edits"):
            if d.get(k):
                d[k] = json.loads(d[k])
        out.append(d)
    return out


def stats() -> dict:
    with _lock, _conn() as c:
        rows = c.execute("SELECT label, COUNT(*) n FROM requests WHERE kind='solve' GROUP BY label").fetchall()
        gate_rows = c.execute("SELECT gates FROM requests WHERE kind='solve' AND label='abstained'").fetchall()
    by_gate: dict[str, int] = {}
    for r in gate_rows:
        gates = json.loads(r["gates"] or "[]")
        failed = next((g["gate"] for g in gates if g["status"] == "fail"), "unknown")
        by_gate[failed] = by_gate.get(failed, 0) + 1
    return {"labels": {r["label"]: r["n"] for r in rows}, "abstentions_by_gate": by_gate}
