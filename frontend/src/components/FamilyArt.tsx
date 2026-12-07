import type { Family } from '../lib/types'

/**
 * Comic-panel illustrations for each simulator family: flat colour, speed-line
 * sunburst, halftone dots and thick black ink. Pure SVG so they scale to any
 * card size (object-cover via preserveAspectRatio="slice").
 */

const INK = '#0a0a0a'

const PALETTE: Record<Family, { bg: string; ray: string; accent: string; accent2: string }> = {
  projectile: { bg: '#1e3a8a', ray: '#f97316', accent: '#fbbf24', accent2: '#60a5fa' },
  incline: { bg: '#fde68a', ray: '#f59e0b', accent: '#10b981', accent2: '#fb7185' },
  atwood: { bg: '#4c1d95', ray: '#a78bfa', accent: '#fbbf24', accent2: '#2dd4bf' },
  collision: { bg: '#be123c', ray: '#fda4af', accent: '#38bdf8', accent2: '#fde047' },
  dc_circuit: { bg: '#064e3b', ray: '#34d399', accent: '#fde047', accent2: '#f472b6' },
  oscillator: { bg: '#0e7490', ray: '#67e8f9', accent: '#fb923c', accent2: '#c4b5fd' },
  formula_only: { bg: '#f5f5f4', ray: '#d6d3d1', accent: '#8b5cf6', accent2: '#3b82f6' },
}

function Rays({ cx, cy, color, n = 28 }: { cx: number; cy: number; color: string; n?: number }) {
  const out = []
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2
    const a1 = a0 + (Math.PI * 2) / n / 2.2
    const R = 600
    out.push(
      <polygon
        key={i}
        points={`${cx},${cy} ${cx + R * Math.cos(a0)},${cy + R * Math.sin(a0)} ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)}`}
        fill={color}
        opacity={0.55}
      />,
    )
  }
  return <g>{out}</g>
}

function Halftone({ id }: { id: string }) {
  return (
    <>
      <defs>
        <pattern id={id} width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.6" fill={INK} opacity="0.22" />
        </pattern>
      </defs>
      <rect width="400" height="220" fill={`url(#${id})`} />
    </>
  )
}

function Scene({ family, p }: { family: Family; p: (typeof PALETTE)[Family] }) {
  switch (family) {
    case 'projectile':
      return (
        <g strokeLinecap="round" strokeLinejoin="round">
          <rect x="-10" y="178" width="420" height="60" fill="#166534" stroke={INK} strokeWidth="4" />
          <path d="M40 178 Q 200 -40 360 178" fill="none" stroke="#fff" strokeWidth="5" strokeDasharray="4 12" />
          <path d="M40 178 l 44 -58" stroke={INK} strokeWidth="9" />
          <path d="M40 178 l 44 -58" stroke={p.accent} strokeWidth="5" />
          <polygon points="84,120 70,124 82,134" fill={p.accent} stroke={INK} strokeWidth="3" />
          <circle cx="232" cy="72" r="20" fill={p.accent} stroke={INK} strokeWidth="5" />
          <path d="M218 64 q 10 -10 26 -2" stroke="#fff" strokeWidth="4" fill="none" />
          <path d="M150 70 h 50 M160 84 h 40 M150 98 h 46" stroke="#fff" strokeWidth="4" opacity="0.8" />
          <path d="M60 178 A 30 30 0 0 0 58 158" fill="none" stroke="#fff" strokeWidth="3" />
          <circle cx="360" cy="178" r="7" fill="#fff" stroke={INK} strokeWidth="3" />
        </g>
      )
    case 'incline':
      return (
        <g strokeLinejoin="round">
          <polygon points="20,200 380,200 380,50" fill={p.accent} stroke={INK} strokeWidth="5" />
          <polygon points="20,200 380,200 380,50" fill="url(#hatch-incline)" />
          <g transform="rotate(-22.6 230 120)">
            <rect x="190" y="72" width="78" height="52" fill={p.accent2} stroke={INK} strokeWidth="5" />
            <path d="M200 84 h 40" stroke="#fff" strokeWidth="4" />
          </g>
          <path d="M150 96 l -48 20 M160 118 l -56 22" stroke={INK} strokeWidth="4" strokeLinecap="round" />
          <path d="M320 200 A 60 60 0 0 1 316 178" fill="none" stroke={INK} strokeWidth="4" />
          <defs>
            <pattern id="hatch-incline" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="10" stroke={INK} strokeWidth="2" opacity="0.18" />
            </pattern>
          </defs>
        </g>
      )
    case 'atwood':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <rect x="120" y="0" width="160" height="16" fill="#e5e7eb" stroke={INK} strokeWidth="4" />
          <line x1="200" y1="16" x2="200" y2="40" stroke={INK} strokeWidth="5" />
          <circle cx="200" cy="62" r="30" fill="#e5e7eb" stroke={INK} strokeWidth="5" />
          <circle cx="200" cy="62" r="7" fill={INK} />
          <line x1="170" y1="62" x2="170" y2="150" stroke={INK} strokeWidth="4" />
          <line x1="230" y1="62" x2="230" y2="100" stroke={INK} strokeWidth="4" />
          <rect x="140" y="150" width="60" height="56" fill={p.accent} stroke={INK} strokeWidth="5" />
          <rect x="210" y="100" width="42" height="40" fill={p.accent2} stroke={INK} strokeWidth="5" />
          <path d="M110 160 v 34 M100 184 l 10 12 l 10 -12" stroke="#fff" strokeWidth="5" fill="none" />
          <path d="M292 132 v -34 M282 108 l 10 -12 l 10 12" stroke="#fff" strokeWidth="5" fill="none" />
        </g>
      )
    case 'collision':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <rect x="-10" y="168" width="420" height="60" fill="#1f2937" stroke={INK} strokeWidth="4" />
          <polygon points="200,58 214,98 254,86 224,116 262,136 216,136 222,176 196,144 168,172 172,134 128,140 166,112 132,84 178,96"
            fill={p.accent2} stroke={INK} strokeWidth="5" />
          <rect x="60" y="112" width="96" height="56" fill={p.accent} stroke={INK} strokeWidth="5" />
          <circle cx="82" cy="170" r="10" fill="#fff" stroke={INK} strokeWidth="4" />
          <circle cx="134" cy="170" r="10" fill="#fff" stroke={INK} strokeWidth="4" />
          <rect x="248" y="112" width="96" height="56" fill="#fff" stroke={INK} strokeWidth="5" />
          <circle cx="270" cy="170" r="10" fill="#fff" stroke={INK} strokeWidth="4" />
          <circle cx="322" cy="170" r="10" fill="#fff" stroke={INK} strokeWidth="4" />
          <path d="M20 124 h 30 M10 140 h 40 M24 156 h 26" stroke="#fff" strokeWidth="4" />
          <path d="M380 124 h -26 M390 140 h -36" stroke="#fff" strokeWidth="4" />
        </g>
      )
    case 'dc_circuit':
      return (
        <g strokeLinejoin="round" strokeLinecap="round" fill="none">
          <rect x="60" y="40" width="280" height="140" stroke={INK} strokeWidth="11" />
          <rect x="60" y="40" width="280" height="140" stroke={p.accent} strokeWidth="5" />
          <rect x="44" y="88" width="32" height="44" fill="#fff" stroke={INK} strokeWidth="5" />
          <line x1="52" y1="100" x2="68" y2="100" stroke={INK} strokeWidth="4" />
          <line x1="60" y1="92" x2="60" y2="108" stroke={INK} strokeWidth="4" />
          <path d="M150 40 l 10 -14 l 20 28 l 20 -28 l 20 28 l 20 -28 l 10 14" stroke={INK} strokeWidth="10" />
          <path d="M150 40 l 10 -14 l 20 28 l 20 -28 l 20 28 l 20 -28 l 10 14" stroke={p.accent2} strokeWidth="5" />
          <circle cx="300" cy="180" r="22" fill={p.accent} stroke={INK} strokeWidth="5" />
          <path d="M288 168 l 24 24 M312 168 l -24 24" stroke={INK} strokeWidth="4" />
          {[90, 130, 250, 320].map((x, i) => (
            <circle key={i} cx={x} cy={i % 2 ? 40 : 180} r="6" fill="#fff" stroke={INK} strokeWidth="3" />
          ))}
        </g>
      )
    case 'oscillator':
      return (
        <g strokeLinejoin="round" strokeLinecap="round">
          <rect x="0" y="0" width="400" height="14" fill="#e5e7eb" stroke={INK} strokeWidth="4" />
          <line x1="110" y1="14" x2="70" y2="150" stroke={INK} strokeWidth="5" />
          <path d="M110 14 L 150 150" stroke="#fff" strokeWidth="3" strokeDasharray="6 8" opacity="0.8" />
          <circle cx="70" cy="160" r="22" fill={p.accent} stroke={INK} strokeWidth="5" />
          <path d="M50 190 Q 110 214 170 190" fill="none" stroke="#fff" strokeWidth="4" strokeDasharray="3 9" />
          <path d="M290 14 l 0 14 l -20 8 l 40 12 l -40 12 l 40 12 l -40 12 l 40 12 l -20 8 l 0 12"
            fill="none" stroke={INK} strokeWidth="9" />
          <path d="M290 14 l 0 14 l -20 8 l 40 12 l -40 12 l 40 12 l -40 12 l 40 12 l -20 8 l 0 12"
            fill="none" stroke={p.accent2} strokeWidth="4" />
          <rect x="258" y="124" width="64" height="50" fill={p.accent2} stroke={INK} strokeWidth="5" />
          <path d="M340 110 v 70 M332 120 l 8 -10 l 8 10 M332 170 l 8 10 l 8 -10" stroke="#fff" strokeWidth="4" fill="none" />
        </g>
      )
    default:
      return (
        <g>
          <rect x="70" y="40" width="260" height="140" fill="#fff" stroke={INK} strokeWidth="5" />
          <text x="200" y="106" textAnchor="middle" fontFamily="Comic Neue, cursive" fontWeight="700" fontSize="40" fill={INK}>
            K = ½ m v²
          </text>
          <text x="200" y="152" textAnchor="middle" fontFamily="Comic Neue, cursive" fontWeight="700" fontSize="28" fill={p.accent}>
            F = m a
          </text>
          <polygon points="300,30 340,22 326,58" fill={p.accent2} stroke={INK} strokeWidth="4" />
        </g>
      )
  }
}

export default function FamilyArt({ family, className, title }: { family: Family; className?: string; title?: string }) {
  const p = PALETTE[family]
  const id = `ht-${family}`
  return (
    <svg
      viewBox="0 0 400 220"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      role="img"
      aria-label={title ?? `${family} illustration`}
    >
      <rect width="400" height="220" fill={p.bg} />
      <Rays cx={family === 'collision' ? 196 : 230} cy={family === 'projectile' ? 72 : 110} color={p.ray} />
      <Halftone id={id} />
      <Scene family={family} p={p} />
    </svg>
  )
}
