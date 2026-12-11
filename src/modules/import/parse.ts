import { toPpm, validateResults } from 'modules/targets';
import type { SampleResults } from 'types';
import {
  type ColumnKey,
  type CsvTable,
  type ParsedHeader,
  mapHeaders,
  parseCsv,
  parseDate,
  parseMeasured,
  parseNumber,
  REQUIRED_COLUMNS,
} from './csv';
import type { ParsedRow } from './run';

const COLUMN_LABEL: Partial<Record<ColumnKey, string>> = {
  pH: 'pH',
  bufferPH: 'Buffer pH',
  om: 'OM',
  p: 'P',
  k: 'K',
  cec: 'CEC',
};

/** Finds the header row (the lab sometimes puts title lines above it) and checks the required columns. */
export function readLabTable(
  text: string,
): { ok: true; table: CsvTable; header: ParsedHeader } | { ok: false; error: string } {
  const table = parseCsv(text, (cells) => {
    const { columns } = mapHeaders(cells);
    return REQUIRED_COLUMNS.every((c) => columns[c]);
  });
  if (table.headers.length === 0) return { ok: false, error: 'The file is empty.' };
  const header = mapHeaders(table.headers);
  const missing = REQUIRED_COLUMNS.filter((c) => !header.columns[c]);
  if (missing.length) {
    const names = missing.map((m) => COLUMN_LABEL[m] ?? m).join(', ');
    return {
      ok: false,
      error: `This doesn't look like a lab results file: couldn't find the ${names} column(s). Columns found: ${table.headers.join(', ')}.`,
    };
  }
  return { ok: true, table, header };
}

/** Turns every CSV row into a draft sample, collecting anything that couldn't be read. */
export function parseRows(table: CsvTable, header: ParsedHeader, importId: string): ParsedRow[] {
  const col = (values: Record<string, string>, key: ColumnKey) => {
    const h = header.columns[key];
    return h ? (values[h] ?? '') : '';
  };
  return table.rows.map(({ rowNumber, values }) => {
    const errors: string[] = [];
    const measured = (key: ColumnKey) => {
      const r = parseMeasured(col(values, key));
      if (r.ok) return r.value;
      errors.push(`${COLUMN_LABEL[key] ?? key}: ${r.error}`);
      return null;
    };
    const results: SampleResults = {
      pH: measured('pH'),
      bufferPH: measured('bufferPH'),
      omPct: measured('om'),
      pPpm: toPpm(measured('p'), header.pUnit),
      kPpm: toPpm(measured('k'), header.kUnit),
      cec: measured('cec'),
    };
    const labNo = col(values, 'labNo').trim();
    if (!labNo) errors.push('no lab number');
    errors.push(...validateResults(results));
    const draft = {
      labNo,
      sampleId: col(values, 'sampleId').trim(),
      growerLabel: col(values, 'grower').trim(),
      fieldLabel: col(values, 'field').trim(),
      sampledBy: col(values, 'sampledBy').trim(),
      lat: parseNumber(col(values, 'lat')),
      lng: parseNumber(col(values, 'lng')),
      dateSampled: parseDate(col(values, 'dateSampled')),
      reportDate: parseDate(col(values, 'reportDate')),
      results,
      notes: [],
      importId,
      rowNumber,
      raw: values,
    };
    return { rowNumber, raw: values, draft, errors };
  });
}
