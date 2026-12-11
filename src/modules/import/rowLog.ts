import type { ImportSuccess, RowLogEntry } from './types';

/** Anything that didn't land cleanly on a field: review, skipped, or placed with a note. */
export function rowNeedsLook(r: RowLogEntry): boolean {
  return r.outcome !== 'assigned' || !!r.notes?.length;
}

/**
 * The row log doesn't repeat the sample ID and the lab's field name, so look
 * them up from what was parsed, by row number.
 */
export function parsedRows(outcome: ImportSuccess): Map<number, { sampleId: string; fieldLabel: string }> {
  const rows = new Map<number, { sampleId: string; fieldLabel: string }>();
  for (const s of outcome.samples) rows.set(s.rowNumber, s);
  for (const r of outcome.review) if (r.draft) rows.set(r.rowNumber, r.draft);
  return rows;
}
