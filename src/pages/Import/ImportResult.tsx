import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from 'components/ui/alert';
import { Button } from 'components/ui/button';
import type { ImportSuccess } from 'modules/import';
import { cn } from 'lib/utils';
import { RowLogTable } from './RowLogTable';

interface Props {
  outcome: ImportSuccess;
  /** "check" is the preview before saving, "done" is the summary after. */
  mode: 'check' | 'done';
  onCancel: () => void;
  onConfirm?: () => void;
  onChooseAgain?: () => void;
}

export function ImportResult({ outcome, mode, onCancel, onConfirm, onChooseAgain }: Props) {
  const { record, rowLog, superseded } = outcome;
  const withNotes = rowLog.filter((r) => r.outcome === 'assigned' && r.notes?.length).length;
  const toReview = record.toReview + superseded.length;
  const imported = record.assigned + record.toReview;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3.5 rounded-lg border bg-card px-4 py-3.5">
        <div className="flex size-10 items-center justify-center rounded-lg bg-green-50">
          <FileText className="size-5 text-brand" />
        </div>
        <div className="flex min-w-[240px] flex-1 flex-col">
          <span className="text-sm font-semibold">{record.fileName}</span>
          <span className="text-xs text-muted-foreground">
            {record.totalRows} rows · all required columns found · P and K converted from lb/A to ppm
            {record.preamble && ` · ignored ${record.preamble.length} title line(s) above the header`}
          </span>
        </div>
        {mode === 'check' && (
          <Button variant="outline" size="sm" onClick={onChooseAgain}>
            Choose a different file
          </Button>
        )}
      </div>

      {mode === 'done' && (
        <Alert className="border-green-200 bg-green-50 text-green-900">
          <AlertTitle>
            {record.totalRows} rows: {record.assigned} placed on fields, {record.toReview} sent to review
            {record.skipped > 0 && `, ${record.skipped} already in the tracker`}.
          </AlertTitle>
          <AlertDescription className="flex flex-wrap gap-3">
            <Link to="/" className="underline">
              See what needs attention
            </Link>
            {toReview > 0 && (
              <Link to="/review" className="underline">
                Review {toReview} row{toReview > 1 ? 's' : ''}
              </Link>
            )}
            {superseded.length > 0 && (
              <span>{superseded.length} earlier result(s) were replaced by newer reports.</span>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label={mode === 'check' ? 'Will be placed' : 'Placed'} value={record.assigned} tone="text-brand">
          GPS inside a field boundary
        </Kpi>
        <Kpi label={mode === 'check' ? 'Go to review' : 'Sent to review'} value={toReview} orange={toReview > 0}>
          Each with a reason
        </Kpi>
        <Kpi label="Worth a look" value={withNotes}>
          Placed, with a note (name mismatch, blank, below detection)
        </Kpi>
        <Kpi label={record.skipped ? 'Already in the tracker' : 'Dropped'} value={record.skipped}>
          {record.skipped ? 'Not added twice' : 'Nothing is ever thrown away'}
        </Kpi>
      </div>

      <RowLogTable outcome={outcome} />

      <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 border-t bg-background px-1 py-3">
        {mode === 'check' ? (
          <>
            <Button variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button onClick={onConfirm} disabled={imported === 0}>
              {imported === 0 ? 'Nothing new to import' : `Import ${imported} rows`}
            </Button>
          </>
        ) : (
          <Button variant="outline" onClick={onCancel}>
            Import another file
          </Button>
        )}
      </div>
    </>
  );
}

function Kpi({
  label,
  value,
  tone,
  orange,
  children,
}: {
  label: string;
  value: number;
  tone?: string;
  orange?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn('flex flex-col gap-1 rounded-lg border bg-card p-4', orange && 'border-orange-200 text-orange-800')}
    >
      <span className={cn('text-[13px]', !orange && 'text-muted-foreground')}>{label}</span>
      <span className={cn('text-[26px] font-bold leading-tight', tone)}>{value}</span>
      <span className={cn('text-xs', !orange && 'text-muted-foreground')}>{children}</span>
    </div>
  );
}
