import { Chip } from 'components/values';
import { Card } from 'components/ui/card';
import type { NutrientSummary } from 'modules/summary';
import { formatMeasured, NUTRIENT_NAME, round, TARGETS, targetText } from 'modules/targets';
import type { Nutrient } from 'types';
import { cn } from 'lib/utils';

export function Gauge({ nutrient: n, s }: { nutrient: Nutrient; s: NutrientSummary }) {
  const t = TARGETS[n];
  const span = t.max - t.min;
  const lo = Math.max(0, t.min - 1.5 * span);
  const hi = t.max + span;
  const pct = (v: number) => Math.min(98, Math.max(2, ((v - lo) / (hi - lo)) * 100));
  const digits = n === 'pH' ? 1 : 0;
  const below = s.status === 'below';
  const chip =
    s.status === 'unknown' ? (
      <Chip tone="gray">No results</Chip>
    ) : below ? (
      <Chip tone="red">
        {round(t.min - s.average!.value, digits)} {n === 'pH' ? 'below' : 'ppm short'}
      </Chip>
    ) : s.status === 'above' ? (
      <Chip tone="gray">Above range</Chip>
    ) : (
      <Chip tone="green">On target</Chip>
    );
  const allCensored = s.samplesWithValue > 0 && s.min?.qualifier === '<' && s.max?.qualifier === '<';
  const detail =
    s.samplesWithValue === 0
      ? 'No results this season'
      : allCensored
        ? `${n === 'pH' ? '' : 'ppm '}avg · all ${s.samplesWithValue} below detection`
        : s.samplesWithValue > 1 && s.min && s.max && s.min.value !== s.max.value
          ? `${n === 'pH' ? '' : 'ppm '}avg · range ${formatMeasured(s.min, digits)}–${formatMeasured(s.max, digits)}`
          : `${n === 'pH' ? '' : 'ppm '}avg · ${s.samplesWithValue} sample${s.samplesWithValue > 1 ? 's' : ''}`;

  return (
    <Card className={cn('flex flex-col gap-3 p-[18px]', below && 'border-red-200 ring-[3px] ring-red-50')}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{NUTRIENT_NAME[n]}</span>
        {chip}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className={cn('text-[30px] font-bold leading-none', below && 'text-red-700')}>
          {s.average ? formatMeasured(s.average, digits) : '—'}
        </span>
        <span className="text-[13px] text-muted-foreground">{detail}</span>
      </div>
      <div
        className="relative h-2 rounded"
        style={{
          background: `linear-gradient(90deg, #fee2e2 0 ${pct(t.min)}%, #dcfce7 ${pct(t.min)}% ${pct(t.max)}%, #f4f4f5 ${pct(t.max)}% 100%)`,
        }}
        aria-hidden
      >
        {s.average && (
          <span
            className={cn('absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-sm', below ? 'bg-red-700' : 'bg-zinc-900')}
            style={{ left: `${pct(s.average.value)}%` }}
          />
        )}
      </div>
      <div className="flex justify-between text-[11px] text-zinc-400">
        <span>{round(lo, digits)}</span>
        <span>target {targetText(n)}</span>
        <span>{round(hi, digits)}</span>
      </div>
    </Card>
  );
}
