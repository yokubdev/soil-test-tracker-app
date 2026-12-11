import { Chip } from 'components/values';
import { Card } from 'components/ui/card';
import { totalAcres } from 'modules/fields';
import { type FieldSummary, needsText, type Severity, severityOf } from 'modules/summary';
import { round } from 'modules/targets';
import { cn } from 'lib/utils';
import { SEVERITY_BAR, SEVERITY_TONE } from './severity';

interface Props {
  summaries: FieldSummary[];
  /** The fields to list, already sorted and filtered by the search. */
  listed: FieldSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function FieldList({ summaries, listed, selectedId, onSelect }: Props) {
  const total = round(totalAcres(summaries.map((s) => s.field)), 1);
  const acresBy = (sev: Severity) =>
    round(totalAcres(summaries.filter((s) => severityOf(s) === sev).map((s) => s.field)), 1);
  const maxAcres = Math.max(1, ...summaries.map((s) => s.field.acres));

  return (
    <Card className="flex max-w-[320px] flex-[1_1_290px] flex-col gap-3.5 self-start p-4">
      <section aria-label="Acres by need" className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[13px] text-muted-foreground">Total mapped</span>
          <span className="text-2xl font-bold tabular-nums">
            {total.toFixed(1)} <span className="text-sm font-medium text-muted-foreground">ac</span>
          </span>
        </div>
        <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
          {(['urgent', 'below', 'unsampled', 'ok'] as Severity[]).map((sev) =>
            acresBy(sev) > 0 ? (
              <div key={sev} className={SEVERITY_BAR[sev]} style={{ width: `${(acresBy(sev) / total) * 100}%` }} />
            ) : null,
          )}
        </div>
        <div className="flex flex-wrap justify-between gap-x-2 text-xs text-zinc-600">
          <span>
            <b className="text-red-700">{acresBy('urgent')}</b> ac urgent
          </span>
          <span>
            <b className="text-amber-700">{acresBy('below')}</b> ac attention
          </span>
          <span>
            <b className="text-green-700">{acresBy('ok')}</b> ac ok
          </span>
        </div>
      </section>
      <div className="h-px bg-border" />
      <span className="text-[13px] font-semibold">Fields</span>
      <ul className="flex flex-col gap-1">
        {listed.map((s) => {
          const sev = severityOf(s);
          const isSelected = s.field.id === selectedId;
          return (
            <li key={s.field.id}>
              <button
                onClick={() => onSelect(s.field.id)}
                aria-pressed={isSelected}
                className={cn(
                  'flex w-full flex-col gap-2 rounded-lg p-3 text-left hover:bg-zinc-50',
                  isSelected && 'bg-zinc-100 outline outline-1 outline-zinc-300 hover:bg-zinc-100',
                )}
              >
                <span className="flex w-full items-center gap-2.5">
                  <span className={`size-2.5 shrink-0 rounded-[3px] ${SEVERITY_BAR[sev]}`} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-sm font-semibold">{s.field.name}</span>
                    <span className="text-xs text-muted-foreground">{s.field.grower}</span>
                  </span>
                  <span className="text-[15px] font-bold tabular-nums">
                    {s.field.acres.toFixed(1)}
                    <span className="text-xs font-medium text-muted-foreground"> ac</span>
                  </span>
                </span>
                <span className="flex w-full items-center gap-2">
                  <span className="h-1 flex-1 rounded-full bg-zinc-200">
                    <span
                      className={`block h-1 rounded-full ${SEVERITY_BAR[sev]}`}
                      style={{ width: `${(s.field.acres / maxAcres) * 100}%` }}
                    />
                  </span>
                  <Chip tone={SEVERITY_TONE[sev]} className="text-[11px]">
                    {needsText(s)}
                  </Chip>
                </span>
              </button>
            </li>
          );
        })}
        {listed.length === 0 && <li className="p-3 text-sm text-muted-foreground">No field matches.</li>}
      </ul>
    </Card>
  );
}
