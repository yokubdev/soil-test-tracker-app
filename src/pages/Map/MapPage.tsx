import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { BoundaryUpload } from 'components/fields/BoundaryUpload';
import { PageHeader } from 'components/layout';
import { FieldMap } from 'components/map/LazyFieldMap';
import type { ColorBy } from 'components/map/FieldMap';
import { Card } from 'components/ui/card';
import { Input } from 'components/ui/input';
import { Tabs, TabsList, TabsTrigger } from 'components/ui/tabs';
import { bySeverity, needsAttention, useFieldSummaries, useSeason } from 'modules/summary';
import { useData } from 'store/app.store';
import { FieldCard } from './FieldCard';
import { FieldList } from './FieldList';

const COLOR_BY: { value: ColorBy; label: string }[] = [
  { value: 'needs', label: 'Needs' },
  { value: 'pH', label: 'pH' },
  { value: 'P', label: 'Phosphorus' },
  { value: 'K', label: 'Potash' },
  { value: 'acres', label: 'Acres' },
];

export function MapPage() {
  const data = useData();
  const summaries = useFieldSummaries();
  const { season } = useSeason();
  const [colorBy, setColorBy] = useState<ColorBy>('needs');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  const ranked = useMemo(() => needsAttention(summaries.filter((s) => s.samples.length > 0)), [summaries]);
  const sorted = useMemo(() => bySeverity(summaries), [summaries]);
  const q = query.trim().toLowerCase();
  const listed = q ? sorted.filter((s) => `${s.field.name} ${s.field.grower}`.toLowerCase().includes(q)) : sorted;
  const growers = new Set(data.fields.map((f) => f.grower)).size;
  const selected = summaries.find((s) => s.field.id === selectedId) ?? null;

  if (data.fields.length === 0) {
    return (
      <>
        <PageHeader title="Field map" />
        <Card className="p-6 text-muted-foreground">No field boundaries loaded.</Card>
      </>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={`${season ?? 'No samples yet'} · ${data.fields.length} fields · ${growers} growers`}
        title="Field map"
      >
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a field or grower"
            aria-label="Find a field or grower"
            className="bg-card pl-9"
          />
        </div>
        <BoundaryUpload />
      </PageHeader>

      <div className="flex flex-wrap gap-[18px]">
        <FieldList
          summaries={summaries}
          listed={listed}
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
        />

        <div className="relative h-[calc(100vh-150px)] min-h-[600px] min-w-0 flex-[999_1_560px] overflow-hidden rounded-lg border">
          <FieldMap
            fields={data.fields}
            summaries={summaries}
            colorBy={colorBy}
            samples={summaries.flatMap((s) => s.samples)}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
            className="h-full"
          />
          <Tabs
            value={colorBy}
            onValueChange={(v) => setColorBy(v as ColorBy)}
            className="absolute left-3.5 top-3.5 z-[1000]"
          >
            <TabsList aria-label="Colour fields by" className="bg-white/95 shadow-md">
              {COLOR_BY.map((c) => (
                <TabsTrigger
                  key={c.value}
                  value={c.value}
                  className="data-[state=active]:bg-zinc-900 data-[state=active]:text-white"
                >
                  {c.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          {selected && (
            <FieldCard summary={selected} rank={ranked.indexOf(selected) + 1} onClose={() => setSelectedId(null)} />
          )}
        </div>
      </div>
    </>
  );
}
