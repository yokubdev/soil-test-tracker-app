import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { DistanceWarning, FieldSelect } from 'components/samples';
import { FieldMap } from 'components/map/LazyFieldMap';
import { Value } from 'components/values';
import { Button } from 'components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'components/ui/table';
import { withinDegrees } from 'modules/fields';
import { formatUsDate } from 'modules/import';
import type { ReviewItem } from 'types';
import { useData, useDispatch, useFieldName } from 'store/app.store';
import { cn } from 'lib/utils';
import { REASON } from './reasons';

export function ReviewDetail({ item }: { item: ReviewItem }) {
  const data = useData();
  const dispatch = useDispatch();
  const fieldName = useFieldName();
  const [other, setOther] = useState<string | undefined>(undefined);
  const d = item.draft;
  const suggested = item.suggestedFieldId;
  const target = other ?? suggested ?? undefined;
  const source = data.imports.find((i) => i.id === item.importId)?.fileName ?? 'an earlier import';
  const hasPoint = d?.lat != null && d?.lng != null && !(d.lat === 0 && d.lng === 0);
  // Only draw fields near the point, so the map is zoomed in enough to see it against the boundaries.
  const near = hasPoint ? data.fields.filter((f) => withinDegrees(f, d!.lat!, d!.lng!, 0.006)) : [];
  const nearby = near.length ? near : data.fields;

  const assign = (fieldId: string) => {
    dispatch({
      type: 'assign',
      reviewId: item.id,
      fieldId,
      detail: `Placed on ${fieldName(fieldId)} from the review list (${REASON[item.reason].label.toLowerCase()}).`,
    });
    toast.success(`${d?.sampleId || d?.labNo} placed on ${fieldName(fieldId)}`);
  };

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
  );
}
