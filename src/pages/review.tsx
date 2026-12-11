import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { DistanceWarning } from '@/components/distance-warning'
import { FieldSelect } from '@/components/field-select'
import { PageHeader } from '@/components/layout'
import { FieldMap } from '@/components/lazy-map'
import { Chip, Value, type Tone } from '@/components/values'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatUsDate } from '@/lib/domain/importer'
import type { Field, ReviewItem, ReviewReason } from '@/lib/domain/types'
import { useSeason } from '@/lib/season'
import { useData, useDispatch, useFieldName } from '@/lib/store'
import { cn } from '@/lib/utils'

const REASON: Record<ReviewReason, { label: string; tone: Tone }> = {
  'no-location': { label: 'No usable GPS', tone: 'red' },
  'outside-fields': { label: 'GPS outside all fields', tone: 'orange' },
  'ambiguous-location': { label: 'On a boundary line', tone: 'orange' },
  'duplicate-lab-no': { label: 'Duplicate lab number', tone: 'gray' },
  'changed-resend': { label: 'Lab sent new values', tone: 'orange' },
  'field-removed': { label: 'Field no longer exists', tone: 'red' },
  superseded: { label: 'Replaced by a newer report', tone: 'gray' },
  unreadable: { label: "Couldn't read", tone: 'red' },
  'no-results': { label: 'No results', tone: 'red' },
}

export function ReviewPage() {
  const data = useData()
  const { season } = useSeason()
  const [tab, setTab] = useState<'open' | 'dismissed'>('open')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const items = data.review.filter((r) => r.status === tab).sort((a, b) => a.rowNumber - b.rowNumber)
  const selected = items.find((i) => i.id === selectedId) ?? items[0] ?? null
  const counts = {
    open: data.review.filter((r) => r.status === 'open').length,
    dismissed: data.review.filter((r) => r.status === 'dismissed').length,
  }
  const last = data.imports[0]
  const list = useRef<HTMLDivElement>(null)

  const move = (step: number) => {
    if (!selected) return
    const next = items[items.indexOf(selected) + step]
    if (next) {
      setSelectedId(next.id)
      list.current?.querySelector<HTMLElement>(`[data-id="${next.id}"]`)?.focus()
    }
  }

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
              const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
              if (step) {
                e.preventDefault()
                move(step)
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
          {selected && <Detail key={selected.id} item={selected} />}
        </div>
      )}
    </>
  )
}

function RowCard({ item, selected, onSelect }: { item: ReviewItem; selected: boolean; onSelect: () => void }) {
  const d = item.draft
  const reason = REASON[item.reason]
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
  )
}

function Detail({ item }: { item: ReviewItem }) {
  const data = useData()
  const dispatch = useDispatch()
  const fieldName = useFieldName()
  const [other, setOther] = useState<string | undefined>(undefined)
  const d = item.draft
  const suggested = item.suggestedFieldId
  const target = other ?? suggested ?? undefined
  const source = data.imports.find((i) => i.id === item.importId)?.fileName ?? 'an earlier import'
  const hasPoint = d?.lat != null && d?.lng != null && !(d.lat === 0 && d.lng === 0)
  // Only draw fields near the point, so the map is zoomed in enough to see it against the boundaries.
  const near = hasPoint ? data.fields.filter((f) => withinDegrees(f, d!.lat!, d!.lng!, 0.006)) : []
  const nearby = near.length ? near : data.fields

  const assign = (fieldId: string) => {
    dispatch({
      type: 'assign',
      reviewId: item.id,
      fieldId,
      detail: `Placed on ${fieldName(fieldId)} from the review list (${REASON[item.reason].label.toLowerCase()}).`,
    })
    toast.success(`${d?.sampleId || d?.labNo} placed on ${fieldName(fieldId)}`)
  }

  return (
    <section aria-label="Selected row" className="min-w-0 flex-[999_1_520px] overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-col gap-1 border-b px-5 py-[18px]">
        <span className="text-xs text-muted-foreground">
          {d?.dateSampled && `Sampled ${formatUsDate(d.dateSampled)} · `}
          {d?.reportDate && `reported ${formatUsDate(d.reportDate)} · `}
          row {item.rowNumber} of {source}
        </span>
        <h2 className="text-xl font-semibold">{d?.sampleId || d?.labNo || `Row ${item.rowNumber}`}</h2>
      </div>
      <div className="flex flex-wrap">
        {hasPoint && (
          <div className="min-w-0 flex-[1_1_300px]">
            <FieldMap
              fields={nearby}
              labels={false}
              legend={false}
              selectedId={target}
              onSelect={(id) => setOther(id)}
              point={{ lat: d!.lat!, lng: d!.lng!, label: d!.sampleId || d!.labNo }}
              className="h-[300px]"
            />
          </div>
        )}
        <div className={cn('flex min-w-0 flex-[1_1_240px] flex-col gap-3.5 px-5 py-[18px]', hasPoint && 'border-l')}>
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted-foreground">Why it's here</span>
            <p className="text-sm leading-relaxed">{item.message}</p>
            {d && (
              <span className="text-xs text-muted-foreground">
                Lab wrote: {d.growerLabel || '—'} / {d.fieldLabel || '—'}
              </span>
            )}
          </div>
          {d && (
            <div className="overflow-hidden rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>pH</TableHead>
                    <TableHead>P</TableHead>
                    <TableHead>K</TableHead>
                    <TableHead>CEC</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  <TableRow className="hover:bg-transparent">
                    <TableCell>
                      <Value m={d.results.pH} nutrient="pH" />
                    </TableCell>
                    <TableCell>
                      <Value m={d.results.pPpm} nutrient="P" /> ppm
                    </TableCell>
                    <TableCell>
                      <Value m={d.results.kPpm} nutrient="K" /> ppm
                    </TableCell>
                    <TableCell>
                      <Value m={d.results.cec} />
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
          {d && target && item.status === 'open' && <DistanceWarning fieldId={target} point={d} />}
          {suggested && (
            <span className="text-xs text-muted-foreground">
              Suggested field:{' '}
              <Link to={`/fields/${suggested}`} className="underline">
                {fieldName(suggested)}
              </Link>
            </span>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2.5 border-t bg-zinc-50 px-5 py-4">
        {item.status === 'open' ? (
          <>
            {d && target && (
              <Button className="bg-brand hover:bg-brand/90" onClick={() => assign(target)}>
                Place on {fieldName(target)}
              </Button>
            )}
            {d && (
              <>
                {target && <span className="text-[13px] text-muted-foreground">or</span>}
                <FieldSelect
                  value={other}
                  onChange={setOther}
                  className="h-9 w-52 bg-card"
                  placeholder={target ? 'Choose another field…' : 'Choose a field…'}
                />
              </>
            )}
            <Button
              variant="outline"
              className="ml-auto"
              onClick={() => dispatch({ type: 'dismiss', reviewId: item.id })}
            >
              {item.reason === 'superseded' ? 'Keep newer report' : 'Set aside'}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={() => dispatch({ type: 'reopen', reviewId: item.id })}>
            Reopen
          </Button>
        )}
      </div>
    </section>
  )
}

/** Rough "is any corner of this field within ~500 m" check; good enough to pick what to show on a small map. */
function withinDegrees(f: Field, lat: number, lng: number, deg: number): boolean {
  const rings = f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.coordinates.map((p) => p[0])
  return rings.some((ring) => ring.some(([x, y]) => Math.abs(y - lat) < deg && Math.abs(x - lng) < deg * 1.3))
}
