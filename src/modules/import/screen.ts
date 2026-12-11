import type { Field, ReviewItem, Sample } from 'types';
import { resultChanges } from './notes';
import type { ImportRun, ParsedRow } from './run';

interface Known {
  fields: Field[];
  existingSamples: Sample[];
  existingReview: ReviewItem[];
  deletedLabNos?: string[];
}

/**
 * Sends unreadable rows, rows with no results and repeated lab numbers to review,
 * skips lab numbers the tracker already has, and returns the rows left to place.
 */
export function screenRows(rows: ParsedRow[], run: ImportRun, known: Known): ParsedRow[] {
  const existingByLabNo = new Map(known.existingSamples.map((s) => [s.labNo, s]));
  const knownLabNos = new Set([
    ...existingByLabNo.keys(),
    ...known.existingReview.filter((r) => r.draft).map((r) => r.draft!.labNo),
  ]);
  const deleted = new Set(known.deletedLabNos ?? []);
  const firstRowForLabNo = new Map<string, number>();
  const candidates: ParsedRow[] = [];

  for (const row of rows) {
    const d = row.draft;
    if (row.errors.length) {
      run.toReview(row, 'unreadable', `Couldn't read this row: ${row.errors.join('; ')}.`);
      continue;
    }
    if (!d.results.pH && !d.results.pPpm && !d.results.kPpm) {
      run.toReview(row, 'no-results', 'The lab sent no pH, P or K for this sample.');
      continue;
    }
    const earlier = existingByLabNo.get(d.labNo);
    const changes = earlier ? resultChanges(earlier.labResults ?? earlier.results, d.results) : [];
    if (earlier && changes.length) {
      // Same lab number, different numbers: the lab corrected something. Don't drop it, and don't
      // silently overwrite what the office may have edited either.
      run.toReview(
        row,
        'changed-resend',
        `Lab No ${d.labNo} is already in the tracker, but this file has different results: ${changes.join(', ')}. ` +
          `Placing it replaces the earlier result.`,
        known.fields.find((f) => f.id === earlier.fieldId) ?? null,
      );
      continue;
    }
    if (knownLabNos.has(d.labNo) || deleted.has(d.labNo)) {
      run.skippedLabNos.push(d.labNo);
      run.rowLog.push({
        rowNumber: row.rowNumber,
        labNo: d.labNo,
        outcome: 'skipped',
        message: deleted.has(d.labNo)
          ? `Lab No ${d.labNo} was deleted earlier, so it wasn't added back.`
          : `Lab No ${d.labNo} is already in the tracker, so it wasn't added twice.`,
      });
      continue;
    }
    const first = firstRowForLabNo.get(d.labNo);
    if (first !== undefined) {
      run.toReview(row, 'duplicate-lab-no', `Lab No ${d.labNo} also appears on row ${first} of this file.`);
      continue;
    }
    firstRowForLabNo.set(d.labNo, row.rowNumber);
    candidates.push(row);
  }
  return candidates;
}
