import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Ban, FileJson, Split, TriangleAlert } from 'lucide-react'
import FamilyArt from '../components/FamilyArt'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { api } from '../lib/api'
import { FAMILY_LABEL, fmt } from '../lib/format'
import type { ExampleCard, Result } from '../lib/types'
import { Clock } from '../workbench/clock'
import LivePlot from '../workbench/LivePlot'
import { GateList, LabelBadge, Ledger, ResultCard, SceneInspector, Sliders } from '../workbench/Panels'
import ProblemPanel from '../workbench/ProblemPanel'
import SimStage from '../workbench/SimStage'

const PLACEHOLDER =
  'e.g. A 2 kg block slides down a frictionless 30° incline. Find its acceleration.'

const BLIND_SPOTS = [
  'Cross-checked means two computations from one reading agree, not that the physics is verified.',
  'A swapped value, a wrong target or a lost sign can pass every gate: read the highlighted text.',
  'The simulator shares its idealizations with the solver; see the ledger above.',
  'Words such as “at rest” are refused on purpose, so some correct readings abstain.',
]

function ReadingState() {
  return (
    <div className="border-2 border-black bg-white p-10 text-center comic-panel" role="status">
      <div className="action-lines" />
      <div className="relative z-10">
        <div className="speech-bubble mx-auto inline-block">
          <p className="text-2xl font-bold text-black">
            Reading the problem
            <span className="animate-reading-dot">.</span>
            <span className="animate-reading-dot [animation-delay:0.2s]">.</span>
            <span className="animate-reading-dot [animation-delay:0.4s]">.</span>
          </p>
        </div>
        <p className="mt-10 text-gray-800">Parse → G1a grounding → G1b determinability → solve → G2 cross-check</p>
      </div>
    </div>
  )
}

function NoAnimationPanel({ result, example }: { result: Result; example: ExampleCard | null }) {
  const failed = result.gates.find((g) => g.status === 'fail')
  if (result.label === 'abstained') {
    return (
      <div className="border-2 border-black bg-gray-100 p-8 comic-panel">
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-4">
            <Ban className="h-8 w-8" aria-hidden />
            <h3 className="text-2xl font-bold text-black">No answer, and no simulation</h3>
          </div>
          {failed && (
            <>
              <p className="text-lg text-gray-800 mb-2">
                <span className="font-bold">{failed.title}</span> refused: {failed.reason}
              </p>
              {failed.spans.length > 0 && (
                <p className="text-gray-800 mb-2">
                  Words involved:{' '}
                  {failed.spans.map((s) => (
                    <span key={s} className="bg-red-200 border-2 border-red-600 px-1 mr-1">
                      {s}
                    </span>
                  ))}
                </p>
              )}
              {failed.fix && <p className="text-black font-bold">Suggested fix: {failed.fix}</p>}
            </>
          )}
          <p className="text-gray-800 mt-4">
            PhysGate shows nothing it could not check. Edit the problem and check it again, or open a matching example.
          </p>
          <div className="flex flex-wrap gap-3 mt-4">
            <Link to={result.scene ? `/simulations?family=${result.scene.family}` : '/simulations'} tabIndex={-1}>
              <button className={cx(BTN_BASE, BTN_OUTLINE, 'h-10 px-4 py-2 border-black text-black hover:bg-gray-100 hover-pop')}>
                Browse matching examples
              </button>
            </Link>
          </div>
          {example?.expect === 'abstained' && (
            <p className="text-sm text-gray-600 mt-4">This example is here on purpose: it shows how a refusal looks.</p>
          )}
        </div>
      </div>
    )
  }
  if (result.label === 'inconsistent') {
    return (
      <div className="border-2 border-black bg-red-50 p-8">
        <div className="flex items-center gap-3 mb-4">
          <Split className="h-8 w-8" aria-hidden />
          <h3 className="text-2xl font-bold text-black">The two computations disagree</h3>
        </div>
        <p className="text-lg text-gray-800 mb-3">{failed?.reason}</p>
        <p className="text-gray-800">
          Neither number is animated as “the” answer. Usually a law the model chose does not fit the situation. Check the
          ledger for an idealization (for example, the small-angle approximation) that the text does not support.
          Try the sliders: change a value and see whether the two agree again.
        </p>
      </div>
    )
  }
  return (
    <div className="border-2 border-black bg-amber-50 p-8">
      <div className="flex items-center gap-3 mb-4">
        <TriangleAlert className="h-8 w-8" aria-hidden />
        <h3 className="text-2xl font-bold text-black">Solved, but nothing checked it</h3>
      </div>
      <p className="text-lg text-gray-800 mb-2">{result.gates.find((g) => g.gate === 'G2')?.reason}</p>
      <p className="text-gray-800">
        The answer comes only from the laws the model chose. Read the text-linked scene on the left carefully: in our
        studies, every wrong answer that reached students carried this label.
      </p>
    </div>
  )
}

export default function Workbench() {
  const { id } = useParams()
  const [search] = useSearchParams()
  const nav = useNavigate()
  const location = useLocation()
  const isFree = !id

  const [example, setExample] = useState<ExampleCard | null>(null)
  const [allExamples, setAllExamples] = useState<ExampleCard[]>([])
  const [text, setText] = useState('')
  const [draft, setDraft] = useState(search.get('q') ?? '')
  const [editing, setEditing] = useState(isFree)
  const [base, setBase] = useState<Result | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [edits, setEdits] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)
  const [rerunning, setRerunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [tab, setTab] = useState<'simulation' | 'json'>('simulation')
  const [parserOk, setParserOk] = useState<boolean | null>(null)
  const clock = useMemo(() => new Clock(), [])
  const solveAbort = useRef<AbortController | null>(null)
  const rerunAbort = useRef<AbortController | null>(null)
  const editsRef = useRef(edits)
  editsRef.current = edits

  const solve = useCallback(
    async (t: string) => {
      solveAbort.current?.abort()
      const ac = new AbortController()
      solveAbort.current = ac
      setLoading(true)
      setError(null)
      setText(t)
      setEdits({})
      setSelected(null)
      setResult(null)
      setBase(null)
      try {
        const r = await api.solve(t, ac.signal)
        setBase(r)
        setResult(r)
        setEditing(false)
        clock.reset()
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message)
      } finally {
        if (solveAbort.current === ac) setLoading(false)
      }
    },
    [clock],
  )

  // load example or reset for free mode
  useEffect(() => {
    setTab('simulation')
    api.examples().then(setAllExamples, () => {})
    api.health().then((h) => setParserOk(h.parser_available), () => setParserOk(null))
    if (!id) {
      setExample(null)
      setResult(null)
      setBase(null)
      setEditing(true)
      const q = search.get('q')
      if (q) {
        setDraft(q)
        solve(q)
      }
      return
    }
    setEditing(false)
    api.example(id).then(
      (ex) => {
        setExample(ex)
        setDraft(ex.text)
        solve(ex.text)
      },
      (e: Error) => setError(e.message),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, location.key])

  /** Re-run the gates on the edited scene. `preview` = live update while dragging (throttled, not logged). */
  const rerun = useCallback(
    async (preview = false) => {
      if (!base?.scene) return
      const current = editsRef.current
      if (!Object.keys(current).length) {
        rerunAbort.current?.abort()
        setResult(base)
        return
      }
      rerunAbort.current?.abort()
      const ac = new AbortController()
      rerunAbort.current = ac
      if (!preview) setRerunning(true)
      try {
        const r = await api.rerun(base.text, base.scene, current, base.parser, ac.signal, preview)
        setResult(r)
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setError((e as Error).message)
      } finally {
        if (rerunAbort.current === ac) setRerunning(false)
      }
    },
    [base],
  )
  const previewTimer = useRef<number | null>(null)
  const schedulePreview = useCallback(() => {
    if (previewTimer.current !== null) return
    previewTimer.current = window.setTimeout(() => {
      previewTimer.current = null
      void rerun(true)
    }, 90)
  }, [rerun])
  const commit = useCallback(() => {
    if (previewTimer.current !== null) {
      window.clearTimeout(previewTimer.current)
      previewTimer.current = null
    }
    void rerun(false)
  }, [rerun])

  const submit = () => {
    const t = draft.trim()
    if (!t) return
    if (isFree) {
      nav(`/solve?q=${encodeURIComponent(t)}`) // the route effect runs solve()
      return
    }
    solve(t)
  }

  const title = example?.title ?? 'Solve a Problem'
  const family = result?.scene?.family ?? example?.family
  const failedSpans = useMemo(
    () => (result?.gates ?? []).filter((g) => g.status === 'fail').flatMap((g) => g.spans),
    [result],
  )
  const related = allExamples.filter((e) => e.family === family && e.id !== example?.id).slice(0, 3)
  const showSliders = !!base?.scene && base.label !== 'abstained'
  const p = result?.parser

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-6">
        <Link to="/simulations" tabIndex={-1}>
          <button className={cx(BTN_BASE, 'hover:text-accent-foreground h-10 px-4 py-2 text-black hover:bg-gray-100 pl-0')}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Simulations
          </button>
        </Link>
      </div>
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4 text-black">{title}</h1>
        <div className="flex flex-wrap gap-4 items-center mb-6">
          <span className="bg-black text-white px-3 py-1 rounded-md text-sm">{family ? FAMILY_LABEL[family] : 'Any family'}</span>
          {result && <LabelBadge label={result.label} text={result.label_text} />}
          <span className="text-gray-600">
            {p?.source === 'gold'
              ? 'Hand-checked scene'
              : p?.source === 'llm' || p?.source === 'cache'
                ? `Parsed by ${p.model}`
                : 'Type a problem to begin'}
            {result && ` · schema ${result.scene?.schema_version ?? '1.0'} · law library v${result.law_library_version}`}
          </span>
        </div>
        <p className="text-lg text-gray-800 mb-8">
          {example?.blurb ??
            'Paste a projectile, incline, Atwood, collision, DC circuit or oscillator problem, or a single-formula question. PhysGate reads it, checks the reading, and only then shows an answer.'}
        </p>
      </div>

      {isFree && parserOk === false && (
        <div className="mb-6 border-2 border-black bg-amber-50 p-4">
          <p className="text-gray-800">
            <span className="font-bold">Free-text parsing is offline</span>: Claude Code is not installed or not logged in on the server (run <code className="font-mono">claude</code> and sign in).
            The curated examples still work; paste one of their texts exactly, or open one from{' '}
            <Link className="underline text-black" to="/simulations">Simulations</Link>.
          </p>
        </div>
      )}

      <div className="mb-12">
        <div className="border-2 border-black p-6 bg-white">
          <div role="tablist" className="h-10 items-center justify-center rounded-md bg-muted p-1 text-muted-foreground grid w-full grid-cols-2 mb-4">
            {(['simulation', 'json'] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cx(
                  'inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium ring-offset-background transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                  tab === t && 'bg-background text-foreground shadow-sm',
                )}
              >
                {t === 'simulation' ? 'Simulation' : 'Scene JSON'}
              </button>
            ))}
          </div>

          {tab === 'json' ? (
            <div className="mt-2 space-y-4">
              <p className="text-sm text-gray-600">
                The Physical Scene Spec every later step reads. Nothing outside it reaches the solver, the simulator or this screen.
              </p>
              <pre className="font-mono text-xs bg-gray-50 border-2 border-black p-4 overflow-auto max-h-[600px]">
                {result?.scene ? JSON.stringify(result.scene, null, 2) : '// no scene yet'}
              </pre>
            </div>
          ) : (
            <div className="mt-2 grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Problem panel: 40% */}
              <div className="lg:col-span-2 space-y-4">
                <ProblemPanel
                  text={text}
                  editing={editing}
                  draft={draft}
                  onDraft={setDraft}
                  onSubmit={submit}
                  onEdit={() => {
                    setDraft(text)
                    setEditing(true)
                  }}
                  busy={loading}
                  inspector={result?.inspector ?? null}
                  failedSpans={failedSpans}
                  selected={selected}
                  onSelect={setSelected}
                  placeholder={PLACEHOLDER}
                />
                {isFree && editing && allExamples.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">Or start from an example:</p>
                    <div className="flex flex-wrap gap-2">
                      {allExamples.filter((_, i) => i % 6 === 0).map((e) => (
                        <button
                          key={e.id}
                          className={cx(BTN_BASE, BTN_OUTLINE, 'h-8 px-3 border-black text-black hover:bg-gray-100 text-xs')}
                          onClick={() => setDraft(e.text)}
                        >
                          {e.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {result && (
                  <SceneInspector
                    ins={result.inspector}
                    selected={selected}
                    onSelect={setSelected}
                    defaultOpen
                  />
                )}
              </div>

              {/* Result, canvas, controls, plot: 60% */}
              <div className="lg:col-span-3 space-y-4">
                {error && (
                  <div className="border-2 border-black bg-red-50 p-4">
                    <p className="font-bold text-black">Something went wrong talking to the PhysGate API.</p>
                    <p className="text-gray-800 text-sm">{error}</p>
                  </div>
                )}
                {loading && <ReadingState />}
                {!loading && !result && !error && (
                  <div className="border-2 border-black bg-gray-50 p-10 text-center comic-panel">
                    <div className="action-lines" />
                    <p className="relative z-10 text-xl text-gray-800">
                      Your simulation appears here once the problem passes the checks.
                    </p>
                  </div>
                )}
                {result && !loading && (
                  <>
                    <ResultCard result={result} rerunning={rerunning} />
                    {result.simulation && result.scene ? (
                      <>
                        <SimStage sim={result.simulation} scene={result.scene} clock={clock} selected={selected} onSelect={setSelected} />
                      </>
                    ) : (
                      <NoAnimationPanel result={result} example={example} />
                    )}
                    {showSliders && base?.scene && (
                      <Sliders
                        knowns={base.scene.knowns}
                        family={base.scene.family}
                        edits={edits}
                        disabled={false}
                        onChange={(s, v) => {
                          setEdits((e) => ({ ...e, [s]: v }))
                          schedulePreview()
                        }}
                        onCommit={commit}
                        onReset={() => {
                          rerunAbort.current?.abort()
                          setEdits({})
                          setResult(base)
                        }}
                      />
                    )}
                    {result.simulation && <LivePlot sim={result.simulation} clock={clock} family={result.scene!.family} />}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-12">
        <div className="lg:col-span-2">
          <div className="border-2 border-black rounded-lg p-6">
            <h2 className="text-2xl font-bold mb-4 text-black">About This Result</h2>
            {result ? (
              <>
                <p className="text-gray-800 mb-6">
                  {result.label === 'cross_checked' &&
                    `The cited laws pin ${result.answer?.symbol} to one value, and an independent ${family?.replace('_', ' ')} simulator that never saw those laws reproduces it within 0.1%.`}
                  {result.label === 'solved' && 'The laws pin down one answer, but no simulator could check it independently.'}
                  {result.label === 'inconsistent' && 'The laws give one number; the simulator, reading the same scene, gives another.'}
                  {result.label === 'abstained' && 'A check refused the reading, so PhysGate shows no number.'}
                  {result.q_sim !== null && result.q_sym !== null && ` Solver ${fmt(result.q_sym, 7)}, simulator ${fmt(result.q_sim, 7)}.`}
                </p>
                <h3 className="text-xl font-bold mb-3 text-black">Gate Results</h3>
                <div className="mb-6">
                  <GateList gates={result.gates} />
                </div>
                <h3 className="text-xl font-bold mb-3 text-black">Assumption Ledger (G3)</h3>
                <div className="mb-6">
                  <Ledger ledger={result.ledger} />
                </div>
                <h3 className="text-xl font-bold mb-3 text-black">What a Pass Does Not Prove</h3>
                <ul className="list-disc pl-5 text-gray-800 space-y-2">
                  {BLIND_SPOTS.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              </>
            ) : (
              <ul className="list-disc pl-5 text-gray-800 space-y-2">
                <li>Each number must be re-read from its own words (G1a).</li>
                <li>The laws must pin the question to exactly one value (G1b).</li>
                <li>An independent simulator must agree within 0.1% (G2).</li>
                <li>Every idealization is listed beside the answer (G3).</li>
              </ul>
            )}
          </div>
        </div>
        <div>
          <div className="border-2 border-black rounded-lg p-6 mb-6">
            <h2 className="text-xl font-bold mb-4 text-black">Reading</h2>
            <div className="flex items-center mb-4">
              <div className="w-12 h-12 bg-gray-200 mr-4 overflow-hidden flex items-center justify-center border-2 border-black">
                <FileJson className="h-6 w-6" aria-hidden />
              </div>
              <div>
                <h3 className="font-bold text-black">
                  {p?.source === 'gold' ? 'Curated example' : p?.model ?? 'No reading yet'}
                </h3>
                <p className="text-gray-600 text-sm">
                  {p?.source === 'gold'
                    ? 'Hand-written gold scene'
                    : p?.source === 'cache'
                      ? 'Cached parse'
                      : p?.source === 'llm'
                        ? `Language-model parse · prompt ${p.prompt_version}`
                        : 'Parser'}
                </p>
              </div>
            </div>
            <p className="text-gray-800 text-sm mb-4">
              The model's only job is writing the scene. Every number you see is computed by deterministic code.
              {result?.total_ms !== undefined && ` This request took ${Math.round(result.total_ms)} ms.`}
            </p>
            <button
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border bg-background hover:text-accent-foreground h-10 px-4 py-2 w-full border-black text-black hover:bg-gray-100 rounded-md"
              onClick={() => setTab('json')}
              disabled={!result?.scene}
            >
              View Scene JSON
            </button>
          </div>
          <div className="border-2 border-black rounded-lg p-6">
            <h2 className="text-xl font-bold mb-4 text-black">Related Simulations</h2>
            <div className="space-y-4">
              {(related.length ? related : allExamples.slice(0, 3)).map((r) => (
                <Link key={r.id} to={`/simulations/${r.id}`}>
                  <div className="flex items-center hover:bg-gray-50 p-2 rounded-md transition-colors">
                    <div className="w-16 h-16 rounded-md overflow-hidden mr-4 shrink-0">
                      <FamilyArt family={r.family} className="object-cover w-full h-full" title={r.title} />
                    </div>
                    <div>
                      <h3 className="font-bold text-black">{r.title}</h3>
                      <p className="text-gray-600 text-sm">{FAMILY_LABEL[r.family]}</p>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
