import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { Chip, Value } from 'components/values';
import { Button } from 'components/ui/button';
import { type FieldSummary, resultFor } from 'modules/summary';
import { NUTRIENTS, nutrientWord, statusOf, targetText } from 'modules/targets';

export function FieldCard({ summary: s, rank, onClose }: { summary: FieldSummary; rank: number; onClose: () => void }) {
  const below = s.needs.length;
  const lowSamples = s.samples.filter((x) => s.needs.some((n) => statusOf(resultFor(x, n), n) === 'below')).length;
  return (
    <section
      aria-label={`${s.field.name} details`}
      className="absolute right-[60px] top-3.5 z-[1000] w-[270px] overflow-hidden rounded-lg bg-card shadow-xl"
    >
      <div className="flex flex-col gap-0.5 px-4 pb-2.5 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[15px] font-semibold">{s.field.name}</span>
          <div className="flex items-center gap-1">
            {rank > 0 && (
              <Chip tone="red" className="text-[11px]">
                #{rank} priority
              </Chip>
            )}
            <Button variant="ghost" size="icon" className="size-7" onClick={onClose} aria-label="Close">
              <X />
            </Button>
          </div>
        </div>
        <span className="text-xs text-muted-foreground">
          {s.field.grower} · {s.samples.length} samples
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-px border-y bg-border">
        <Stat label="Area">{s.field.acres} ac</Stat>
        {NUTRIENTS.map((n) => (
          <Stat key={n} label={n === 'pH' ? `pH (target ${targetText(n)})` : `${n} (target ${targetText(n)})`}>
            <Value m={s.nutrients[n].average} nutrient={n} />
            {n !== 'pH' && s.nutrients[n].average && <span className="text-sm font-semibold"> ppm</span>}
          </Stat>
        ))}
      </dl>
      <div className="flex flex-col gap-2 px-4 py-2.5">
        <span className="text-xs text-zinc-600">
          {below === 0
            ? s.samples.length === 0
              ? 'No samples this season.'
              : 'On target on average this season.'
            : `Below target on ${s.needs.map(nutrientWord).join(' and ')} across ${s.field.acres} ac. ${lowSamples} of ${s.samples.length} samples are low.`}
        </span>
        <Button asChild size="sm">
          <Link to={`/fields/${s.field.id}`}>Open field page</Link>
        </Button>
      </div>
    </section>
  );
}

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col bg-card px-4 py-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="text-lg font-bold">{children}</dd>
    </div>
  );
}
