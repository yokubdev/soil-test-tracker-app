import { Link, useParams } from 'react-router-dom'
import { Download, Info, TriangleAlert } from 'lucide-react'
import { PageHeader } from '@/components/layout'
import { FieldMap } from '@/components/lazy-map'
import { SampleActions } from '@/components/sample-actions'
import { TrendChart } from '@/components/trend-chart'
import { Chip, Value } from '@/components/values'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { samplesCsv } from '@/lib/domain/export'
import { fieldTrend, needsAttention, type NutrientSummary } from '@/lib/domain/summary'
import { NUTRIENTS, TARGETS, targetText } from '@/lib/domain/targets'
import type { Nutrient, Sample } from '@/lib/domain/types'
import { formatMeasured, LB_PER_ACRE_PER_PPM, round } from '@/lib/domain/units'
import { downloadFile, fileSlug } from '@/lib/download'
import { useFieldSummaries, useSeason } from '@/lib/season'
import { useData } from '@/lib/store'
import { cn } from '@/lib/utils'

const NAME: Record<Nutrient, string> = { pH: 'pH', P: 'Phosphorus', K: 'Potash' }

export function FieldPage() {
  const { id } = useParams()
  const data = useData()
  const { season } = useSeason()
  const summaries = useFieldSummaries()
  const summary = summaries.find((s) => s.field.id === id)

  if (!summary) {
    return (
      <p className="text-muted-foreground">
        That field doesn't exist.{' '}
        <Link to="/fields" className="underline">
          Back to fields
        </Link>
      </p>
    )
  }

  const { field, samples, nutrients, needs } = summary
  const sorted = [...samples].sort((a, b) => (a.sampleId || a.labNo).localeCompare(b.sampleId || b.labNo))
  const rank = needsAttention(summaries.filter((s) => s.samples.length > 0)).indexOf(summary) + 1
  const trend = fieldTrend(data.samples.filter((s) => s.fieldId === field.id))
  const dates = [...new Set(samples.map((s) => s.dateSampled).filter(Boolean))].sort() as string[]
  const labNames = [...new Set(samples.map((s) => s.fieldLabel.trim()).filter((l) => l && l !== field.name))]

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
            <span className="text-sm font-semibold">{bannerTitle(needs, nutrients)}</span>
            <span className="text-[13px]">{bannerBody(needs, nutrients)}</span>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {NUTRIENTS.map((n) => (
          <Gauge key={n} nutrient={n} s={nutrients[n]} />
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-6">
        <Card className="min-w-0 flex-[999_1_560px] overflow-hidden">
          <div className="flex flex-col gap-0.5 p-4">
            <h2 className="text-[15px] font-semibold">Samples · {season ?? '—'}</h2>
            <span className="text-[13px] text-muted-foreground">
              P and K in ppm. Use the ••• menu to edit, move or delete a sample.
            </span>
          </div>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Sample</TableHead>
                <TableHead>Lab no.</TableHead>
                <TableHead className="text-right">pH</TableHead>
                <TableHead className="text-right">P</TableHead>
                <TableHead className="text-right">K</TableHead>
                <TableHead className="text-right">CEC</TableHead>
                <TableHead>Placed by</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                    No samples on this field for {season ?? 'this season'}.
                  </TableCell>
                </TableRow>
              )}
              {sorted.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-semibold">{s.sampleId || '—'}</TableCell>
                  <TableCell className="text-muted-foreground">{s.labNo}</TableCell>
                  <TableCell className="text-right">
                    <Value m={s.results.pH} nutrient="pH" />
                  </TableCell>
                  <TableCell className="text-right" title={lbA(s, 'pPpm')}>
                    <ResultOrMissing s={s} nutrient="P" />
                  </TableCell>
                  <TableCell className="text-right" title={lbA(s, 'kPpm')}>
                    <ResultOrMissing s={s} nutrient="K" />
                  </TableCell>
                  <TableCell className="text-right">
                    <Value m={s.results.cec} />
                  </TableCell>
                  <TableCell>
                    <span className="flex items-center gap-1.5 text-xs text-zinc-600">
                      {s.assignment === 'manual' ? 'Placed by hand' : 'GPS inside field'}
                      {s.notes.length > 0 && (
                        <Tooltip>
                          <TooltipTrigger aria-label="Notes">
                            <Info className="size-4 text-amber-600" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            {s.notes.map((n) => (
                              <p key={n}>{n}</p>
                            ))}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <SampleActions sample={s} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="border-t px-4 py-3 text-xs text-muted-foreground">
            {labNames.length > 0 &&
              `The lab wrote this field as ${labNames.map((l) => `“${l}”`).join(' and ')}. Samples were matched by GPS, not by name. `}
            P and K converted from the lab's lb/A at {LB_PER_ACRE_PER_PPM} lb/A = 1 ppm; hover a value to see the
            original.
          </p>
        </Card>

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
  )
}

function Gauge({ nutrient: n, s }: { nutrient: Nutrient; s: NutrientSummary }) {
  const t = TARGETS[n]
  const span = t.max - t.min
  const lo = Math.max(0, t.min - 1.5 * span)
  const hi = t.max + span
  const pct = (v: number) => Math.min(98, Math.max(2, ((v - lo) / (hi - lo)) * 100))
  const digits = n === 'pH' ? 1 : 0
  const below = s.status === 'below'
  const chip =
    s.status === 'unknown' ? (
      <Chip tone="gray">No results</Chip>
    ) : below ? (
      <Chip tone="red">
        {round(t.min - s.average!.value, digits)} {n === 'pH' ? 'below' : 'ppm short'}
      </Chip>
    ) : s.status === 'above' ? (
      <Chip tone="gray">Above range</Chip>
    ) : (
      <Chip tone="green">On target</Chip>
    )
  const allCensored = s.samplesWithValue > 0 && s.min?.qualifier === '<' && s.max?.qualifier === '<'
  const detail =
    s.samplesWithValue === 0
      ? 'No results this season'
      : allCensored
        ? `${n === 'pH' ? '' : 'ppm '}avg · all ${s.samplesWithValue} below detection`
        : s.samplesWithValue > 1 && s.min && s.max && s.min.value !== s.max.value
          ? `${n === 'pH' ? '' : 'ppm '}avg · range ${formatMeasured(s.min, digits)}–${formatMeasured(s.max, digits)}`
          : `${n === 'pH' ? '' : 'ppm '}avg · ${s.samplesWithValue} sample${s.samplesWithValue > 1 ? 's' : ''}`

  return (
    <Card className={cn('flex flex-col gap-3 p-[18px]', below && 'border-red-200 ring-[3px] ring-red-50')}>
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{NAME[n]}</span>
        {chip}
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className={cn('text-[30px] font-bold leading-none', below && 'text-red-700')}>
          {s.average ? formatMeasured(s.average, digits) : '—'}
        </span>
        <span className="text-[13px] text-muted-foreground">{detail}</span>
      </div>
      <div
        className="relative h-2 rounded"
        style={{
          background: `linear-gradient(90deg, #fee2e2 0 ${pct(t.min)}%, #dcfce7 ${pct(t.min)}% ${pct(t.max)}%, #f4f4f5 ${pct(t.max)}% 100%)`,
        }}
        aria-hidden
      >
        {s.average && (
          <span
            className={cn('absolute -top-1 h-4 w-1 -translate-x-1/2 rounded-sm', below ? 'bg-red-700' : 'bg-zinc-900')}
            style={{ left: `${pct(s.average.value)}%` }}
          />
        )}
      </div>
      <div className="flex justify-between text-[11px] text-zinc-400">
        <span>{round(lo, digits)}</span>
        <span>target {targetText(n)}</span>
        <span>{round(hi, digits)}</span>
      </div>
    </Card>
  )
}

function ResultOrMissing({ s, nutrient }: { s: Sample; nutrient: 'P' | 'K' }) {
  const m = nutrient === 'P' ? s.results.pPpm : s.results.kPpm
  if (m) return <Value m={m} nutrient={nutrient} />
  return (
    <span title="Not reported by the lab" className="rounded bg-zinc-100 px-1.5 py-px text-xs text-muted-foreground">
      missing
    </span>
  )
}

function Activity({ samples }: { samples: Sample[] }) {
  const imports = new Map<string, { at: string; count: number; file: string }>()
  const other: { at: string; text: string }[] = []
  for (const s of samples) {
    for (const h of s.history) {
      if (h.action === 'imported') {
        const file = /from (.+?), row/.exec(h.detail)?.[1] ?? 'lab file'
        const e = imports.get(file) ?? { at: h.at, count: 0, file }
        e.count++
        imports.set(file, e)
      } else {
        other.push({ at: h.at, text: `${s.sampleId || s.labNo} ${h.action}: ${h.detail}` })
      }
    }
  }
  const items = [
    ...[...imports.values()].map((e) => ({
      at: e.at,
      text: `${e.count} sample${e.count > 1 ? 's' : ''} imported`,
      sub: e.file,
      tone: 'bg-brand',
    })),
    ...other.map((o) => ({ at: o.at, text: o.text, sub: '', tone: 'bg-zinc-400' })),
  ]
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6)
  if (items.length === 0) return null
  return (
    <Card className="flex flex-col gap-2.5 p-4">
      <h2 className="text-[15px] font-semibold">Activity</h2>
      <ul className="flex flex-col gap-2.5 text-[13px]">
        {items.map((i, k) => (
          <li key={k} className="flex gap-2.5">
            <span className={`mt-1.5 size-2 shrink-0 rounded-full ${i.tone}`} />
            <span className="flex flex-col">
              <span>{i.text}</span>
              <span className="text-xs text-muted-foreground">
                {new Date(i.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                {i.sub && ` · ${i.sub}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function bannerTitle(needs: Nutrient[], nutrients: Record<Nutrient, NutrientSummary>): string {
  const names = needs.map((n) => (n === 'pH' ? 'pH' : NAME[n].toLowerCase()))
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  const whole = needs.every((n) => nutrients[n].samplesBelow === nutrients[n].samplesWithValue)
  return `${capitalize(list)} ${needs.length > 1 ? 'are' : 'is'} below target${whole ? ' across the whole field' : ''}`
}

function bannerBody(needs: Nutrient[], nutrients: Record<Nutrient, NutrientSummary>): string {
  const sentences = needs.map((n) => {
    const s = nutrients[n]
    if (s.max?.qualifier === '<')
      return `Every ${n} result came back under the lab's detection limit (${formatMeasured(s.max, 0)} ppm).`
    return `${s.samplesBelow} of ${s.samplesWithValue} ${n} results are low, the lowest ${formatMeasured(s.min, n === 'pH' ? 1 : 0)}.`
  })
  const fine = NUTRIENTS.filter((n) => !needs.includes(n) && nutrients[n].status === 'within')
  if (fine.length) {
    const names = fine.map((n) => (n === 'pH' ? 'pH' : NAME[n].toLowerCase())).join(' and ')
    sentences.push(`${capitalize(names)} ${fine.length > 1 ? 'are' : 'is'} on target.`)
  }
  return sentences.join(' ')
}

// "pH" keeps its lower-case p at the start of a sentence.
const capitalize = (s: string) => (s.startsWith('pH') ? s : s.charAt(0).toUpperCase() + s.slice(1))

const DATE = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })

function dateRange(dates: string[]): string {
  const f = (d: string) => DATE.format(new Date(`${d}T00:00:00Z`))
  return dates.length === 1 || dates[0] === dates.at(-1) ? `on ${f(dates[0])}` : `${f(dates[0])} – ${f(dates.at(-1)!)}`
}

function lbA(s: Sample, key: 'pPpm' | 'kPpm') {
  const raw = s.raw[key === 'pPpm' ? 'P (lb/A)' : 'K (lb/A)']
  const ppm = s.results[key]?.value
  return raw ? `${raw} lb/A as reported` : ppm == null ? undefined : `${ppm * LB_PER_ACRE_PER_PPM} lb/A`
}
