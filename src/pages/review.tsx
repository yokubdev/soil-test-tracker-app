import { useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { DistanceWarning } from '@/components/distance-warning'
import { FieldSelect } from '@/components/field-select'
import { PageHeader } from '@/components/layout'
import { Value } from '@/components/values'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { ReviewItem, ReviewReason } from '@/lib/domain/types'
import { useData, useDispatch, useFieldName } from '@/lib/store'

const REASON_LABEL: Record<ReviewReason, string> = {
  'no-location': 'No GPS point',
  'outside-fields': 'Outside all fields',
  'ambiguous-location': 'On a boundary line',
  'duplicate-lab-no': 'Duplicate lab number',
  'changed-resend': 'Lab sent new values',
  'field-removed': 'Field no longer exists',
  superseded: 'Replaced by newer report',
  unreadable: "Couldn't read",
  'no-results': 'No results',
}

export function ReviewPage() {
  const data = useData()
  const [tab, setTab] = useState<'open' | 'dismissed'>('open')
  const items = data.review.filter((r) => r.status === tab).sort((a, b) => a.rowNumber - b.rowNumber)
  const fileName = (importId: string) => data.imports.find((i) => i.id === importId)?.fileName ?? 'an earlier import'

  return (
    <>
      <PageHeader title="To review">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="open">Open ({data.review.filter((r) => r.status === 'open').length})</TabsTrigger>
            <TabsTrigger value="dismissed">
              Dismissed ({data.review.filter((r) => r.status === 'dismissed').length})
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </PageHeader>
      <p className="-mt-3 mb-6 max-w-2xl text-sm text-muted-foreground">
        Rows from the lab file that we couldn't put on a field with confidence. Place each one on the right field, or
        dismiss it. Dismissed rows stay here so nothing is lost.
      </p>
      {items.length === 0 && (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            {tab === 'open' ? 'Nothing to review.' : 'Nothing dismissed.'}
          </CardContent>
        </Card>
      )}
      <div className="space-y-3">
        {items.map((item) => (
          <ReviewCard key={item.id} item={item} source={fileName(item.importId)} />
        ))}
      </div>
    </>
  )
}

function ReviewCard({ item, source }: { item: ReviewItem; source: string }) {
  const dispatch = useDispatch()
  const fieldName = useFieldName()
  const [target, setTarget] = useState(item.suggestedFieldId ?? undefined)
  const d = item.draft

  const assign = () => {
    if (!target) return
    dispatch({
      type: 'assign',
      reviewId: item.id,
      fieldId: target,
      detail: `Placed on ${fieldName(target)} from the review list (${REASON_LABEL[item.reason].toLowerCase()}).`,
    })
    toast.success(`${d?.sampleId || d?.labNo} placed on ${fieldName(target)}`)
  }

  return (
    <Card>
      <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_auto]">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-900">
              {REASON_LABEL[item.reason]}
            </Badge>
            <span className="font-medium">{d?.sampleId || d?.labNo || 'Unnamed row'}</span>
            <span className="text-muted-foreground">
              Lab No {d?.labNo || '—'} · row {item.rowNumber} of {source}
            </span>
          </div>
          <p className="text-sm">{item.message}</p>
          {d && (
            <div className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
              <span>
                Lab says: {d.growerLabel || '—'} / {d.fieldLabel || '—'}
              </span>
              <span>
                pH <Value m={d.results.pH} nutrient="pH" />
              </span>
              <span>
                P <Value m={d.results.pPpm} nutrient="P" /> ppm
              </span>
              <span>
                K <Value m={d.results.kPpm} nutrient="K" /> ppm
              </span>
              {d.lat != null && (
                <span>
                  GPS {d.lat}, {d.lng}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-start gap-2 md:justify-end">
          {item.status === 'open' ? (
            <>
              {d && (
                <>
                  <FieldSelect value={target} onChange={setTarget} className="h-9 w-48" />
                  <Button onClick={assign} disabled={!target}>
                    Place on field
                  </Button>
                </>
              )}
              <Button variant="ghost" onClick={() => dispatch({ type: 'dismiss', reviewId: item.id })}>
                {item.reason === 'superseded' ? 'Keep newer report' : 'Dismiss'}
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={() => dispatch({ type: 'reopen', reviewId: item.id })}>
              Reopen
            </Button>
          )}
        </div>
        {d && item.status === 'open' && (
          <div className="md:col-span-2">
            <DistanceWarning fieldId={target} point={d} />
          </div>
        )}
        {item.suggestedFieldId && item.status === 'open' && (
          <p className="text-xs text-muted-foreground md:col-span-2">
            Suggested:{' '}
            <Link to={`/fields/${item.suggestedFieldId}`} className="underline">
              {fieldName(item.suggestedFieldId)}
            </Link>
          </p>
        )}
      </CardContent>
    </Card>
  )
}
