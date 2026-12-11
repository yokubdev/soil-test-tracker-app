import { statusOf, TARGETS } from '@/lib/domain/targets'
import type { SeasonPoint } from '@/lib/domain/summary'
import type { Nutrient } from '@/lib/domain/types'
import { formatMeasured } from '@/lib/domain/units'

const W = 260
const H = 120
const PAD = { top: 12, right: 12, bottom: 22, left: 32 }

/** Small line chart of one nutrient's field average per season, with the target band shaded. */
export function TrendChart({ points, nutrient }: { points: SeasonPoint[]; nutrient: Nutrient }) {
  const t = TARGETS[nutrient]
  const values = points.map((p) => p[nutrient]?.value).filter((v): v is number => v != null)
  const span = t.max - t.min
  const lo = Math.min(t.min - span * 0.6, ...values)
  const hi = Math.max(t.max + span * 0.4, ...values)
  const x = (i: number) =>
    points.length === 1
      ? (PAD.left + W - PAD.right) / 2
      : PAD.left + (i * (W - PAD.left - PAD.right)) / (points.length - 1)
  const y = (v: number) => PAD.top + ((hi - v) * (H - PAD.top - PAD.bottom)) / (hi - lo)
  const plotted = points.map((p, i) => ({ p, i, m: p[nutrient] })).filter((d) => d.m != null)
  const digits = nutrient === 'pH' ? 1 : 0
  const latest = plotted.at(-1)?.m ?? null
  const first = plotted[0]?.m ?? null
  const change = latest && first && plotted.length > 1 ? latest.value - first.value : null

  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="flex items-baseline justify-between text-sm">
        <span className="font-medium">{nutrient === 'pH' ? 'pH' : `${nutrient} ppm`}</span>
        {change != null && (
          <span className="text-xs text-muted-foreground">
            {change >= 0 ? '+' : '−'}
            {Math.abs(change).toFixed(digits)} since {plotted[0].p.season}
          </span>
        )}
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`${nutrient} by season: ${plotted.map((d) => `${d.p.season} ${formatMeasured(d.m!, digits)}`).join(', ')}`}
      >
        <rect
          x={PAD.left}
          width={W - PAD.left - PAD.right}
          y={y(t.max)}
          height={y(t.min) - y(t.max)}
          className="fill-emerald-500/10"
        />
        {[t.min, t.max].map((v) => (
          <g key={v}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(v)}
              y2={y(v)}
              className="stroke-emerald-600/40"
              strokeDasharray="3 3"
            />
            <text x={PAD.left - 6} y={y(v) + 3} textAnchor="end" className="fill-muted-foreground text-[9px]">
              {v}
            </text>
          </g>
        ))}
        {plotted.length > 1 && (
          <polyline
            points={plotted.map((d) => `${x(d.i)},${y(d.m!.value)}`).join(' ')}
            fill="none"
            className="stroke-foreground"
            strokeWidth={1.5}
          />
        )}
        {plotted.map((d) => {
          const below = statusOf(d.m, nutrient) === 'below'
          return (
            <circle
              key={d.p.season}
              cx={x(d.i)}
              cy={y(d.m!.value)}
              r={4}
              className={below ? 'fill-red-600 stroke-background' : 'fill-foreground stroke-background'}
              strokeWidth={1.5}
            >
              <title>{`${d.p.season}: ${formatMeasured(d.m!, digits)} (${d.p.samples} samples)`}</title>
            </circle>
          )
        })}
        {points.map((p, i) => (
          <text key={p.season} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">
            {p.season.replace('Spring ', 'Spr ')}
          </text>
        ))}
      </svg>
    </figure>
  )
}
