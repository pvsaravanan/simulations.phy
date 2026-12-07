export type Family =
  | 'projectile'
  | 'incline'
  | 'atwood'
  | 'collision'
  | 'dc_circuit'
  | 'oscillator'
  | 'formula_only'

export type Label = 'cross_checked' | 'solved' | 'inconsistent' | 'abstained'

export interface Known {
  symbol: string
  value_si: number
  unit: string
  span: string
  entity?: string | null
}

export interface Scene {
  schema_version: string
  family: Family
  entities: { id: string; kind: string; label: string }[]
  facts: { key: string; value: string; entity?: string | null }[]
  knowns: Known[]
  unknowns: { symbol: string; unit: string; sign: 'positive' | 'negative' | 'any' }[]
  target: { symbol: string; question_span: string }
  laws: string[]
  assumptions: string[]
}

export interface Gate {
  gate: 'schema' | 'G1a' | 'G1b' | 'G2' | 'G3'
  status: 'pass' | 'fail' | 'skip'
  title: string
  reason: string
  fix: string | null
  spans: string[]
  detail: Record<string, unknown>
}

export interface KnownReport {
  symbol: string
  value_si: number
  unit: string
  span: string
  start: number | null
  end: number | null
  status: string
  parsed_value: number | null
  sign_from_words: boolean
  message: string
  entity: string | null
  used: boolean
  assumed: boolean
}

export interface Inspector {
  knowns: KnownReport[]
  unused_numbers: { start: number; end: number; text: string; reason: string }[]
  target: { symbol: string; question_span: string; start: number | null; end: number | null; sign: string } | null
  laws: { id: string; cited: string; name: string; equation: string; bound_equation: string; validity: string }[]
  entities: { id: string; kind: string; label: string }[]
  facts: { key: string; value: string }[]
  unknowns?: { symbol: string; unit: string; sign: string }[]
}

export interface Simulation {
  values: Record<string, number>
  trajectory: Record<string, number[]>
  series: { key: string; label: string; unit: string }[]
  events: { t: number; kind: string; value: number }[]
  meta: Record<string, any>
}

export interface Result {
  request_id?: number
  text: string
  scene: Scene | null
  original_scene: Scene | null
  parser: { source?: string; model?: string; prompt_version?: string; example_id?: string; parse_ms?: number; attempts?: number }
  law_library_version: string
  gates: Gate[]
  label: Label
  label_text: string
  badge_text: string
  answer: { symbol: string; value: number; display: string; unit: string; sim_value?: number | null; sim_display?: string | null } | null
  q_sym: number | null
  q_sim: number | null
  ledger: { text: string; source: string }[]
  inspector: Inspector
  simulation: Simulation | null
  edited: boolean
  edits: Record<string, number>
  latency_ms: number
  total_ms?: number
  parser_unavailable?: boolean
}

export interface ExampleCard {
  id: string
  title: string
  family: Family
  blurb: string
  text: string
  expect: Label
  target: string
}

export interface LawDoc {
  brief: string
  explanation: string[]
  symbols: Record<string, string>
  example: { problem: string; steps: string[]; answer: string }
  pitfalls: string[]
}

export interface LawEntry {
  id: string
  name: string
  equation: string
  lhs: string
  rhs: string
  doc: LawDoc | null
  examples: { id: string; title: string }[]
  symbols: Record<string, string>
  validity: string
  idealizations: string[]
  siblings: string[]
  family: string
}
