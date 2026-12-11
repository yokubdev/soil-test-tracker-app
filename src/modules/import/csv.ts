import Papa from 'papaparse';
import type { Measured } from 'types';
import type { ReportedUnit } from 'modules/targets';

/** Columns we understand, matched by a normalised header so column order / spacing / case don't matter. */
export type ColumnKey =
  | 'labNo'
  | 'sampleId'
  | 'grower'
  | 'field'
  | 'sampledBy'
  | 'lat'
  | 'lng'
  | 'dateSampled'
  | 'reportDate'
  | 'pH'
  | 'bufferPH'
  | 'om'
  | 'p'
  | 'k'
  | 'cec';

const HEADER_ALIASES: Record<string, ColumnKey> = {
  labno: 'labNo',
  labnumber: 'labNo',
  labid: 'labNo',
  sampleid: 'sampleId',
  sample: 'sampleId',
  samplename: 'sampleId',
  grower: 'grower',
  farm: 'grower',
  client: 'grower',
  field: 'field',
  fieldname: 'field',
  sampledby: 'sampledBy',
  sampler: 'sampledBy',
  latitude: 'lat',
  lat: 'lat',
  longitude: 'lng',
  long: 'lng',
  lon: 'lng',
  lng: 'lng',
  datesampled: 'dateSampled',
  sampledate: 'dateSampled',
  reportdate: 'reportDate',
  datereported: 'reportDate',
  ph: 'pH',
  soilph: 'pH',
  waterph: 'pH',
  bufferph: 'bufferPH',
  om: 'om',
  organicmatter: 'om',
  p: 'p',
  phosphorus: 'p',
  k: 'k',
  potassium: 'k',
  cec: 'cec',
};

export const REQUIRED_COLUMNS: ColumnKey[] = ['labNo', 'lat', 'lng', 'pH', 'p', 'k'];

export interface ParsedHeader {
  columns: Partial<Record<ColumnKey, string>>;
  pUnit: ReportedUnit;
  kUnit: ReportedUnit;
  unknownColumns: string[];
}

function headerBase(h: string): string {
  // "P (lb/A)" -> "p", "OM (%)" -> "om", "CEC (meq/100g)" -> "cec"
  return h
    .replace(/\(.*?\)/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function unitFromHeader(h: string): ReportedUnit {
  const lower = h.toLowerCase();
  if (/lb|lbs|#\/a|pounds/.test(lower)) return 'lb/A';
  return 'ppm';
}

export function mapHeaders(headers: string[]): ParsedHeader {
  const columns: Partial<Record<ColumnKey, string>> = {};
  const unknownColumns: string[] = [];
  let pUnit: ReportedUnit = 'ppm';
  let kUnit: ReportedUnit = 'ppm';
  for (const h of headers) {
    const key = HEADER_ALIASES[headerBase(h)];
    if (!key || columns[key]) {
      if (h.trim()) unknownColumns.push(h);
      continue;
    }
    columns[key] = h;
    if (key === 'p') pUnit = unitFromHeader(h);
    if (key === 'k') kUnit = unitFromHeader(h);
  }
  return { columns, pUnit, kUnit, unknownColumns };
}

export interface CsvTable {
  headers: string[];
  /** Non-blank lines above the header row (e.g. a report title the lab added). */
  preamble: string[];
  /** Each row keyed by the original header text. */
  rows: { rowNumber: number; values: Record<string, string> }[];
}

/**
 * Parse the lab file as-is: handles a UTF-8 BOM, CRLF line endings, quoted cells and blank lines.
 * `isHeader` picks the header row when the lab puts title lines above it; defaults to the first line.
 */
export function parseCsv(text: string, isHeader?: (cells: string[]) => boolean): CsvTable {
  const clean = text.replace(/^\uFEFF/, '');
  const all = Papa.parse<string[]>(clean, { skipEmptyLines: false }).data;
  const found = isHeader ? all.slice(0, 20).findIndex((cells) => isHeader(cells.map((c) => c.trim()))) : 0;
  const headerAt = Math.max(found, 0);
  const headers = (all[headerAt] ?? []).map((h) => h.trim());
  const preamble = all
    .slice(0, headerAt)
    .filter((cells) => cells.some((c) => c.trim()))
    .map((cells) => cells.filter(Boolean).join(' '));
  const rows: CsvTable['rows'] = [];
  for (let i = headerAt + 1; i < all.length; i++) {
    const cells = all[i];
    if (cells.every((c) => c.trim() === '')) continue; // truly blank line
    const values: Record<string, string> = {};
    headers.forEach((h, j) => (values[h] = cells[j] ?? ''));
    // Spreadsheet row number (1-based), so the office can find it in Excel.
    rows.push({ rowNumber: i + 1, values });
  }
  return { headers, preamble, rows };
}

export type ValueParse = { ok: true; value: Measured | null } | { ok: false; error: string };

/** "6.5" -> 6.5, "<10" -> {10, '<'}, "" / "n/a" -> null, "abc" -> error. */
export function parseMeasured(rawValue: string | undefined): ValueParse {
  const s = (rawValue ?? '').trim();
  if (s === '' || /^(n\/?a|na|nd|-+|—|null)$/i.test(s)) return { ok: true, value: null };
  const m = s.match(/^([<>])?\s*(-?\d+(?:\.\d+)?|-?\.\d+)$/);
  if (!m) return { ok: false, error: `"${s}" is not a number` };
  const value = Number(m[2]);
  return { ok: true, value: m[1] ? { value, qualifier: m[1] as '<' | '>' } : { value } };
}

export function parseNumber(rawValue: string | undefined): number | null {
  const s = (rawValue ?? '').trim();
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/** US lab dates "10/3/2026" (also accepts ISO). Returns yyyy-mm-dd or null. */
export function parseDate(rawValue: string | undefined): string | null {
  const s = (rawValue ?? '').trim();
  if (!s) return null;
  let y: number, mo: number, d: number;
  const us = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (us) {
    mo = +us[1];
    d = +us[2];
    y = +us[3] < 100 ? 2000 + +us[3] : +us[3];
  } else if (iso) {
    y = +iso[1];
    mo = +iso[2];
    d = +iso[3];
  } else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
