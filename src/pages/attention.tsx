import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Download, Search } from 'lucide-react'
import { PageHeader } from '@/components/layout'
import { FieldMap } from '@/components/lazy-map'
import { NEED_SWATCH, NeedBadge, Value } from '@/components/values'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { needsAttentionCsv } from '@/lib/domain/export'
import { needsAttention } from '@/lib/domain/summary'
import { downloadFile, fileSlug } from '@/lib/download'
import { needLabel, NUTRIENTS, TARGETS } from '@/lib/domain/targets'
import type { Nutrient } from '@/lib/domain/types'
import { round } from '@/lib/domain/units'
import { useFieldSummaries, useSeason } from '@/lib/season'
import { useData } from '@/lib/store'

const KPI_HINT: Record<Nutrient, string> = {
  pH: `pH below ${TARGETS.pH.min}`,
  P: `P below ${TARGETS.P.min} ppm`,
  K: `K below ${TARGETS.K.min} ppm`,
}

export function AttentionPage() {
  const data = useData()
  const summaries = useFieldSummaries()
  const { season } = useSeason()
  const [filter, setFilter] = useState<'all' | Nutrient>('all')
  const [query, setQuery] = useState('')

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
              <Link to="/import">Import lab file</Link>
            </Button>
          </CardContent>
        </Card>
      </>
    )
  }

  const allRanked = needsAttention(sampled)
  const ranked = needsAttention(sampled, filter === 'all' ? undefined : filter)
  const q = query.trim().toLowerCase()
  const shown = q ? ranked.filter((s) => `${s.field.name} ${s.field.grower}`.toLowerCase().includes(q)) : ranked
  const topScore = Math.max(...ranked.map((s) => scoreOf(s)), 0.01)
  const onTarget = sampled.filter((s) => s.needs.length === 0)
  const unsampled = summaries.length - sampled.length
  const openReview = data.review.filter((r) => r.status === 'open').length
  const lastImport = data.imports[0]
  const lowSpots = sampled
    .flatMap((s) => s.lowSpots.map((n) => ({ summary: s, nutrient: n })))
    .filter(({ nutrient }) => filter === 'all' || nutrient === filter)

  function scoreOf(s: (typeof ranked)[number]) {
    return filter === 'all' ? s.score : s.nutrients[filter].shortfall
  }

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
          allRanked.length === 0
            ? 'Every sampled field is on target this season.'
            : `${allRanked.length} of ${sampled.length} fields are below target on lime, phosphorus or potash. Deal with them top to bottom.`
        }
      >
        <Button
          variant="outline"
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
        <Button asChild>
          <Link to="/import">Import lab file</Link>
        </Button>
      </PageHeader>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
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
                {acres} acres · {KPI_HINT[n]}
              </span>
            </button>
          )
        })}
        <Link
          to="/review"
          className={
            openReview > 0
              ? 'flex flex-col gap-1.5 rounded-lg border border-orange-200 bg-orange-50 p-[18px] text-orange-800 hover:bg-orange-100/70'
              : 'flex flex-col gap-1.5 rounded-lg border bg-card p-[18px] hover:bg-zinc-50'
          }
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

      <div className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-6">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
                <TabsList aria-label="Filter by need">
                  <TabsTrigger value="all">All needs · {allRanked.length}</TabsTrigger>
                  {NUTRIENTS.map((n) => (
                    <TabsTrigger key={n} value={n}>
                      {needLabel(n)} · {sampled.filter((s) => s.needs.includes(n)).length}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <div className="relative w-full sm:w-60">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search fields or growers"
                  aria-label="Search fields or growers"
                  className="pl-9"
                />
              </div>
            </div>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>Field</TableHead>
                  <TableHead className="text-right">Acres</TableHead>
                  <TableHead className="text-right">pH</TableHead>
                  <TableHead className="text-right">P ppm</TableHead>
                  <TableHead className="text-right">K ppm</TableHead>
                  <TableHead>Needs</TableHead>
                  <TableHead className="w-40">Priority</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                      {q
                        ? `No field matches “${query}”.`
                        : `Nothing below target${filter !== 'all' ? ` for ${needLabel(filter).toLowerCase()}` : ''}.`}
                    </TableCell>
                  </TableRow>
                )}
                {shown.map((s) => {
                  const score = scoreOf(s)
                  return (
                    <TableRow key={s.field.id}>
                      <TableCell className="text-muted-foreground">{ranked.indexOf(s) + 1}</TableCell>
                      <TableCell>
                        <Link to={`/fields/${s.field.id}`} className="flex flex-col hover:text-brand">
                          <span className="font-semibold">{s.field.name}</span>
                          <span className="text-xs text-muted-foreground">{s.field.grower}</span>
                        </Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{s.field.acres}</TableCell>
                      {NUTRIENTS.map((n) => (
                        <TableCell key={n} className="text-right">
                          <Value m={s.nutrients[n].average} nutrient={n} />
                        </TableCell>
                      ))}
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          {s.needs.map((n) => (
                            <NeedBadge key={n} nutrient={n} />
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 flex-1 rounded-full bg-zinc-100">
                            <div
                              className="h-1.5 rounded-full bg-zinc-900"
                              style={{ width: `${Math.max(6, (score / topScore) * 100)}%` }}
                            />
                          </div>
                          <span className="w-8 text-xs tabular-nums text-zinc-600">{score.toFixed(2)}</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
            {(onTarget.length > 0 || unsampled > 0) && (
              <p className="border-t px-4 py-3 text-xs text-muted-foreground">
                {onTarget.length > 0 &&
                  `On target: ${onTarget.map((s) => `${s.field.name} (${s.field.grower}, ${s.field.acres} ac)`).join(', ')}. `}
                {unsampled > 0 &&
                  `${unsampled} field${unsampled > 1 ? 's have' : ' has'} no samples this season and ${unsampled > 1 ? 'are' : 'is'} not listed. `}
                Red values are below target; P and K converted from the lab's lb/A.
              </p>
            )}
          </Card>

          {lowSpots.length > 0 && (
            <Card className="overflow-hidden">
              <CardHeader className="p-4">
                <CardTitle className="text-[15px]">On target on average, but with low spots</CardTitle>
                <CardDescription>
                  These fields don't need a whole-field application, but some samples came back low. Worth a look before
                  spreading, especially with variable-rate equipment.
                </CardDescription>
              </CardHeader>
              <Table>
                <TableBody>
                  {lowSpots.map(({ summary: s, nutrient: n }) => (
                    <TableRow key={`${s.field.id}-${n}`}>
                      <TableCell>
                        <Link to={`/fields/${s.field.id}`} className="flex flex-col hover:text-brand">
                          <span className="font-semibold">{s.field.name}</span>
                          <span className="text-xs text-muted-foreground">{s.field.grower}</span>
                        </Link>
                      </TableCell>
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
        </div>

        <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5">
              <h2 className="text-[15px] font-semibold">
                Field map ·{' '}
                {round(
                  data.fields.reduce((sum, f) => sum + f.acres, 0),
                  0,
                )}{' '}
                ac
              </h2>
              <Link to="/map" className="flex items-center gap-1 text-[13px] font-medium text-brand hover:underline">
                Open full map <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <FieldMap fields={data.fields} summaries={summaries} legend={false} className="h-[340px]" />
            <div className="flex flex-wrap gap-3.5 px-4 py-3 text-xs text-zinc-600">
              <LegendSwatch color="bg-red-500">Far below</LegendSwatch>
              <LegendSwatch color="bg-amber-500">Below target</LegendSwatch>
              <LegendSwatch color="bg-green-500">On target</LegendSwatch>
            </div>
          </Card>

          <Card className="flex flex-col gap-2.5 p-4">
            <h2 className="text-[15px] font-semibold">How the order is decided</h2>
            <p className="text-[13px] leading-relaxed text-zinc-600">
              Each field is judged on the <strong>average</strong> of its samples this season. Shortfalls are measured
              against the size of each target range (pH 0.8, P 20 ppm, K 50 ppm) and added up, so a field far below
              target, or short on several things, comes first. Ties go to the bigger field.
            </p>
            <p className="text-[13px] leading-relaxed text-zinc-600">
              The lab reports P and K in lb/A; we convert at 2 lb/A = 1 ppm. “&lt;10” counts as 10 lb/A (5 ppm), so the
              real number may be lower still.
            </p>
            <p className="text-xs text-muted-foreground">Targets: pH 6.2–7.0 · P 30–50 ppm · K 120–170 ppm</p>
          </Card>
        </aside>
      </div>
    </>
  )
}

function LegendSwatch({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2.5 rounded-[3px] ${color}`} />
      {children}
    </span>
  )
}
