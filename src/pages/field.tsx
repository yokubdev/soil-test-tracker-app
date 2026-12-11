import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Info } from 'lucide-react'
import { FieldMap } from '@/components/lazy-map'
import { PageHeader } from '@/components/layout'
import { SampleActions } from '@/components/sample-actions'
import { TrendChart } from '@/components/trend-chart'
import { NeedBadge, Value } from '@/components/values'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { samplesCsv } from '@/lib/domain/export'
import { formatUsDate } from '@/lib/domain/importer'
import { fieldTrend } from '@/lib/domain/summary'
import { downloadFile, fileSlug } from '@/lib/download'
import { needLabel, NUTRIENTS, targetText } from '@/lib/domain/targets'
import { LB_PER_ACRE_PER_PPM } from '@/lib/domain/units'
import { useFieldSummaries, useSeason } from '@/lib/season'
import { useData } from '@/lib/store'

export function FieldPage() {
  const { id } = useParams()
  const data = useData()
  const { season } = useSeason()
  const summary = useFieldSummaries().find((s) => s.field.id === id)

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
  const neighbours = data.fields.filter((f) => f.grower === field.grower)
  const trend = fieldTrend(data.samples.filter((s) => s.fieldId === field.id))

  return (
    <>
      <Link
        to="/fields"
        className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Fields
      </Link>
      <PageHeader
        title={
          <>
            {field.name} <span className="font-normal text-muted-foreground">· {field.grower}</span>
          </>
        }
      >
        <div className="flex items-center gap-1">
          {needs.map((n) => (
            <NeedBadge key={n} nutrient={n} />
          ))}
          <Button
            variant="outline"
            size="sm"
            className="ml-2"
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
        </div>
      </PageHeader>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Acres" value={field.acres} hint="Measured from the field boundary" />
          <Stat label={`Samples · ${season ?? '—'}`} value={samples.length} />
          {NUTRIENTS.map((n) => {
            const s = nutrients[n]
            return (
              <Card key={n}>
                <CardContent className="p-4">
                  <div className="text-xs text-muted-foreground">
                    {n === 'pH' ? 'pH' : `${n} ppm`} · target {targetText(n)}
                  </div>
                  <div className="mt-1 text-2xl">
                    <Value m={s.average} nutrient={n} />
                  </div>
                  {s.samplesWithValue > 1 && (
                    <div className="text-xs text-muted-foreground">
                      range <Value m={s.min} nutrient={n} />–<Value m={s.max} nutrient={n} />
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground">
                    {s.samplesWithValue === 0
                      ? 'No results'
                      : s.status === 'below'
                        ? `Needs ${needLabel(n).toLowerCase()} · ${s.samplesBelow} of ${s.samplesWithValue} samples low`
                        : `${s.samplesBelow} of ${s.samplesWithValue} samples low`}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
        <Card className="overflow-hidden">
          <FieldMap fields={neighbours} samples={samples} focusId={field.id} className="h-full min-h-[300px]" />
        </Card>
      </div>

      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="mb-3 flex items-baseline justify-between gap-4">
            <h2 className="font-semibold">Over the years</h2>
            <span className="text-xs text-muted-foreground">
              {trend.length < 2
                ? 'Only one season so far. Import another year to see the trend.'
                : `Field average per season · shaded band is the target`}
            </span>
          </div>
          <div className="grid gap-6 sm:grid-cols-3">
            {NUTRIENTS.map((n) => (
              <TrendChart key={n} points={trend} nutrient={n} />
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Sample</TableHead>
              <TableHead>Lab No</TableHead>
              <TableHead>Sampled</TableHead>
              <TableHead className="text-right">pH</TableHead>
              <TableHead className="text-right">Buffer pH</TableHead>
              <TableHead className="text-right">OM %</TableHead>
              <TableHead className="text-right">P ppm</TableHead>
              <TableHead className="text-right">K ppm</TableHead>
              <TableHead className="text-right">CEC</TableHead>
              <TableHead />
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.length === 0 && (
              <TableRow>
                <TableCell colSpan={11} className="py-8 text-center text-muted-foreground">
                  No samples on this field for {season ?? 'this season'}.
                </TableCell>
              </TableRow>
            )}
            {sorted.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-medium">{s.sampleId || '—'}</TableCell>
                <TableCell className="text-muted-foreground">{s.labNo}</TableCell>
                <TableCell>{s.dateSampled ? formatUsDate(s.dateSampled) : '—'}</TableCell>
                <TableCell className="text-right">
                  <Value m={s.results.pH} nutrient="pH" />
                </TableCell>
                <TableCell className="text-right">
                  <Value m={s.results.bufferPH} digits={2} />
                </TableCell>
                <TableCell className="text-right">
                  <Value m={s.results.omPct} />
                </TableCell>
                <TableCell className="text-right" title={lbA(s.results.pPpm?.value)}>
                  <Value m={s.results.pPpm} nutrient="P" />
                </TableCell>
                <TableCell className="text-right" title={lbA(s.results.kPpm?.value)}>
                  <Value m={s.results.kPpm} nutrient="K" />
                </TableCell>
                <TableCell className="text-right">
                  <Value m={s.results.cec} />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    {s.assignment === 'manual' && <Badge variant="secondary">placed by hand</Badge>}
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
                  </div>
                </TableCell>
                <TableCell>
                  <SampleActions sample={s} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
      <p className="mt-3 text-xs text-muted-foreground">
        Red values are below target. P and K converted from the lab's lb/A at {LB_PER_ACRE_PER_PPM} lb/A = 1 ppm; hover
        a value to see the original.
      </p>
    </>
  )
}

function lbA(ppm: number | undefined) {
  return ppm == null ? undefined : `${ppm * LB_PER_ACRE_PER_PPM} lb/A as reported`
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl tabular-nums">{value}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}
