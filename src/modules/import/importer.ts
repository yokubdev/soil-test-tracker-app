import { mapHeaders, parseCsv, parseDate, parseMeasured, parseNumber, REQUIRED_COLUMNS, type ColumnKey } from './csv'
import {
  fieldsContaining,
  growerMatches,
  guessCoordinateFix,
  isUsableCoordinate,
  labelMatchesName,
  nearestField,
  suggestFieldByName,
} from 'modules/fields'
import { validateResults } from 'modules/targets'
import type { Field, ImportRecord, ReviewItem, ReviewReason, Sample, SampleResults } from 'types'
import { formatMeasured, toPpm } from 'modules/targets'

export type Draft = NonNullable<ReviewItem['draft']>

export interface ImportInput {
  text: string
  fileName: string
  fields: Field[]
  existingSamples: Sample[]
  existingReview: ReviewItem[]
  deletedLabNos?: string[]
  now?: Date
  newId?: () => string
}

export type ImportOutcome =
  | { ok: false; error: string }
  | {
      ok: true
      record: ImportRecord
      samples: Sample[]
      review: ReviewItem[]
      /** Existing samples replaced by a newer report in this file; the store moves them to review. */
      superseded: { sampleId: string; review: ReviewItem }[]
      /** One line per row, so the import screen can show exactly where every row went. */
      rowLog: RowLogEntry[]
    }

export interface RowLogEntry {
  rowNumber: number
  labNo: string
  outcome: 'assigned' | 'review' | 'skipped'
  fieldId?: string
  reason?: ReviewReason
  message: string
  notes?: string[]
}

const COLUMN_LABEL: Partial<Record<ColumnKey, string>> = {
  pH: 'pH',
  bufferPH: 'Buffer pH',
  om: 'OM',
  p: 'P',
  k: 'K',
  cec: 'CEC',
}

export function formatUsDate(iso: string | null): string {
  if (!iso) return 'unknown date'
  const [y, m, d] = iso.split('-').map(Number)
  return `${m}/${d}/${y}`
}

let counter = 0
const defaultId = () =>
  `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function importLabFile(input: ImportInput): ImportOutcome {
  const { fields, existingSamples, existingReview } = input
  const now = (input.now ?? new Date()).toISOString()
  const newId = input.newId ?? defaultId
  const importId = newId()

  const table = parseCsv(input.text, (cells) => {
    const { columns } = mapHeaders(cells)
    return REQUIRED_COLUMNS.every((c) => columns[c])
  })
  if (table.headers.length === 0) return { ok: false, error: 'The file is empty.' }
  const header = mapHeaders(table.headers)
  const missing = REQUIRED_COLUMNS.filter((c) => !header.columns[c])
  if (missing.length) {
    return {
      ok: false,
      error: `This doesn't look like a lab results file: couldn't find the ${missing
        .map((m) => COLUMN_LABEL[m] ?? m)
        .join(', ')} column(s). Columns found: ${table.headers.join(', ')}.`,
    }
  }
  const col = (values: Record<string, string>, key: ColumnKey) => {
    const h = header.columns[key]
    return h ? (values[h] ?? '') : ''
  }

  // ---- Pass 1: parse every row ---------------------------------------------------------------
  type Parsed = { rowNumber: number; raw: Record<string, string>; draft: Draft | null; errors: string[] }
  const parsed: Parsed[] = table.rows.map(({ rowNumber, values }) => {
    const errors: string[] = []
    const measured = (key: ColumnKey) => {
      const r = parseMeasured(col(values, key))
      if (!r.ok) {
        errors.push(`${COLUMN_LABEL[key] ?? key}: ${r.error}`)
        return null
      }
      return r.value
    }
    const results: SampleResults = {
      pH: measured('pH'),
      bufferPH: measured('bufferPH'),
      omPct: measured('om'),
      pPpm: toPpm(measured('p'), header.pUnit),
      kPpm: toPpm(measured('k'), header.kUnit),
      cec: measured('cec'),
    }
    const labNo = col(values, 'labNo').trim()
    if (!labNo) errors.push('no lab number')
    errors.push(...validateResults(results))
    const latRaw = col(values, 'lat')
    const lngRaw = col(values, 'lng')
    const draft: Draft = {
      labNo,
      sampleId: col(values, 'sampleId').trim(),
      growerLabel: col(values, 'grower').trim(),
      fieldLabel: col(values, 'field').trim(),
      sampledBy: col(values, 'sampledBy').trim(),
      lat: parseNumber(latRaw),
      lng: parseNumber(lngRaw),
      dateSampled: parseDate(col(values, 'dateSampled')),
      reportDate: parseDate(col(values, 'reportDate')),
      results,
      notes: [],
      importId,
      rowNumber,
      raw: values,
    }
    return { rowNumber, raw: values, draft, errors }
  })

  const samples: Sample[] = []
  const review: ReviewItem[] = []
  const superseded: { sampleId: string; review: ReviewItem }[] = []
  const rowLog: RowLogEntry[] = []
  const skippedLabNos: string[] = []

  const toReview = (p: Parsed, reason: ReviewReason, message: string, suggested: Field | null = null) => {
    review.push({
      id: newId(),
      importId,
      rowNumber: p.rowNumber,
      reason,
      message,
      draft: p.draft,
      suggestedFieldId: suggested?.id ?? null,
      raw: p.raw,
      status: 'open',
      createdAt: now,
    })
    rowLog.push({ rowNumber: p.rowNumber, labNo: p.draft?.labNo ?? '', outcome: 'review', reason, message })
  }

  // ---- Pass 2: lab numbers already known, or repeated in this file --------------------------
  const existingByLabNo = new Map(existingSamples.map((s) => [s.labNo, s]))
  const knownLabNos = new Set([
    ...existingByLabNo.keys(),
    ...existingReview.filter((r) => r.draft).map((r) => r.draft!.labNo),
  ])
  const deleted = new Set(input.deletedLabNos ?? [])
  const firstRowForLabNo = new Map<string, number>()
  const candidates: Parsed[] = []
  for (const p of parsed) {
    const d = p.draft!
    if (p.errors.length) {
      toReview(p, 'unreadable', `Couldn't read this row: ${p.errors.join('; ')}.`)
      continue
    }
    if (!d.results.pH && !d.results.pPpm && !d.results.kPpm) {
      toReview(p, 'no-results', 'The lab sent no pH, P or K for this sample.')
      continue
    }
    const earlier = existingByLabNo.get(d.labNo)
    const changes = earlier ? resultChanges(earlier.labResults ?? earlier.results, d.results) : []
    if (earlier && changes.length) {
      // Same lab number, different numbers: the lab corrected something. Don't drop it, and don't
      // silently overwrite what the office may have edited either.
      toReview(
        p,
        'changed-resend',
        `Lab No ${d.labNo} is already in the tracker, but this file has different results: ${changes.join(', ')}. ` +
          `Placing it replaces the earlier result.`,
        fields.find((f) => f.id === earlier.fieldId) ?? null,
      )
      continue
    }
    if (knownLabNos.has(d.labNo) || deleted.has(d.labNo)) {
      skippedLabNos.push(d.labNo)
      rowLog.push({
        rowNumber: p.rowNumber,
        labNo: d.labNo,
        outcome: 'skipped',
        message: deleted.has(d.labNo)
          ? `Lab No ${d.labNo} was deleted earlier, so it wasn't added back.`
          : `Lab No ${d.labNo} is already in the tracker, so it wasn't added twice.`,
      })
      continue
    }
    const first = firstRowForLabNo.get(d.labNo)
    if (first !== undefined) {
      toReview(p, 'duplicate-lab-no', `Lab No ${d.labNo} also appears on row ${first} of this file.`)
      continue
    }
    firstRowForLabNo.set(d.labNo, p.rowNumber)
    candidates.push(p)
  }

  // ---- Pass 3: the lab re-reporting the same Sample ID (keep the latest report) -------------
  type Version = { kind: 'file'; p: Parsed } | { kind: 'existing'; s: Sample }
  const bySampleId = new Map<string, Version[]>()
  for (const p of candidates) {
    const sid = p.draft!.sampleId
    if (sid) bySampleId.set(sid, [...(bySampleId.get(sid) ?? []), { kind: 'file', p }])
  }
  for (const s of existingSamples) {
    if (s.sampleId && bySampleId.has(s.sampleId)) bySampleId.get(s.sampleId)!.push({ kind: 'existing', s })
  }
  const supersededRows = new Set<Parsed>()
  for (const [sid, versions] of bySampleId) {
    if (versions.length < 2) continue
    const info = (v: Version) => (v.kind === 'file' ? v.p.draft! : v.s)
    // Latest report date wins; ties go to the later lab number.
    const sorted = [...versions].sort((a, b) => {
      const ra = info(a).reportDate ?? ''
      const rb = info(b).reportDate ?? ''
      if (ra !== rb) return ra < rb ? 1 : -1
      return info(a).labNo < info(b).labNo ? 1 : -1
    })
    const winner = info(sorted[0])
    for (const v of sorted.slice(1)) {
      const old = info(v)
      const message =
        `The lab re-reported sample ${sid}: Lab No ${winner.labNo} (reported ${formatUsDate(winner.reportDate)}) ` +
        `replaces Lab No ${old.labNo} (reported ${formatUsDate(old.reportDate)}).` +
        describeChanges(old.results, winner.results)
      if (v.kind === 'file') {
        supersededRows.add(v.p)
        toReview(v.p, 'superseded', message)
      } else {
        const { id: _id, fieldId, assignment: _a, history: _h, ...draft } = v.s
        superseded.push({
          sampleId: v.s.id,
          review: {
            id: newId(),
            importId,
            rowNumber: v.s.rowNumber,
            reason: 'superseded',
            message,
            draft,
            suggestedFieldId: fieldId,
            raw: v.s.raw,
            status: 'open',
            createdAt: now,
          },
        })
      }
    }
  }

  // ---- Pass 4: put each remaining row on a field by its GPS point ---------------------------
  for (const p of candidates) {
    if (supersededRows.has(p)) continue
    const d = p.draft!
    const byName = suggestFieldByName(fields, d.growerLabel, d.fieldLabel)
    const nameHint = byName ? ` The lab's label "${d.fieldLabel}" points to ${byName.name} (${byName.grower}).` : ''
    if (!isUsableCoordinate(d.lat, d.lng)) {
      const where = d.lat == null || d.lng == null ? 'is blank' : `is (${d.lat}, ${d.lng})`
      toReview(p, 'no-location', `No usable GPS point: the location ${where}.${nameHint}`, byName)
      continue
    }
    const hits = fieldsContaining(fields, d.lat, d.lng!)
    if (hits.length === 0) {
      const fix = guessCoordinateFix(fields, d.lat, d.lng!)
      if (fix) {
        const original = `(${d.lat}, ${d.lng})`
        p.draft = { ...d, lat: fix.lat, lng: fix.lng, notes: [`GPS corrected from ${original}: ${fix.what}.`] }
        toReview(
          p,
          'outside-fields',
          `The GPS point ${original} is outside every field, but ${fix.what}. Corrected, it falls inside ${fix.field.name}.${nameHint}`,
          fix.field,
        )
        continue
      }
      const near = nearestField(fields, d.lat, d.lng!)
      const nearText = near ? ` Nearest is ${near.field.name}, about ${Math.round(near.meters)} m away.` : ''
      toReview(
        p,
        'outside-fields',
        `The GPS point (${d.lat}, ${d.lng}) is outside every field boundary.${nearText}${nameHint}`,
        byName ?? (near && near.meters < 100 ? near.field : null),
      )
      continue
    }
    if (hits.length > 1) {
      toReview(
        p,
        'ambiguous-location',
        `The GPS point sits on the line between ${hits.map((h) => h.name).join(' and ')}.${nameHint}`,
        byName && hits.includes(byName) ? byName : null,
      )
      continue
    }
    const field = hits[0]
    const notes = notesFor(d, field)
    const sample: Sample = {
      ...d,
      labResults: d.results,
      notes,
      id: newId(),
      fieldId: field.id,
      assignment: 'location',
      history: [
        {
          at: now,
          action: 'imported',
          detail: `Imported from ${input.fileName}, row ${p.rowNumber}; placed on ${field.name} by GPS.`,
        },
      ],
    }
    samples.push(sample)
    rowLog.push({
      rowNumber: p.rowNumber,
      labNo: d.labNo,
      outcome: 'assigned',
      fieldId: field.id,
      message: `Placed on ${field.name} (${field.grower}) by GPS point.`,
      notes,
    })
  }

  rowLog.sort((a, b) => a.rowNumber - b.rowNumber)
  const record: ImportRecord = {
    id: importId,
    fileName: input.fileName,
    importedAt: now,
    totalRows: table.rows.length,
    assigned: samples.length,
    toReview: review.length,
    skipped: skippedLabNos.length,
    withNotes: samples.filter((s) => s.notes.length).length,
    skippedLabNos,
    ...(table.preamble.length && { preamble: table.preamble }),
    supersededLabNos: superseded.map((s) => s.review.draft!.labNo),
  }
  return { ok: true, record, samples, review, superseded, rowLog }
}

/** Things worth a second look on a row we could place, without blocking it. */
export function notesFor(d: Draft, field: Field): string[] {
  const notes: string[] = []
  if (!d.fieldLabel) notes.push('The lab left the field name blank; placed by GPS.')
  else if (!labelMatchesName(d.fieldLabel, field.name))
    notes.push(`The lab labelled this "${d.fieldLabel}", which doesn't match ${field.name}.`)
  if (d.growerLabel && !growerMatches(d.growerLabel, field.grower))
    notes.push(`The lab says grower "${d.growerLabel}", but ${field.name} belongs to ${field.grower}.`)
  const r = d.results
  if (!r.pH) notes.push('No pH reported.')
  if (!r.pPpm) notes.push('No P reported.')
  if (!r.kPpm) notes.push('No K reported.')
  if (r.pPpm?.qualifier === '<') notes.push(`P below the lab's detection limit (${formatMeasured(r.pPpm, 0)} ppm).`)
  if (r.kPpm?.qualifier === '<') notes.push(`K below the lab's detection limit (${formatMeasured(r.kPpm, 0)} ppm).`)
  if (!d.dateSampled) notes.push('Sample date missing or unreadable.')
  return notes
}

function describeChanges(oldR: SampleResults, newR: SampleResults): string {
  const changes = resultChanges(oldR, newR)
  return changes.length ? ` Changed: ${changes.join(', ')}.` : ' Results are identical.'
}

function resultChanges(oldR: SampleResults, newR: SampleResults): string[] {
  const keys: [keyof SampleResults, string][] = [
    ['pH', 'pH'],
    ['bufferPH', 'Buffer pH'],
    ['omPct', 'OM %'],
    ['pPpm', 'P ppm'],
    ['kPpm', 'K ppm'],
    ['cec', 'CEC'],
  ]
  return keys
    .filter(([k]) => formatMeasured(oldR[k], 2) !== formatMeasured(newR[k], 2))
    .map(([k, label]) => `${label} ${formatMeasured(oldR[k])} → ${formatMeasured(newR[k])}`)
}
