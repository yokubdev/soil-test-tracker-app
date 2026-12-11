import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, FileText, FileUp } from 'lucide-react'
import { toast } from 'sonner'
import { DataCard } from '@/components/data-card'
import { PageHeader } from '@/components/layout'
import { Chip } from '@/components/values'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { importLabFile, type ImportOutcome, type RowLogEntry } from '@/lib/domain/importer'
import { useData, useDispatch, useFieldName } from '@/lib/store'
import { cn } from '@/lib/utils'
import exampleCsv from '../../sample-data/lab_results_fall_2026.csv?raw'
import demo2024Csv from '../../sample-data/demo_fall_2024.csv?raw'

type Outcome = Extract<ImportOutcome, { ok: true }>
type Step = 'choose' | 'check' | 'done'

export function ImportPage() {
  const data = useData()
  const dispatch = useDispatch()
  const [preview, setPreview] = useState<Outcome | null>(null)
  const [done, setDone] = useState<Outcome | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const step: Step = preview ? 'check' : done ? 'done' : 'choose'

  // Nothing is saved until the office has seen what will happen to every row.
  const check = (text: string, fileName: string) => {
    const outcome = importLabFile({
      text,
      fileName,
      fields: data.fields,
      existingSamples: data.samples,
      existingReview: data.review,
      deletedLabNos: data.deletedLabNos,
    })
    setDone(null)
    if (!outcome.ok) {
      setError(outcome.error)
      setPreview(null)
      return
    }
    setError(null)
    setPreview(outcome)
  }

  const confirm = () => {
    if (!preview) return
    dispatch({ type: 'import', outcome: preview })
    toast.success(`Imported ${preview.record.fileName}`)
    setDone(preview)
    setPreview(null)
  }

  const readFile = async (file: File | undefined) => {
    if (file) check(await file.text(), file.name)
  }

  return (
    <>
      <PageHeader
        title="Import lab file"
        description="Drop the CSV exactly as the lab sent it. Every row ends up on a field or on the review list, with a reason."
      />

      <Steps step={step} />

      {step === 'choose' && (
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
            'flex flex-col items-center gap-3 rounded-lg border-2 border-dashed bg-card px-6 py-12 text-center',
            dragging && 'border-brand bg-green-50',
          )}
        >
          <div className="flex size-12 items-center justify-center rounded-full bg-zinc-100">
            <FileUp className="size-6 text-zinc-600" />
          </div>
          <p className="text-sm font-medium">Drop the lab's CSV here</p>
          <p className="max-w-md text-[13px] text-muted-foreground">
            You'll see where every row will go before anything is saved. Title lines above the header, any column order
            and lb/A units are fine.
          </p>
          <div className="mt-1 flex flex-wrap justify-center gap-2">
            <Button onClick={() => input.current?.click()}>Choose file</Button>
            <Button variant="outline" onClick={() => check(exampleCsv, 'lab_results_fall_2026.csv')}>
              Use the fall 2026 file
            </Button>
            <Button
              variant="ghost"
              title="Made-up results for the same fields, to try the season picker and trend charts"
              onClick={() => check(demo2024Csv, 'demo_fall_2024.csv')}
            >
              Add a demo 2024 season
            </Button>
          </div>
          <input
            ref={input}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            aria-label="Lab CSV file"
            onChange={(e) => {
              readFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Couldn't read that file</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {preview && (
        <Result
          outcome={preview}
          mode="check"
          onCancel={() => setPreview(null)}
          onConfirm={confirm}
          onChooseAgain={() => {
            setPreview(null)
            setTimeout(() => input.current?.click())
          }}
        />
      )}

      {done && <Result outcome={done} mode="done" onCancel={() => setDone(null)} />}

      {step === 'choose' && data.imports.length > 0 && (
        <Card className="overflow-hidden">
          <h2 className="px-4 py-3.5 text-[15px] font-semibold">Earlier imports</h2>
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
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

      {step === 'choose' && <DataCard onReset={() => setDone(null)} />}
    </>
  )
}

function Steps({ step }: { step: Step }) {
  const steps: { id: Step; label: string }[] = [
    { id: 'choose', label: 'Choose file' },
    { id: 'check', label: 'Check what will happen' },
    { id: 'done', label: 'Done' },
  ]
  const at = steps.findIndex((s) => s.id === step)
  return (
    <ol aria-label="Import steps" className="flex flex-wrap items-center gap-2">
      {steps.map((s, i) => (
        <li key={s.id} className="contents">
          {i > 0 && <span aria-hidden className="h-px w-10 bg-zinc-300" />}
          <span
            aria-current={i === at ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 text-sm',
              i < at && 'text-zinc-600',
              i === at && 'font-semibold',
              i > at && 'text-zinc-400',
            )}
          >
            <span
              className={cn(
                'flex size-6 items-center justify-center rounded-full text-xs',
                i < at && 'bg-brand text-white',
                i === at && 'bg-zinc-900 text-white',
                i > at && 'border border-zinc-300',
              )}
            >
              {i < at || (i === at && s.id === 'done') ? <Check className="size-3.5" /> : i + 1}
            </span>
            {s.label}
          </span>
        </li>
      ))}
    </ol>
  )
}

const OUTCOME_TONE = { assigned: 'green', review: 'orange', skipped: 'gray' } as const

function Result({
  outcome,
  mode,
  onCancel,
  onConfirm,
  onChooseAgain,
}: {
  outcome: Outcome
  mode: 'check' | 'done'
  onCancel: () => void
  onConfirm?: () => void
  onChooseAgain?: () => void
}) {
  const fieldName = useFieldName()
  const { record, rowLog, superseded } = outcome
  const [filter, setFilter] = useState<'all' | 'attention' | 'clean'>('attention')
  const needsLook = (r: RowLogEntry) => r.outcome !== 'assigned' || !!r.notes?.length
  const counts = {
    all: rowLog.length,
    attention: rowLog.filter(needsLook).length,
    clean: rowLog.filter((r) => !needsLook(r)).length,
  }
  const rows = rowLog.filter((r) => (filter === 'all' ? true : filter === 'attention' ? needsLook(r) : !needsLook(r)))
  // The row log doesn't repeat the sample ID and the lab's field name, so look them up from what was parsed.
  const parsed = new Map<number, { sampleId: string; fieldLabel: string }>()
  for (const s of outcome.samples) parsed.set(s.rowNumber, s)
  for (const r of outcome.review) if (r.draft) parsed.set(r.rowNumber, r.draft)
  const withNotes = rowLog.filter((r) => r.outcome === 'assigned' && r.notes?.length).length
  const toReview = record.toReview + superseded.length
  const imported = record.assigned + record.toReview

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

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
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
              const p = parsed.get(r.rowNumber)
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
              )
            })}
          </TableBody>
        </Table>
      </Card>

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
  )
}

function Kpi({
  label,
  value,
  tone,
  orange,
  children,
}: {
  label: string
  value: number
  tone?: string
  orange?: boolean
  children: React.ReactNode
}) {
  return (
    <div
      className={cn('flex flex-col gap-1 rounded-lg border bg-card p-4', orange && 'border-orange-200 text-orange-800')}
    >
      <span className={cn('text-[13px]', !orange && 'text-muted-foreground')}>{label}</span>
      <span className={cn('text-[26px] font-bold leading-tight', tone)}>{value}</span>
      <span className={cn('text-xs', !orange && 'text-muted-foreground')}>{children}</span>
    </div>
  )
}
