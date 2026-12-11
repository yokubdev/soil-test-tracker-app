import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileUp } from 'lucide-react'
import { toast } from 'sonner'
import { PageHeader } from '@/components/layout'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { importLabFile, type ImportOutcome, type RowLogEntry } from '@/lib/domain/importer'
import { useData, useDispatch, useFieldName } from '@/lib/store'
import { cn } from '@/lib/utils'
import exampleCsv from '../../sample-data/lab_results_fall_2026.csv?raw'

type Done = Extract<ImportOutcome, { ok: true }>

export function ImportPage() {
  const data = useData()
  const dispatch = useDispatch()
  const [result, setResult] = useState<Done | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const run = (text: string, fileName: string) => {
    const outcome = importLabFile({
      text,
      fileName,
      fields: data.fields,
      existingSamples: data.samples,
      existingReview: data.review,
      deletedLabNos: data.deletedLabNos,
    })
    if (!outcome.ok) {
      setError(outcome.error)
      setResult(null)
      return
    }
    setError(null)
    setResult(outcome)
    dispatch({ type: 'import', outcome })
    toast.success(`Imported ${fileName}`)
  }

  const readFile = async (file: File | undefined) => {
    if (file) run(await file.text(), file.name)
  }

  return (
    <>
      <PageHeader title="Import lab results" />

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          readFile(e.dataTransfer.files[0])
        }}
        className={cn(
          'mb-6 flex flex-col items-center gap-3 rounded-lg border-2 border-dashed bg-card px-6 py-10 text-center',
          dragging && 'border-primary bg-primary/5',
        )}
      >
        <FileUp className="size-8 text-muted-foreground" />
        <p className="max-w-md text-sm text-muted-foreground">
          Drop the lab's CSV here exactly as they sent it. Every row will either land on a field or go to the review
          list with a reason.
        </p>
        <div className="flex gap-2">
          <Button onClick={() => input.current?.click()}>Choose file</Button>
          <Button variant="outline" onClick={() => run(exampleCsv, 'lab_results_fall_2026.csv')}>
            Use the fall 2026 file
          </Button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            readFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertTitle>Couldn't import that file</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {result && <ImportResult result={result} />}

      {data.imports.length > 0 && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="text-base">Earlier imports</CardTitle>
          </CardHeader>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>File</TableHead>
                <TableHead>When</TableHead>
                <TableHead className="text-right">Rows</TableHead>
                <TableHead className="text-right">On fields</TableHead>
                <TableHead className="text-right">To review</TableHead>
                <TableHead className="text-right">Already in</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.imports.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.fileName}</TableCell>
                  <TableCell>{new Date(r.importedAt).toLocaleString()}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.totalRows}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.assigned}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.toReview + r.supersededLabNos.length}</TableCell>
                  <TableCell className="text-right tabular-nums">{r.skipped}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="sm" className="text-muted-foreground">
            Reset all data…
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset all data?</AlertDialogTitle>
            <AlertDialogDescription>
              Removes every imported sample, review item and edit from this browser. Field boundaries are kept.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                dispatch({ type: 'reset' })
                setResult(null)
              }}
            >
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

const OUTCOME_STYLE: Record<RowLogEntry['outcome'], string> = {
  assigned: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  review: 'border-amber-300 bg-amber-50 text-amber-900',
  skipped: 'border-stone-300 bg-stone-50 text-stone-700',
}

function ImportResult({ result }: { result: Done }) {
  const fieldName = useFieldName()
  const { record, rowLog, superseded } = result
  const [showAll, setShowAll] = useState(false)
  const interesting = rowLog.filter((r) => r.outcome !== 'assigned' || r.notes?.length)
  const rows = showAll ? rowLog : interesting

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-base">{record.fileName}</CardTitle>
        <p className="text-sm text-muted-foreground">
          {record.totalRows} rows: <strong className="text-foreground">{record.assigned}</strong> placed on fields,{' '}
          <strong className="text-foreground">{record.toReview}</strong> sent to{' '}
          <Link to="/review" className="underline">
            review
          </Link>
          {record.skipped > 0 && (
            <>
              , <strong className="text-foreground">{record.skipped}</strong> already in the tracker
            </>
          )}
          .{superseded.length > 0 && ` ${superseded.length} earlier result(s) were replaced by newer reports.`}
        </p>
        {record.preamble && (
          <p className="text-sm text-muted-foreground">
            Ignored {record.preamble.length} line(s) above the column headers: “{record.preamble.join(' / ')}”.
          </p>
        )}
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-14">Row</TableHead>
              <TableHead className="w-28">Lab No</TableHead>
              <TableHead className="w-28">Result</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.rowNumber}>
                <TableCell className="tabular-nums text-muted-foreground">{r.rowNumber}</TableCell>
                <TableCell>{r.labNo || '—'}</TableCell>
                <TableCell>
                  <Badge variant="outline" className={OUTCOME_STYLE[r.outcome]}>
                    {r.outcome === 'assigned' ? fieldName(r.fieldId) : r.outcome === 'review' ? 'To review' : 'Skipped'}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm">
                  {r.outcome === 'assigned' ? r.notes?.join(' ') || r.message : r.message}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="border-t px-4 py-2">
          <Button variant="link" size="sm" className="px-0" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Only show rows that need a look' : `Show all ${rowLog.length} rows`}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
