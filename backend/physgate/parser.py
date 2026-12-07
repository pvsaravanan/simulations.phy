"""Parser adapter: problem text -> Physical Scene Spec via Claude.

Two backends (env PHYSGATE_PARSER_BACKEND):
- "claude_code" (default): runs the local Claude Code CLI headless (`claude -p
  --json-schema ...`), so it uses your Claude Code login. No API key needed.
- "api": calls the Claude API directly with the anthropic SDK (API key or
  `ant auth login`).

The model's only job is to write the scene. It never computes the answer.
Output is constrained to the ParserOutput JSON schema (structured outputs) and
validated with Pydantic; on a schema error we retry once, then abstain.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
import time
from typing import Any

import anthropic
from pydantic import ValidationError

from physgate import store
from physgate.examples import BY_TEXT
from physgate.laws import LAW_LIBRARY_VERSION, library_for_prompt
from physgate.schema import SCHEMA_VERSION, ParserOutput

PROMPT_VERSION = "p1.0"
MODEL = os.environ.get("PHYSGATE_MODEL", "claude-opus-5-5")
EFFORT = os.environ.get("PHYSGATE_EFFORT", "low")
BACKEND = os.environ.get("PHYSGATE_PARSER_BACKEND", "claude_code")
CLAUDE_BIN = os.environ.get("PHYSGATE_CLAUDE_BIN") or shutil.which("claude")
CLAUDE_TIMEOUT_S = float(os.environ.get("PHYSGATE_CLAUDE_TIMEOUT", "180"))

SYSTEM_PROMPT = f"""You convert a physics problem into a Physical Scene Spec (schema {SCHEMA_VERSION}). You never solve the problem and never compute the answer: deterministic code downstream solves, cross-checks with a simulator, and refuses anything that is not grounded in the text. Your scene is judged on how faithfully it records what the text says.

# Families and symbol conventions
Pick exactly one family. Use these symbol names so the simulator plug-ins can read the scene:
- projectile: v0 (launch speed), theta (launch angle above horizontal, rad), h (launch height above the ground, only if stated), g. Targets: R (range / horizontal distance), H (maximum height above the launch point), T (time of flight), v_f (speed on landing). For a horizontal launch add the fact {{"key":"launch","value":"horizontal"}} and do not invent theta.
- incline: theta (slope angle), mu_k (kinetic friction coefficient), mu_s (static), L (distance along the slope), u (initial speed), m, g. Targets: a, t (time to cover L), v (speed after L). Add fact surface=frictionless when the text says smooth/frictionless; fact initial_state=rest when it starts from rest.
- atwood: m1 (the HEAVIER mass), m2 (the lighter), g. Targets: a (acceleration, positive), T (string tension).
- collision (1-D): m1, u1, m2, u2 (signed initial velocities; body 1 moves in the + direction), v1, v2 (final velocities), v (common final velocity). Add fact collision=elastic or collision=perfectly inelastic.
- dc_circuit: one source named V or E, resistors named R1, R2, R3 (or R and r for a lamp plus internal resistance). Describe the wiring with one fact per component: {{"key":"edge","value":"<component> <node+> <node->"}}, node names are short labels such as 1, 2, 0. Targets: I (source current), R_eq, P (total power), V_R1 / I_R1 / P_R1 for one component.
- oscillator: spring: m, k, A (amplitude), targets T, v_max; pendulum: L, theta0 (release angle, only if stated), g, target T. Add fact system=spring or system=pendulum, and amplitude=small when the text says small oscillations.
- formula_only: any single-formula problem that fits the laws below but none of the families above.
If the problem is outside all of these (rotation, fluids, thermodynamics, optics, relativity, quantum, several questions at once ...), set scene to null and explain in abstain_reason.

# Knowns: the grounding rule
- Every known must quote a span: the shortest EXACT substring of the problem text that contains that one number and its unit (e.g. "20 m/s", "30°", "0.25"). Copy characters exactly, including symbols such as ° and Ω.
- value_si is that number converted to SI, written with at least 9 significant figures (angles in radians: 30° -> 0.523598776).
- unit is the SI unit of value_si: m, s, kg, m/s, m/s^2, N, J, W, V, A, ohm, rad, N/m, Hz, or 1 for dimensionless.
- A direction word may set the sign (u2 = -3 for "3 m/s to the left"), but the number itself must be in the span.
- Do NOT turn words into numbers. "At rest", "from rest", "drops", "stops" are not numbers: never write a known with value 0 for them. Use a fact (initial_state=rest) and pick laws whose validity already includes the condition (kin.s_rest, kin.v_rest).
- Gravity g = 9.81 may be added with span "constant" when the text does not state it. If the text states g, quote it instead.

# Laws
Cite only IDs from law library v{LAW_LIBRARY_VERSION}. To reuse a law with your own symbol names, cite it with bindings, e.g. "kin.s_rest[s=L]" or "dc.ohm[V=V_R2,R=R2]". Cite every law needed to reach the target from the knowns, and no others.
{library_for_prompt()}

# Unknowns, target, assumptions
- unknowns: every symbol the laws need that is not a known, with sign positive for magnitudes such as times, lengths, speeds and tensions, and any for signed velocities.
- target.symbol is the one quantity asked for; target.question_span is the exact question sentence (without the final punctuation).
- assumptions: idealizations you relied on (point mass, frictionless, massless rope ...).
- entities: the objects in the problem (block, ball, cart, pulley, spring, resistor, battery, bob).
"""


class ParserUnavailable(RuntimeError):
    pass


_client: anthropic.Anthropic | None = None


def _get_client() -> anthropic.Anthropic:
    global _client
    if _client is None:
        _client = anthropic.Anthropic()
    return _client


def _api_available() -> bool:
    """Best-effort check that the SDK can find credentials (API key, auth token,
    a stored `ant auth login` profile, or workload identity federation)."""
    env = os.environ
    if env.get("ANTHROPIC_API_KEY") or env.get("ANTHROPIC_AUTH_TOKEN") or env.get("ANTHROPIC_PROFILE"):
        return True
    if env.get("ANTHROPIC_FEDERATION_RULE_ID") and (env.get("ANTHROPIC_IDENTITY_TOKEN_FILE") or env.get("ANTHROPIC_IDENTITY_TOKEN")):
        return True
    config_dir = os.path.join(env.get("XDG_CONFIG_HOME", os.path.expanduser("~/.config")), "anthropic")
    if os.path.isdir(config_dir) and any(os.scandir(config_dir)):
        return True
    try:
        c = _get_client()
    except Exception:
        return False
    return bool(c.api_key or getattr(c, "auth_token", None))


# ---------------------------------------------------------------- Claude Code backend

_auth_checked: tuple[float, bool, str] | None = None  # (time, ok, reason)


def _claude_code_status() -> tuple[bool, str]:
    """Is the CLI installed and logged in? Cached for 60 s (`claude auth status` takes ~1 s)."""
    global _auth_checked
    if CLAUDE_BIN is None:
        return False, "The Claude Code CLI (`claude`) is not installed on the server."
    now = time.time()
    if _auth_checked and now - _auth_checked[0] < 60:
        return _auth_checked[1], _auth_checked[2]
    try:
        r = subprocess.run([CLAUDE_BIN, "auth", "status"], capture_output=True, text=True, timeout=30,
                           env=_claude_env())
        ok = bool(json.loads(r.stdout).get("loggedIn"))
    except Exception:
        ok = False
    reason = "" if ok else "Claude Code is not logged in on the server. Run `claude` and sign in, then retry."
    _auth_checked = (now, ok, reason)
    return ok, reason


def _claude_env() -> dict[str, str]:
    env = dict(os.environ)
    # Use the Claude Code login, never an API key that happens to be in the environment.
    for k in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"):
        env.pop(k, None)
    return env


_SCHEMA_JSON = json.dumps(ParserOutput.model_json_schema())


def _call_claude_code(text: str) -> ParserOutput:
    assert CLAUDE_BIN is not None
    cmd = [
        CLAUDE_BIN, "-p", f"Problem text:\n<problem>\n{text}\n</problem>",
        "--output-format", "json",
        "--json-schema", _SCHEMA_JSON,
        "--system-prompt", SYSTEM_PROMPT,
        "--model", MODEL,
        "--effort", EFFORT,
        "--tools", "",              # pure text-to-JSON: no file, shell or web tools
        "--strict-mcp-config",      # no MCP servers
        "--setting-sources", "",    # ignore user/project settings and CLAUDE.md
        "--no-session-persistence",
    ]
    with tempfile.TemporaryDirectory(prefix="physgate-") as cwd:  # empty dir: nothing to pick up
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=CLAUDE_TIMEOUT_S,
                               cwd=cwd, env=_claude_env(), stdin=subprocess.DEVNULL)
        except subprocess.TimeoutExpired as e:
            raise ParserUnavailable(f"Claude Code did not answer within {CLAUDE_TIMEOUT_S:.0f} s.") from e
    try:
        data = json.loads(r.stdout)
    except json.JSONDecodeError as e:
        msg = (r.stderr or r.stdout).strip().splitlines()[-1:] or ["no output"]
        raise ParserUnavailable(f"Claude Code failed: {msg[0][:200]}") from e
    if data.get("is_error") or data.get("subtype") != "success":
        detail = str(data.get("result") or data.get("subtype") or "unknown error")
        low = detail.lower()
        if "login" in low or "auth" in low or data.get("api_error_status") == 401:
            raise ParserUnavailable("Claude Code is not logged in on the server. Run `claude` and sign in.")
        if "rate" in low or "limit" in low or data.get("api_error_status") == 429:
            raise ParserUnavailable("Claude Code usage limit reached; try an example problem or retry later.")
        raise ParserUnavailable(f"Claude Code returned an error: {detail[:200]}")
    out = data.get("structured_output")
    if out is None:
        raise ValueError("Claude Code returned no structured output")
    return ParserOutput.model_validate(out)


# ---------------------------------------------------------------- shared


def available() -> bool:
    if BACKEND == "claude_code":
        return _claude_code_status()[0]
    return _api_available()


def _unavailable_reason() -> str:
    if BACKEND == "claude_code":
        return _claude_code_status()[1] or "Claude Code is unavailable."
    return "No Anthropic credentials are configured on the server."


def _call_model(text: str) -> ParserOutput:
    if BACKEND == "claude_code":
        return _call_claude_code(text)
    client = _get_client()
    response = client.beta.messages.parse(
        model=MODEL,
        max_tokens=16000,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": f"Problem text:\n<problem>\n{text}\n</problem>"}],
        output_format=ParserOutput,
        output_config={"effort": EFFORT},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
    )
    if response.stop_reason == "refusal":
        return ParserOutput(scene=None, abstain_reason="The parser model declined this request.")
    if response.stop_reason == "max_tokens":
        raise ValueError("parser output was cut off")
    out = response.parsed_output
    if out is None:
        raise ValueError("parser returned no structured output")
    return out


def parse(text: str) -> tuple[ParserOutput, dict[str, Any]]:
    """Return the parser output plus provenance (source, model, prompt version)."""
    gold = BY_TEXT.get(text.strip())
    if gold is not None:
        return ParserOutput(scene=gold.scene_model()), {
            "source": "gold", "model": "curated example", "prompt_version": PROMPT_VERSION, "example_id": gold.id,
            "parse_ms": 0.0}

    cached = store.cache_get(text, MODEL, PROMPT_VERSION)
    if cached is not None:
        return ParserOutput.model_validate(cached), {
            "source": "cache", "model": MODEL, "prompt_version": PROMPT_VERSION, "parse_ms": 0.0}

    if not available():
        raise ParserUnavailable(_unavailable_reason())

    t0 = time.perf_counter()
    last_err: Exception | None = None
    for attempt in range(2):  # one retry on schema error
        try:
            out = _call_model(text)
            store.cache_put(text, MODEL, PROMPT_VERSION, out.model_dump())
            return out, {"source": "llm", "backend": BACKEND, "model": MODEL, "prompt_version": PROMPT_VERSION,
                         "attempts": attempt + 1, "parse_ms": round((time.perf_counter() - t0) * 1000, 1)}
        except (ValidationError, ValueError) as e:
            last_err = e
        except anthropic.AuthenticationError as e:
            raise ParserUnavailable("The server's Anthropic credentials were rejected.") from e
        except anthropic.RateLimitError as e:
            raise ParserUnavailable("The parser is rate-limited right now; try an example problem.") from e
        except anthropic.APIStatusError as e:
            raise ParserUnavailable(f"The parser API returned an error ({e.status_code}).") from e
        except anthropic.APIConnectionError as e:
            raise ParserUnavailable("Could not reach the parser API.") from e
    return ParserOutput(scene=None, abstain_reason=f"The parser's output did not validate against the schema ({last_err}).") , {
        "source": "llm", "model": MODEL, "prompt_version": PROMPT_VERSION, "attempts": 2,
        "parse_ms": round((time.perf_counter() - t0) * 1000, 1)}
