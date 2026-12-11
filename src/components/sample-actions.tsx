import { useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { FieldSelect } from '@/components/field-select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DistanceWarning } from '@/components/distance-warning'
import { parseMeasured } from '@/lib/domain/csv'
import { validateResults } from '@/lib/domain/targets'
import type { Sample, SampleResults } from '@/lib/domain/types'
import { formatMeasured } from '@/lib/domain/units'
import { useDispatch, useFieldName } from '@/lib/store'

type Mode = 'edit' | 'move' | 'delete' | null

export function SampleActions({ sample }: { sample: Sample }) {
  const [mode, setMode] = useState<Mode>(null)
  const close = () => setMode(null)
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={`Actions for ${sample.sampleId || sample.labNo}`}
          >
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setMode('edit')}>Edit results</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setMode('move')}>Move to another field</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => setMode('delete')}>
            Delete sample
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {mode === 'edit' && <EditDialog sample={sample} onClose={close} />}
      {mode === 'move' && <MoveDialog sample={sample} onClose={close} />}
      {mode === 'delete' && <DeleteDialog sample={sample} onClose={close} />}
    </>
  )
}

const EDITABLE: { key: keyof SampleResults; label: string }[] = [
  { key: 'pH', label: 'pH' },
  { key: 'bufferPH', label: 'Buffer pH' },
  { key: 'omPct', label: 'OM %' },
  { key: 'pPpm', label: 'P (ppm)' },
  { key: 'kPpm', label: 'K (ppm)' },
  { key: 'cec', label: 'CEC' },
]

function EditDialog({ sample, onClose }: { sample: Sample; onClose: () => void }) {
  const dispatch = useDispatch()
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      EDITABLE.map(({ key }) => {
        const m = sample.results[key]
        return [key, m ? `${m.qualifier ?? ''}${m.value}` : '']
      }),
    ),
  )
  const parsed = EDITABLE.map(({ key, label }) => ({ key, label, result: parseMeasured(values[key]) }))
  const invalid = parsed.filter((p) => !p.result.ok)
  const next: SampleResults = { ...sample.results }
  for (const { key, result } of parsed) if (result.ok) next[key] = result.value
  const rangeErrors = invalid.length ? [] : validateResults(next)

  const save = () => {
    const changes = EDITABLE.filter(
      ({ key }) => formatMeasured(next[key], 2) !== formatMeasured(sample.results[key], 2),
    ).map(({ key, label }) => `${label} ${formatMeasured(sample.results[key])} → ${formatMeasured(next[key])}`)
    if (changes.length) {
      dispatch({ type: 'editResults', sampleId: sample.id, results: next, detail: changes.join(', ') })
      toast.success(`Updated ${sample.sampleId || sample.labNo}`, { description: changes.join(', ') })
    }
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit results · {sample.sampleId || sample.labNo}</DialogTitle>
          <DialogDescription>
            Lab No {sample.labNo}. Leave a box empty if the lab didn't report it; use "&lt;10" for below detection.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-4">
          {parsed.map(({ key, label, result }) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={key}>{label}</Label>
              <Input
                id={key}
                value={values[key]}
                onChange={(e) => setValues({ ...values, [key]: e.target.value })}
                aria-invalid={!result.ok}
                className="aria-[invalid=true]:border-destructive"
              />
            </div>
          ))}
        </div>
        {rangeErrors.length > 0 && <p className="text-sm text-destructive">{rangeErrors.join('. ')}.</p>}
        {sample.history.length > 0 && (
          <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
            {sample.history.map((h, i) => (
              <div key={i}>
                {new Date(h.at).toLocaleDateString()} · {h.detail}
              </div>
            ))}
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={invalid.length > 0 || rangeErrors.length > 0}>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function MoveDialog({ sample, onClose }: { sample: Sample; onClose: () => void }) {
  const dispatch = useDispatch()
  const fieldName = useFieldName()
  const [target, setTarget] = useState<string>()

  const move = () => {
    if (!target) return
    const detail = `Moved from ${fieldName(sample.fieldId)} to ${fieldName(target)}.`
    dispatch({ type: 'move', sampleId: sample.id, fieldId: target, detail })
    toast.success(`Moved ${sample.sampleId || sample.labNo} to ${fieldName(target)}`)
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move {sample.sampleId || sample.labNo}</DialogTitle>
          <DialogDescription>
            Currently on {fieldName(sample.fieldId)}. The lab called it "{sample.fieldLabel || 'no name'}".
          </DialogDescription>
        </DialogHeader>
        <FieldSelect value={target} onChange={setTarget} exclude={sample.fieldId} />
        <DistanceWarning fieldId={target} point={sample} />
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={move} disabled={!target}>
            Move sample
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function DeleteDialog({ sample, onClose }: { sample: Sample; onClose: () => void }) {
  const dispatch = useDispatch()
  const remove = () => {
    dispatch({ type: 'delete', sampleId: sample.id })
    toast(`Deleted ${sample.sampleId || sample.labNo}`, {
      action: { label: 'Undo', onClick: () => dispatch({ type: 'restore', sample }) },
    })
  }
  return (
    <AlertDialog open onOpenChange={(o) => !o && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {sample.sampleId || sample.labNo}?</AlertDialogTitle>
          <AlertDialogDescription>
            Its results will no longer count toward this field. If the same lab file is imported again, this lab number
            stays out.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={remove}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
