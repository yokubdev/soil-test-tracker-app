import { useRef, useState } from 'react';
import { PageHeader } from 'components/layout';
import { Card } from 'components/ui/card';
import { Tabs, TabsList, TabsTrigger } from 'components/ui/tabs';
import { useSeason } from 'modules/summary';
import { useData } from 'store/app.store';
import { RowCard } from './RowCard';
import { ReviewDetail } from './ReviewDetail';

export function ReviewPage() {
  const data = useData();
  const { season } = useSeason();
  const [tab, setTab] = useState<'open' | 'dismissed'>('open');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const items = data.review.filter((r) => r.status === tab).sort((a, b) => a.rowNumber - b.rowNumber);
  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null;
  const counts = {
    open: data.review.filter((r) => r.status === 'open').length,
    dismissed: data.review.filter((r) => r.status === 'dismissed').length,
  };
  const last = data.imports[0];
  const list = useRef<HTMLDivElement>(null);

  const move = (step: number) => {
    if (!selected) return;
    const next = items[items.indexOf(selected) + step];
    if (next) {
      setSelectedId(next.id);
      list.current?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={
          last ? `${season ?? ''} · last import ${last.totalRows} rows, ${last.assigned} placed` : (season ?? undefined)
        }
        title="To review"
        description="These rows couldn't be placed on a field with confidence. Nothing is dropped: decide where each one goes, or set it aside."
      >
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList aria-label="Review status">
            <TabsTrigger value="open">Open · {counts.open}</TabsTrigger>
            <TabsTrigger value="dismissed">Set aside · {counts.dismissed}</TabsTrigger>
          </TabsList>
        </Tabs>
      </PageHeader>

      {items.length === 0 ? (
        <Card className="py-10 text-center text-muted-foreground">
          {tab === 'open' ? 'Nothing to review. Every imported row is on a field.' : 'Nothing set aside.'}
        </Card>
      ) : (
        <div className="flex flex-wrap items-start gap-6">
          <div
            ref={list}
            role="listbox"
            aria-label="Rows to review"
            className="flex min-w-0 max-w-[420px] flex-[1_1_340px] flex-col gap-2.5"
            onKeyDown={(e) => {
              const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
              if (step) {
                e.preventDefault();
                move(step);
              }
            }}
          >
            {items.map((item) => (
              <RowCard
                key={item.id}
                item={item}
                selected={item.id === selected?.id}
                onSelect={() => setSelectedId(item.id)}
              />
            ))}
            {tab === 'open' && (
              <p className="mx-0.5 mt-1 text-xs text-muted-foreground">Tip: use ↑ ↓ to move between rows.</p>
            )}
          </div>
          {selected && <ReviewDetail key={selected.id} item={selected} />}
        </div>
      )}
    </>
  );
}
