import { Chip } from 'components/values';
import type { ReviewItem } from 'types';
import { cn } from 'lib/utils';
import { REASON } from './reasons';

export function RowCard({ item, selected, onSelect }: { item: ReviewItem; selected: boolean; onSelect: () => void }) {
  const d = item.draft;
  const reason = REASON[item.reason];
  return (
    <button
      role="option"
      aria-selected={selected}
      data-id={item.id}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      onFocus={onSelect}
      className={cn(
        'flex flex-col gap-2 rounded-lg border bg-card px-4 py-3.5 text-left outline-none',
        selected ? 'border-2 border-zinc-900 px-[15px] py-[13px]' : 'hover:bg-zinc-50',
      )}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span className="text-sm font-semibold">
          {d?.sampleId || 'Unnamed row'} · {d?.labNo || `row ${item.rowNumber}`}
        </span>
        <span className="text-xs text-muted-foreground">{d?.fieldLabel ? `Lab says ${d.fieldLabel}` : ''}</span>
      </span>
      <Chip tone={reason.tone} className="self-start">
        {reason.label}
      </Chip>
      <span className="line-clamp-2 text-[13px] text-zinc-600">{item.message}</span>
    </button>
  );
}
