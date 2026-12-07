import type { ExampleCard, LawEntry, Result, Scene } from './types'

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? ''

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`
    try {
      const body = await res.json()
      if (body?.detail) msg = typeof body.detail === 'string' ? body.detail : JSON.stringify(body.detail)
    } catch {
      /* not json */
    }
    throw new Error(msg)
  }
  return res.json() as Promise<T>
}

export const api = {
  health: () => req<{ ok: boolean; parser_available: boolean; model: string }>('/api/health'),
  examples: () => req<ExampleCard[]>('/api/examples'),
  example: (id: string) => req<ExampleCard>(`/api/examples/${encodeURIComponent(id)}`),
  laws: () => req<LawEntry[]>('/api/laws'),
  solve: (text: string, signal?: AbortSignal) =>
    req<Result>('/api/solve', { method: 'POST', body: JSON.stringify({ text }), signal }),
  rerun: (text: string, scene: Scene, edits: Record<string, number>, parser: Result['parser'], signal?: AbortSignal, preview = false) =>
    req<Result>('/api/rerun', { method: 'POST', body: JSON.stringify({ text, scene, edits, parser, preview }), signal }),
  logs: (limit = 50) => req<{ stats: any; requests: any[] }>(`/api/logs?limit=${limit}`),
}
