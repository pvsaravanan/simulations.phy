import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import FamilyArt from '../components/FamilyArt'
import { BTN_BASE, BTN_OUTLINE, cx } from '../components/ui'
import { api } from '../lib/api'
import { FAMILY_LABEL } from '../lib/format'
import type { ExampleCard, Family } from '../lib/types'

const CATEGORIES: { key: Family | 'all'; label: string; hover: string }[] = [
  { key: 'all', label: 'All Categories', hover: 'hover-blue' },
  { key: 'projectile', label: 'Projectile', hover: 'hover-blue' },
  { key: 'incline', label: 'Incline', hover: 'hover-green' },
  { key: 'atwood', label: 'Atwood Machine', hover: 'hover-purple' },
  { key: 'collision', label: 'Collision', hover: 'hover-purple' },
  { key: 'dc_circuit', label: 'DC Circuit', hover: 'hover-green' },
  { key: 'oscillator', label: 'Oscillator', hover: 'hover-blue' },
  { key: 'formula_only', label: 'Formula Only', hover: 'hover-purple' },
]

const EXPECT_NOTE: Record<string, string> = {
  solved: 'Solved, not cross-checked',
  inconsistent: 'Shows an inconsistent result',
  abstained: 'Shows an abstention',
}

export default function Simulations() {
  const [examples, setExamples] = useState<ExampleCard[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [params, setParams] = useSearchParams()
  const active = (params.get('family') as Family | null) ?? 'all'

  useEffect(() => {
    api.examples().then(setExamples, (e: Error) => setError(e.message))
  }, [])

  const shown = useMemo(
    () => (examples ?? []).filter((e) => active === 'all' || e.family === active),
    [examples, active],
  )

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-12 text-center">
        <h1 className="text-4xl font-bold mb-4 text-black font-comic hover-text-purple">Interactive Simulations</h1>
        <p className="text-lg text-gray-800 max-w-3xl mx-auto font-comic">
          Curated physics problems across six simulator families. Open one to see how each number was read from the
          text, which checks it passed, and the live simulation you can play with.
        </p>
      </div>
      <div className="mb-12 flex flex-wrap justify-center gap-4" role="group" aria-label="Filter by category">
        {CATEGORIES.map((c) => {
          const on = c.key === active
          return (
            <button
              key={c.key}
              aria-pressed={on}
              onClick={() => setParams(c.key === 'all' ? {} : { family: c.key })}
              className={cx(
                BTN_BASE,
                on
                  ? 'hover:bg-primary/90 h-10 px-4 py-2 border-black bg-black text-white font-jetbrains hover-pop'
                  : cx(BTN_OUTLINE, 'h-10 px-4 py-2 border-black text-black hover:bg-gray-100 font-jetbrains hover-pop'),
                c.hover,
              )}
            >
              {c.label}
            </button>
          )
        })}
      </div>

      {error && (
        <div className="border-2 border-black p-6 bg-gray-50 text-center">
          <h2 className="text-2xl font-bold mb-2 text-black">Can't reach the PhysGate API</h2>
          <p className="text-gray-800">{error}. Start the backend with <code className="font-mono">uv run uvicorn physgate.api:app</code>.</p>
        </div>
      )}
      {!examples && !error && <p className="text-center text-gray-600">Loading simulations…</p>}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {shown.map((e) => (
          <Link key={e.id} to={`/simulations/${e.id}`}>
            <div className="border-2 border-black overflow-hidden hover-pop transition-all h-full flex flex-col">
              <div className="comic-panel">
                <FamilyArt family={e.family} title={e.title} className="w-full h-56 object-cover" />
                <div className="comic-text-box absolute top-4 right-4 text-black ">
                  <p className="m-0 font-comic">{FAMILY_LABEL[e.family]}</p>
                </div>
              </div>
              <div className="p-6 flex-1 flex flex-col">
                <h2 className="text-2xl font-bold mb-3 text-black font-comic hover-text-blue">{e.title}</h2>
                <p className="text-gray-800 mb-4 flex-1 font-comic">{e.blurb}</p>
                {EXPECT_NOTE[e.expect] && (
                  <p className="text-sm text-gray-600 mb-4 font-comic">Showcase: {EXPECT_NOTE[e.expect]}</p>
                )}
                <button className={cx(BTN_BASE, 'h-10 px-4 py-2 bg-black text-white hover:bg-gray-800 w-full font-jetbrains hover-pop')}>
                  Try Simulation
                </button>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
