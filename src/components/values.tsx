import type { ReactNode } from 'react'
import { needLabel, statusOf, targetText, type Status } from '@/lib/domain/targets'
import type { Measured, Nutrient } from '@/lib/domain/types'
import { formatMeasured } from '@/lib/domain/units'
import { cn } from '@/lib/utils'

const TONE = {
  lime: 'border-blue-200 bg-blue-50 text-blue-800',
  phos: 'border-orange-200 bg-orange-50 text-orange-800',
  potash: 'border-violet-200 bg-violet-50 text-violet-800',
  red: 'border-red-200 bg-red-50 text-red-800',
  amber: 'border-amber-200 bg-amber-50 text-amber-800',
  orange: 'border-orange-200 bg-orange-50 text-orange-800',
  green: 'border-green-200 bg-green-50 text-green-800',
  gray: 'border-zinc-200 bg-zinc-100 text-zinc-700',
} as const

export type Tone = keyof typeof TONE

/** Small rounded label, as used for needs, statuses and review reasons. */
export function Chip({ tone, className, children }: { tone: Tone; className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-px text-xs font-medium',
        TONE[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

const NEED_TONE: Record<Nutrient, Tone> = { pH: 'lime', P: 'phos', K: 'potash' }

export function NeedBadge({ nutrient }: { nutrient: Nutrient }) {
  return <Chip tone={NEED_TONE[nutrient]}>{needLabel(nutrient)}</Chip>
}

/** Square swatch in the need's colour, for KPI cards and legends. */
export const NEED_SWATCH: Record<Nutrient, string> = { pH: 'bg-blue-700', P: 'bg-orange-700', K: 'bg-violet-700' }

const STATUS_STYLE: Record<Status, string> = {
  below: 'font-semibold text-red-700',
  within: '',
  above: 'text-muted-foreground',
  unknown: 'text-muted-foreground',
}

export function Value({ m, nutrient, digits }: { m: Measured | null; nutrient?: Nutrient; digits?: number }) {
  const status = nutrient ? statusOf(m, nutrient) : 'unknown'
  const d = digits ?? (nutrient === 'pH' ? 1 : nutrient ? 0 : 1)
  return (
    <span
      className={cn('tabular-nums', nutrient && STATUS_STYLE[status])}
      title={status === 'below' && nutrient ? `Below target (${targetText(nutrient)})` : undefined}
    >
      {m ? formatMeasured(m, d) : '—'}
      {status === 'below' && <span className="sr-only"> (below target)</span>}
    </span>
  )
}
