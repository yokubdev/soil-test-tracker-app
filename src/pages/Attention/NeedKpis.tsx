import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { NEED_SWATCH } from 'components/values';
import { totalAcres } from 'modules/fields';
import type { FieldSummary } from 'modules/summary';
import { needLabel, NUTRIENTS, round, TARGETS } from 'modules/targets';
import type { Nutrient } from 'types';
import { cn } from 'lib/utils';

const HINT: Record<Nutrient, string> = {
  pH: `pH below ${TARGETS.pH.min}`,
  P: `P below ${TARGETS.P.min} ppm`,
  K: `K below ${TARGETS.K.min} ppm`,
};

interface Props {
  sampled: FieldSummary[];
  filter: Nutrient | 'all';
  onFilterChange: (filter: Nutrient | 'all') => void;
  openReview: number;
}

/** One card per need, which doubles as a filter, plus the review queue count. */
export function NeedKpis({ sampled, filter, onFilterChange, openReview }: Props) {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {NUTRIENTS.map((n) => {
        const list = sampled.filter((s) => s.needs.includes(n));
        const acres = round(totalAcres(list.map((s) => s.field)), 0);
        return (
          <button
            key={n}
            onClick={() => onFilterChange(filter === n ? 'all' : n)}
            aria-pressed={filter === n}
            className="flex flex-col gap-1.5 rounded-lg border bg-card p-[18px] text-left transition-colors hover:bg-zinc-50 aria-pressed:border-zinc-900 aria-pressed:ring-1 aria-pressed:ring-zinc-900"
          >
            <span className="flex items-center justify-between text-sm font-medium">
              {needLabel(n)}
              <span className={`size-2.5 rounded-[3px] ${NEED_SWATCH[n]}`} />
            </span>
            <span className="text-[28px] font-bold leading-tight">
              {list.length} field{list.length === 1 ? '' : 's'}
            </span>
            <span className="text-[13px] text-muted-foreground">
              {acres} acres · {HINT[n]}
            </span>
          </button>
        );
      })}
      <Link
        to="/review"
        className={cn(
          'flex flex-col gap-1.5 rounded-lg border p-[18px]',
          openReview > 0
            ? 'border-orange-200 bg-orange-50 text-orange-800 hover:bg-orange-100/70'
            : 'bg-card hover:bg-zinc-50',
        )}
      >
        <span className="text-sm font-medium">Rows to review</span>
        <span className="text-[28px] font-bold leading-tight">{openReview}</span>
        <span className="flex items-center gap-1 text-[13px]">
          {openReview > 0 ? (
            <>
              Not on a field yet. Review <ArrowRight className="size-3.5" />
            </>
          ) : (
            <span className="text-muted-foreground">Nothing waiting</span>
          )}
        </span>
      </Link>
    </div>
  );
}
