import { Badge } from '@/components/ui/badge'
import { needLabel, statusOf, targetText, type Status } from '@/lib/domain/targets'
import type { Measured, Nutrient } from '@/lib/domain/types'
import { formatMeasured } from '@/lib/domain/units'
import { cn } from '@/lib/utils'

const NEED_STYLE: Record<Nutrient, string> = {
  pH: 'border-lime-need/40 bg-lime-need/10 text-lime-need',
  P: 'border-phos-need/40 bg-phos-need/10 text-phos-need',
  K: 'border-potash-need/40 bg-potash-need/10 text-potash-need',
}

export function NeedBadge({ nutrient }: { nutrient: Nutrient }) {
  return (
    <Badge variant="outline" className={cn('font-medium', NEED_STYLE[nutrient])}>
      {needLabel(nutrient)}
    </Badge>
  )
}

const STATUS_STYLE: Record<Status, string> = {
  below: 'font-semibold text-destructive',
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
