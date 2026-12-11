import { Link, useParams } from 'react-router-dom';
import { Download, TriangleAlert } from 'lucide-react';
import { PageHeader } from 'components/layout';
import { FieldMap } from 'components/map/LazyFieldMap';
import { TrendChart } from 'components/charts/TrendChart';
import { Chip } from 'components/values';
import { Button } from 'components/ui/button';
import { Card } from 'components/ui/card';
import { downloadFile, fileSlug, samplesCsv } from 'modules/export';
import {
  attentionDetail,
  attentionTitle,
  fieldTrend,
  needsAttention,
  useFieldSummaries,
  useSeason,
} from 'modules/summary';
import { NUTRIENTS } from 'modules/targets';
import { useData } from 'store/app.store';
import { dateRange } from 'lib/dates';
import { Gauge } from './Gauge';
import { SamplesTable } from './SamplesTable';
import { Activity } from './Activity';

export function FieldPage() {
  const { id } = useParams();
  const data = useData();
  const { season } = useSeason();
  const summaries = useFieldSummaries();
  const summary = summaries.find((s) => s.field.id === id);

  if (!summary) {
    return (
      <p className="text-muted-foreground">
        That field doesn't exist.{' '}
        <Link to="/fields" className="underline">
          Back to fields
        </Link>
      </p>
    );
  }

  const { field, samples, nutrients, needs } = summary;
  const sorted = [...samples].sort((a, b) => (a.sampleId || a.labNo).localeCompare(b.sampleId || b.labNo));
  const rank = needsAttention(summaries.filter((s) => s.samples.length > 0)).indexOf(summary) + 1;
  const trend = fieldTrend(data.samples.filter((s) => s.fieldId === field.id));
  const dates = [...new Set(samples.map((s) => s.dateSampled).filter(Boolean))].sort() as string[];
  const labNames = [...new Set(samples.map((s) => s.fieldLabel.trim()).filter((l) => l && l !== field.name))];

  return (
    <>
      <nav aria-label="Breadcrumb" className="-mb-3 flex gap-2 text-[13px] text-muted-foreground">
        <Link to="/fields" className="hover:text-foreground">
          Fields
        </Link>
        <span>/</span>
        <span>{field.grower}</span>
        <span>/</span>
        <span className="text-foreground">{field.name}</span>
      </nav>

      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {field.name}
            {rank > 0 && (
              <Chip tone="red" className="px-2.5 text-xs">
                #{rank} needs attention
              </Chip>
            )}
          </span>
        }
        description={`${field.grower} · ${field.acres} acres · ${samples.length} sample${samples.length === 1 ? '' : 's'}${dates.length ? ` taken ${dateRange(dates)}` : ` in ${season ?? 'this season'}`}`}
      >
        <Button
          variant="outline"
          disabled={samples.length === 0}
          onClick={() =>
            downloadFile(
              `${fileSlug(field.grower, field.name, season)}.csv`,
              samplesCsv(sorted, () => field.name),
            )
          }
        >
          <Download /> Export samples
        </Button>
      </PageHeader>

      {needs.length > 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3.5 text-orange-800">
          <TriangleAlert className="mt-0.5 size-[18px] shrink-0 text-orange-700" />
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">{attentionTitle(needs, nutrients)}</span>
            <span className="text-[13px]">{attentionDetail(needs, nutrients)}</span>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {NUTRIENTS.map((n) => (
          <Gauge key={n} nutrient={n} s={nutrients[n]} />
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <SamplesTable samples={sorted} season={season} labNames={labNames} />

        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <h2 className="text-[15px] font-semibold">Where samples were pulled</h2>
              <span className="text-xs text-muted-foreground">Satellite</span>
            </div>
            <FieldMap
              fields={data.fields}
              summaries={summaries}
              samples={samples}
              focusId={field.id}
              labels={false}
              legend={false}
              className="h-[300px]"
            />
            <div className="flex flex-wrap gap-3.5 px-4 py-3 text-xs text-zinc-600">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-red-600" />
                Below target
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-green-600" />
                On target
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-3 bg-white ring-1 ring-zinc-300" />
                Field boundary
              </span>
            </div>
          </Card>
          <Activity samples={samples} />
        </aside>
      </div>

      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-semibold">Over the years</h2>
          <span className="text-xs text-muted-foreground">
            {trend.length < 2
              ? 'Only one season so far. Import another year to see the trend.'
              : 'Field average per season · shaded band is the target'}
          </span>
        </div>
        <div className="grid gap-6 sm:grid-cols-3">
          {NUTRIENTS.map((n) => (
            <TrendChart key={n} points={trend} nutrient={n} />
          ))}
        </div>
      </Card>
    </>
  );
}
