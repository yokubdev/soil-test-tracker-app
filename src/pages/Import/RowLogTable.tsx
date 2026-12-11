import { useState } from 'react';
import { Chip } from 'components/values';
import { Card } from 'components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'components/ui/table';
import { Tabs, TabsList, TabsTrigger } from 'components/ui/tabs';
import { type ImportSuccess, parsedRows, rowNeedsLook } from 'modules/import';
import { useFieldName } from 'store/app.store';
import { cn } from 'lib/utils';

type Filter = 'all' | 'attention' | 'clean';

const OUTCOME_TONE = { assigned: 'green', review: 'orange', skipped: 'gray' } as const;

/** Where every row of the file went, defaulting to the rows that need a look. */
export function RowLogTable({ outcome }: { outcome: ImportSuccess }) {
  const fieldName = useFieldName();
  const [filter, setFilter] = useState<Filter>('attention');
  const { rowLog } = outcome;
  const counts = {
    all: rowLog.length,
    attention: rowLog.filter(rowNeedsLook).length,
    clean: rowLog.filter((r) => !rowNeedsLook(r)).length,
  };
  const rows = rowLog.filter((r) => filter === 'all' || rowNeedsLook(r) === (filter === 'attention'));
  const parsed = parsedRows(outcome);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList aria-label="Filter rows">
            <TabsTrigger value="all">All · {counts.all}</TabsTrigger>
            <TabsTrigger value="attention">Needs a look · {counts.attention}</TabsTrigger>
            <TabsTrigger value="clean">Placed cleanly · {counts.clean}</TabsTrigger>
          </TabsList>
        </Tabs>
        <span className="text-[13px] text-muted-foreground">
          {rows.length} row{rows.length === 1 ? '' : 's'}
        </span>
      </div>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-16">Row</TableHead>
            <TableHead>Lab no.</TableHead>
            <TableHead>Sample</TableHead>
            <TableHead>Lab wrote</TableHead>
            <TableHead>Outcome</TableHead>
            <TableHead className="w-[40%]">Why</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const p = parsed.get(r.rowNumber);
            return (
              <TableRow key={r.rowNumber}>
                <TableCell className="tabular-nums text-muted-foreground">{r.rowNumber}</TableCell>
                <TableCell className="text-muted-foreground">{r.labNo || '—'}</TableCell>
                <TableCell className="font-semibold">{p?.sampleId || '—'}</TableCell>
                <TableCell className={cn(!p?.fieldLabel && 'text-zinc-400')}>{p?.fieldLabel || '(blank)'}</TableCell>
                <TableCell>
                  <Chip tone={OUTCOME_TONE[r.outcome]}>
                    {r.outcome === 'assigned' ? fieldName(r.fieldId) : r.outcome === 'review' ? 'Review' : 'Skipped'}
                  </Chip>
                </TableCell>
                <TableCell className="text-zinc-600">
                  {r.outcome === 'assigned' ? r.notes?.join(' ') || r.message : r.message}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Card>
  );
}
