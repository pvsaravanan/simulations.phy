"""FastAPI service: one result object per request."""

from __future__ import annotations

import os
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from physgate import parser, store
from physgate.examples import BY_ID, EXAMPLES
from physgate.laws import LAW_LIBRARY_VERSION, library_json
from physgate.pipeline import run_gates
from physgate.schema import SCHEMA_VERSION, Scene


@asynccontextmanager
async def lifespan(_app: FastAPI):
    store.init()
    yield


app = FastAPI(title="PhysGate API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("PHYSGATE_CORS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


class SolveRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)


class RerunRequest(BaseModel):
    text: str = Field(min_length=1, max_length=2000)
    scene: Scene
    edits: dict[str, float] = Field(default_factory=dict)
    parser: dict = Field(default_factory=dict)
    preview: bool = False  # live updates while a slider is being dragged: not logged


def _example_card(e) -> dict:
    return {"id": e.id, "title": e.title, "family": e.family, "blurb": e.blurb, "text": e.text, "expect": e.expect,
            "target": e.scene["target"]["symbol"]}


@app.get("/api/health")
def health() -> dict:
    return {"ok": True, "parser_available": parser.available(), "parser_backend": parser.BACKEND, "model": parser.MODEL,
            "prompt_version": parser.PROMPT_VERSION, "schema_version": SCHEMA_VERSION,
            "law_library_version": LAW_LIBRARY_VERSION}


@app.get("/api/examples")
def examples() -> list[dict]:
    return [_example_card(e) for e in EXAMPLES]


@app.get("/api/examples/{example_id}")
def example(example_id: str) -> dict:
    e = BY_ID.get(example_id)
    if e is None:
        raise HTTPException(404, "no such example")
    return _example_card(e)


@app.get("/api/laws")
def laws() -> list[dict]:
    return library_json()


@app.post("/api/solve")
async def solve(req: SolveRequest) -> dict:
    t0 = time.perf_counter()
    text = req.text.strip()
    try:
        out, info = await run_in_threadpool(parser.parse, text)
    except parser.ParserUnavailable as e:
        info = {"source": "unavailable", "model": parser.MODEL, "prompt_version": parser.PROMPT_VERSION}
        result = run_gates(text, None, parser_info=info,
                           abstain_reason=f"{e} Free-text problems need the parser; the curated examples still work.")
        result["parser_unavailable"] = True
        result["request_id"] = store.log("solve", result, (time.perf_counter() - t0) * 1000)
        return result
    result = await run_in_threadpool(run_gates, text, out.scene, parser_info=info, abstain_reason=out.abstain_reason)
    total = (time.perf_counter() - t0) * 1000
    result["total_ms"] = round(total, 1)
    result["request_id"] = store.log("solve", result, total)
    return result


@app.post("/api/rerun")
async def rerun(req: RerunRequest) -> dict:
    """Slider changes: re-run only the deterministic part on the edited scene."""
    t0 = time.perf_counter()
    result = await run_in_threadpool(run_gates, req.text.strip(), req.scene, parser_info=req.parser, edits=req.edits)
    total = (time.perf_counter() - t0) * 1000
    result["total_ms"] = round(total, 1)
    if not req.preview:
        result["request_id"] = store.log("rerun", result, total)
    return result


@app.get("/api/logs")
def logs(limit: int = 50) -> dict:
    return {"stats": store.stats(), "requests": store.recent(min(max(limit, 1), 500))}
