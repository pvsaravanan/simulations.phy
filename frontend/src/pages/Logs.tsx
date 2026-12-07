import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { LabelBadge } from '../workbench/Panels'
import type { Label } from '../lib/types'

const LABEL_TEXT: Record<Label, string> = {
  cross_checked: 'Cross-checked',
  solved: 'Solved',
  inconsistent: 'Inconsistent',
  abstained: 'Abstained',
}

/** Researcher view of the parse and gate log (F13). */
export default function Logs() {
  const [data, setData] = useState<{ stats: any; requests: any[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    api.logs(100).then(setData, (e: Error) => setError(e.message))
  }, [])
  return (
    <div className="container mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4 text-black">Parse and Gate Log</h1>
        <p className="text-lg text-gray-800">
          Every request with its parser, prompt version, scene and gate outcomes, so the studies can be re-run on the
          live system.
        </p>
      </div>
      {error && <p className="text-gray-800">Can't reach the PhysGate API: {error}</p>}
      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            {(Object.keys(LABEL_TEXT) as Label[]).map((l) => (
              <div key={l} className="border-2 border-black p-4">
                <LabelBadge label={l} text={LABEL_TEXT[l]} />
                <p className="text-3xl font-bold mt-2">{data.stats.labels[l] ?? 0}</p>
              </div>
            ))}
          </div>
          <p className="mb-4 text-gray-800">
            Abstentions by gate:{' '}
            {Object.entries(data.stats.abstentions_by_gate).map(([g, n]) => `${g}: ${n}`).join(' · ') || 'none yet'}
          </p>
          <div className="border-2 border-black overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b-2 border-black bg-gray-50">
                  <th className="p-2">#</th>
                  <th className="p-2">When</th>
                  <th className="p-2">Kind</th>
                  <th className="p-2">Parser</th>
                  <th className="p-2">Problem</th>
                  <th className="p-2">Label</th>
                  <th className="p-2">ms</th>
                </tr>
              </thead>
              <tbody>
                {data.requests.map((r) => (
                  <tr key={r.id} className="border-b border-gray-200 align-top">
                    <td className="p-2 font-mono">{r.id}</td>
                    <td className="p-2 whitespace-nowrap">{new Date(r.ts * 1000).toLocaleString()}</td>
                    <td className="p-2">{r.kind}</td>
                    <td className="p-2">{r.parser_source} {r.prompt_version && <span className="text-gray-500">({r.prompt_version})</span>}</td>
                    <td className="p-2 max-w-md">
                      <Link className="underline" to={`/solve?q=${encodeURIComponent(r.text)}`}>{r.text}</Link>
                    </td>
                    <td className="p-2">{r.label && <LabelBadge label={r.label} text={LABEL_TEXT[r.label as Label]} />}</td>
                    <td className="p-2 font-mono">{Math.round(r.latency_ms)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
