import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, X } from 'lucide-react'
import { BoundaryUpload } from '@/components/boundary-upload'
import { PageHeader } from '@/components/layout'
import { FieldMap } from '@/components/lazy-map'
import type { ColorBy } from '@/components/field-map'
import { Chip, Value, type Tone } from '@/components/values'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { needsAttention, resultFor, severityOf, type FieldSummary, type Severity } from '@/lib/domain/summary'
import { NUTRIENTS, statusOf, targetText } from '@/lib/domain/targets'
import { round } from '@/lib/domain/units'
import { useFieldSummaries, useSeason } from '@/lib/season'
import { useData } from '@/lib/store'
import { cn } from '@/lib/utils'

const SEVERITY_ORDER: Record<Severity, number> = { urgent: 0, below: 1, unsampled: 2, ok: 3 }
const SEVERITY_BAR: Record<Severity, string> = {
  urgent: 'bg-red-500',
  below: 'bg-amber-500',
  ok: 'bg-green-500',
  unsampled: 'bg-zinc-400',
}
const SEVERITY_TONE: Record<Severity, Tone> = { urgent: 'red', below: 'amber', ok: 'green', unsampled: 'gray' }

const NUTRIENT_NAME = { pH: 'pH', P: 'phosphorus', K: 'potash' } as const

const COLOR_BY: { value: ColorBy; label: string }[] = [
  { value: 'needs', label: 'Needs' },
  { value: 'pH', label: 'pH' },
  { value: 'P', label: 'Phosphorus' },
  { value: 'K', label: 'Potash' },
  { value: 'acres', label: 'Acres' },
]

export function MapPage() {
  const data = useData()
  const summaries = useFieldSummaries()
  const { season } = useSeason()
  const [colorBy, setColorBy] = useState<ColorBy>('needs')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [query, setQuery] = useState('')

  const ranked = useMemo(() => needsAttention(summaries.filter((s) => s.samples.length > 0)), [summaries])
  const sorted = useMemo(
    () =>
      [...summaries].sort(
        (a, b) =>
          SEVERITY_ORDER[severityOf(a)] - SEVERITY_ORDER[severityOf(b)] ||
          b.score - a.score ||
          b.field.acres - a.field.acres,
      ),
    [summaries],
  )
  const q = query.trim().toLowerCase()
  const listed = q ? sorted.filter((s) => `${s.field.name} ${s.field.grower}`.toLowerCase().includes(q)) : sorted
  const acresBy = (sev: Severity) =>
    round(
      summaries.filter((s) => severityOf(s) === sev).reduce((sum, s) => sum + s.field.acres, 0),
      1,
    )
  const total = round(
    summaries.reduce((sum, s) => sum + s.field.acres, 0),
    1,
  )
  const maxAcres = Math.max(1, ...summaries.map((s) => s.field.acres))
  const growers = new Set(data.fields.map((f) => f.grower)).size
  const selected = summaries.find((s) => s.field.id === selectedId) ?? null

  if (data.fields.length === 0) {
    return (
      <>
        <PageHeader title="Field map" />
        <Card className="p-6 text-muted-foreground">No field boundaries loaded.</Card>
      </>
    )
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
        <Card className="flex max-w-[320px] flex-[1_1_290px] flex-col gap-3.5 self-start p-4">
          <section aria-label="Acres by need" className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-muted-foreground">Total mapped</span>
              <span className="text-2xl font-bold tabular-nums">
                {total.toFixed(1)} <span className="text-sm font-medium text-muted-foreground">ac</span>
              </span>
            </div>
            <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full">
              {(['urgent', 'below', 'unsampled', 'ok'] as Severity[]).map((sev) =>
                acresBy(sev) > 0 ? (
                  <div key={sev} className={SEVERITY_BAR[sev]} style={{ width: `${(acresBy(sev) / total) * 100}%` }} />
                ) : null,
              )}
            </div>
            <div className="flex flex-wrap justify-between gap-x-2 text-xs text-zinc-600">
              <span>
                <b className="text-red-700">{acresBy('urgent')}</b> ac urgent
              </span>
              <span>
                <b className="text-amber-700">{acresBy('below')}</b> ac attention
              </span>
              <span>
                <b className="text-green-700">{acresBy('ok')}</b> ac ok
              </span>
            </div>
          </section>
          <div className="h-px bg-border" />
          <span className="text-[13px] font-semibold">Fields</span>
          <ul className="flex flex-col gap-1">
            {listed.map((s) => {
              const sev = severityOf(s)
              const isSelected = s.field.id === selectedId
              return (
                <li key={s.field.id}>
                  <button
                    onClick={() => setSelectedId(isSelected ? null : s.field.id)}
                    aria-pressed={isSelected}
                    className={cn(
                      'flex w-full flex-col gap-2 rounded-lg p-3 text-left hover:bg-zinc-50',
                      isSelected && 'bg-zinc-100 outline outline-1 outline-zinc-300 hover:bg-zinc-100',
                    )}
                  >
                    <span className="flex w-full items-center gap-2.5">
                      <span className={`size-2.5 shrink-0 rounded-[3px] ${SEVERITY_BAR[sev]}`} />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="text-sm font-semibold">{s.field.name}</span>
                        <span className="text-xs text-muted-foreground">{s.field.grower}</span>
                      </span>
                      <span className="text-[15px] font-bold tabular-nums">
                        {s.field.acres.toFixed(1)}
                        <span className="text-xs font-medium text-muted-foreground"> ac</span>
                      </span>
                    </span>
                    <span className="flex w-full items-center gap-2">
                      <span className="h-1 flex-1 rounded-full bg-zinc-200">
                        <span
                          className={`block h-1 rounded-full ${SEVERITY_BAR[sev]}`}
                          style={{ width: `${(s.field.acres / maxAcres) * 100}%` }}
                        />
                      </span>
                      <Chip tone={SEVERITY_TONE[sev]} className="text-[11px]">
                        {statusText(s)}
                      </Chip>
                    </span>
                  </button>
                </li>
              )
            })}
            {listed.length === 0 && <li className="p-3 text-sm text-muted-foreground">No field matches.</li>}
          </ul>
        </Card>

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
  )
}

function statusText(s: FieldSummary): string {
  if (s.samples.length === 0) return 'No samples'
  if (s.needs.length === 0) return 'On target'
  return s.needs.map((n) => (n === 'pH' ? 'Needs lime' : `Low ${n}`)).join(' · ')
}

function FieldCard({ summary: s, rank, onClose }: { summary: FieldSummary; rank: number; onClose: () => void }) {
  const below = s.needs.length
  const lowSamples = s.samples.filter((x) => s.needs.some((n) => statusOf(resultFor(x, n), n) === 'below')).length
  return (
    <section
      aria-label={`${s.field.name} details`}
      className="absolute right-[60px] top-3.5 z-[1000] w-[270px] overflow-hidden rounded-lg bg-card shadow-xl"
    >
      <div className="flex flex-col gap-0.5 px-4 pb-2.5 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[15px] font-semibold">{s.field.name}</span>
          <div className="flex items-center gap-1">
            {rank > 0 && (
              <Chip tone="red" className="text-[11px]">
                #{rank} priority
              </Chip>
            )}
            <Button variant="ghost" size="icon" className="size-7" onClick={onClose} aria-label="Close">
              <X />
            </Button>
          </div>
        </div>
        <span className="text-xs text-muted-foreground">
          {s.field.grower} · {s.samples.length} samples
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-px border-y bg-border">
        <Stat label="Area">{s.field.acres} ac</Stat>
        {NUTRIENTS.map((n) => (
          <Stat key={n} label={n === 'pH' ? `pH (target ${targetText(n)})` : `${n} (target ${targetText(n)})`}>
            <Value m={s.nutrients[n].average} nutrient={n} />
            {n !== 'pH' && s.nutrients[n].average && <span className="text-sm font-semibold"> ppm</span>}
          </Stat>
        ))}
      </dl>
      <div className="flex flex-col gap-2 px-4 py-2.5">
        <span className="text-xs text-zinc-600">
          {below === 0
            ? s.samples.length === 0
              ? 'No samples this season.'
              : 'On target on average this season.'
            : `Below target on ${s.needs.map((n) => NUTRIENT_NAME[n]).join(' and ')} across ${s.field.acres} ac. ${lowSamples} of ${s.samples.length} samples are low.`}
        </span>
        <Button asChild size="sm">
          <Link to={`/fields/${s.field.id}`}>Open field page</Link>
        </Button>
      </div>
    </section>
  )
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col bg-card px-4 py-2.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="text-lg font-bold">{children}</dd>
    </div>
  )
}
