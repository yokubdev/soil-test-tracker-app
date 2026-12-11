import { resultFor, type FieldSummary } from 'modules/summary'
import { needLabel, NUTRIENTS, statusOf } from 'modules/targets'
import type { Measured, Sample } from 'types'
import { formatMeasured } from 'modules/targets'

const num = (m: Measured | null, digits: number) => (m ? formatMeasured(m, digits) : '')

type Cell = string | number | null | undefined

/** RFC 4180 CSV. Text that a spreadsheet would run as a formula is prefixed with ' so it opens as text. */
export function toCsv(rows: Cell[][]): string {
  return rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
}

function cell(value: Cell): string {
  if (value == null) return ''
  let s = String(value)
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function needsAttentionCsv(ranked: FieldSummary[]): string {
  return toCsv([
    ['Rank', 'Grower', 'Field', 'Acres', 'Samples', 'pH', 'P ppm', 'K ppm', 'Needs', 'Priority'],
    ...ranked.map((s, i) => [
      i + 1,
      s.field.grower,
      s.field.name,
      s.field.acres,
      s.samples.length,
      num(s.nutrients.pH.average, 1),
      num(s.nutrients.P.average, 0),
      num(s.nutrients.K.average, 0),
      s.needs.map(needLabel).join('; '),
      s.score.toFixed(2),
    ]),
  ])
}

export function samplesCsv(samples: Sample[], fieldName: (id: string) => string): string {
  return toCsv([
    [
      'Field',
      'Sample ID',
      'Lab No',
      'Date sampled',
      'Latitude',
      'Longitude',
      'pH',
      'Buffer pH',
      'OM %',
      'P ppm',
      'K ppm',
      'CEC',
      'Below target',
      'Notes',
    ],
    ...samples.map((s) => [
      fieldName(s.fieldId),
      s.sampleId,
      s.labNo,
      s.dateSampled,
      s.lat,
      s.lng,
      num(s.results.pH, 1),
      num(s.results.bufferPH, 2),
      num(s.results.omPct, 1),
      num(s.results.pPpm, 1),
      num(s.results.kPpm, 1),
      num(s.results.cec, 1),
      NUTRIENTS.filter((n) => statusOf(resultFor(s, n), n) === 'below').join('; '),
      s.notes.join(' '),
    ]),
  ])
}
