import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { PageHeader } from '@/components/layout'
import { NeedBadge, Value } from '@/components/values'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { needsAttentionCsv } from '@/lib/domain/export'
import { needsAttention } from '@/lib/domain/summary'
import { downloadFile, fileSlug } from '@/lib/download'
import { needLabel, NUTRIENTS, targetText } from '@/lib/domain/targets'
import type { Nutrient } from '@/lib/domain/types'
import { round } from '@/lib/domain/units'
import { useFieldSummaries, useSeason } from '@/lib/season'

export function AttentionPage() {
  const summaries = useFieldSummaries()
  const { season } = useSeason()
  const [filter, setFilter] = useState<'all' | Nutrient>('all')

  const sampled = summaries.filter((s) => s.samples.length > 0)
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
              <Link to="/import">Import lab results</Link>
            </Button>
          </CardContent>
        </Card>
      </>
    )
  }

  const ranked = needsAttention(sampled, filter === 'all' ? undefined : filter)
  const unsampled = summaries.length - sampled.length
  const lowSpots = sampled
    .flatMap((s) => s.lowSpots.map((n) => ({ summary: s, nutrient: n })))
    .filter(({ nutrient }) => filter === 'all' || nutrient === filter)

  return (
    <>
      <PageHeader title={`Needs attention · ${season}`}>
        <Button
          variant="outline"
          size="sm"
          disabled={ranked.length === 0}
          onClick={() =>
            downloadFile(
              `${fileSlug('needs-attention', filter === 'all' ? null : needLabel(filter), season)}.csv`,
              needsAttentionCsv(ranked),
            )
          }
        >
          <Download /> Export CSV
        </Button>
      </PageHeader>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {NUTRIENTS.map((n) => {
          const list = sampled.filter((s) => s.needs.includes(n))
          const acres = round(
            list.reduce((sum, s) => sum + s.field.acres, 0),
            0,
          )
          return (
            <button
              key={n}
              onClick={() => setFilter(filter === n ? 'all' : n)}
              className="rounded-lg border bg-card p-4 text-left transition-colors hover:bg-accent/50 aria-pressed:ring-2 aria-pressed:ring-ring"
              aria-pressed={filter === n}
            >
              <div className="mb-1 flex items-center justify-between">
                <NeedBadge nutrient={n} />
                <span className="text-xs text-muted-foreground">target {targetText(n)}</span>
              </div>
              <div className="text-2xl font-semibold tabular-nums">
                {list.length} <span className="text-base font-normal text-muted-foreground">fields</span>
              </div>
              <div className="text-sm text-muted-foreground">{acres} acres</div>
            </button>
          )
        })}
      </div>

      <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)} className="mb-3">
        <TabsList>
          <TabsTrigger value="all">All needs</TabsTrigger>
          {NUTRIENTS.map((n) => (
            <TabsTrigger key={n} value={n}>
              {needLabel(n)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <Card className="mb-6">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead>Field</TableHead>
              <TableHead>Grower</TableHead>
              <TableHead className="text-right">Acres</TableHead>
              <TableHead className="text-right">pH</TableHead>
              <TableHead className="text-right">P ppm</TableHead>
              <TableHead className="text-right">K ppm</TableHead>
              <TableHead>Needs</TableHead>
              <TableHead className="text-right">Priority</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {ranked.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                  Nothing below target{filter !== 'all' && ` for ${needLabel(filter).toLowerCase()}`}.
                </TableCell>
              </TableRow>
            )}
            {ranked.map((s, i) => (
              <TableRow key={s.field.id}>
                <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                <TableCell className="font-medium">
                  <Link to={`/fields/${s.field.id}`} className="hover:underline">
                    {s.field.name}
                  </Link>
                </TableCell>
                <TableCell>{s.field.grower}</TableCell>
                <TableCell className="text-right tabular-nums">{s.field.acres}</TableCell>
                {NUTRIENTS.map((n) => (
                  <TableCell key={n} className="text-right">
                    <Value m={s.nutrients[n].average} nutrient={n} />
                  </TableCell>
                ))}
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    {s.needs.map((n) => (
                      <NeedBadge key={n} nutrient={n} />
                    ))}
                  </div>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {(filter === 'all' ? s.score : s.nutrients[filter].shortfall).toFixed(2)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {lowSpots.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">On target on average, but with low spots</CardTitle>
            <CardDescription>
              These fields don't need a whole-field application, but some samples came back low. Worth a look before
              spreading, especially with variable-rate equipment.
            </CardDescription>
          </CardHeader>
          <Table>
            <TableBody>
              {lowSpots.map(({ summary: s, nutrient: n }) => (
                <TableRow key={`${s.field.id}-${n}`}>
                  <TableCell className="font-medium">
                    <Link to={`/fields/${s.field.id}`} className="hover:underline">
                      {s.field.name}
                    </Link>
                  </TableCell>
                  <TableCell>{s.field.grower}</TableCell>
                  <TableCell>
                    <NeedBadge nutrient={n} />
                  </TableCell>
                  <TableCell className="text-sm">
                    {s.nutrients[n].samplesBelow} of {s.nutrients[n].samplesWithValue} samples below target, lowest{' '}
                    <Value m={s.nutrients[n].min} nutrient={n} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {unsampled > 0 && (
        <p className="mb-6 text-sm text-muted-foreground">
          {unsampled} field{unsampled > 1 ? 's have' : ' has'} no samples this season and {unsampled > 1 ? 'are' : 'is'}{' '}
          not listed.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">How this list is ordered</CardTitle>
          <CardDescription>So you can check our reasoning, or tell us to change it.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed">
          <p>
            Each field is judged on the <strong>average</strong> of its samples this season. A field needs lime,
            phosphorus or potash when that average is below the bottom of the target range.
          </p>
          <p>
            To compare pH with P and K, we measure how far below target a field is against the size of the target range
            (pH 0.8, P 20 ppm, K 50 ppm). So 0.4 below on pH, 10 ppm short on P and 25 ppm short on K each count as 0.5.
            A field's <strong>priority</strong> is the total across everything it needs, so a field that is far off, or
            short on several things, comes first. Ties go to the bigger field.
          </p>
          <p className="text-muted-foreground">
            The lab reports P and K in lb/A. We convert to ppm at 2 lb/A = 1 ppm to compare with the university targets.
            "&lt;10" from the lab counts as 10 lb/A (5 ppm), so the real number may be lower still.
          </p>
        </CardContent>
      </Card>
    </>
  )
}
