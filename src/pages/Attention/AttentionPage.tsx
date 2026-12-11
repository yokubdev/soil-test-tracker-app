import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download } from 'lucide-react';
import { PageHeader } from 'components/layout';
import { Button } from 'components/ui/button';
import { Card, CardContent } from 'components/ui/card';
import { downloadFile, fileSlug, needsAttentionCsv } from 'modules/export';
import { needsAttention, useFieldSummaries, useSeason } from 'modules/summary';
import { needLabel } from 'modules/targets';
import type { Nutrient } from 'types';
import { useData } from 'store/app.store';
import { FieldMapCard } from './FieldMapCard';
import { LowSpots } from './LowSpots';
import { NeedKpis } from './NeedKpis';
import { RankedFields } from './RankedFields';
import { RankingNote } from './RankingNote';

export function AttentionPage() {
  const data = useData();
  const summaries = useFieldSummaries();
  const { season } = useSeason();
  const [filter, setFilter] = useState<'all' | Nutrient>('all');

  const sampled = summaries.filter((s) => s.samples.length > 0);
  if (sampled.length === 0) {
    return (
      <>
        <PageHeader title="Needs attention" />
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-10">
            <p className="text-muted-foreground">
              No lab results yet. Import the lab's file to see which fields need lime, phosphorus or potash.
            </p>
            <Button asChild>
              <Link to="/import">Import lab file</Link>
            </Button>
          </CardContent>
        </Card>
      </>
    );
  }

  const only = filter === 'all' ? undefined : filter;
  const needing = needsAttention(sampled).length;
  const ranked = needsAttention(sampled, only);
  const openReview = data.review.filter((r) => r.status === 'open').length;
  const lastImport = data.imports[0];

  return (
    <>
      <PageHeader
        eyebrow={
          lastImport
            ? `${season} · imported ${new Date(lastImport.importedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} from ${lastImport.fileName}`
            : season
        }
        title="Needs attention"
        description={
          needing === 0
            ? 'Every sampled field is on target this season.'
            : `${needing} of ${sampled.length} fields are below target on lime, phosphorus or potash. Deal with them top to bottom.`
        }
      >
        <Button
          variant="outline"
          disabled={ranked.length === 0}
          onClick={() =>
            downloadFile(
              `${fileSlug('needs-attention', only ? needLabel(only) : null, season)}.csv`,
              needsAttentionCsv(ranked),
            )
          }
        >
          <Download /> Export CSV
        </Button>
        <Button asChild>
          <Link to="/import">Import lab file</Link>
        </Button>
      </PageHeader>

      <NeedKpis sampled={sampled} filter={filter} onFilterChange={setFilter} openReview={openReview} />

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <RankedFields
            ranked={ranked}
            sampled={sampled}
            unsampled={summaries.length - sampled.length}
            filter={filter}
            onFilterChange={setFilter}
          />
          <LowSpots sampled={sampled} filter={filter} />
        </div>

        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
          <FieldMapCard fields={data.fields} summaries={summaries} />
          <RankingNote />
        </aside>
      </div>
    </>
  );
}
