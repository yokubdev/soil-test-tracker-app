import type { Field, ReviewItem, ReviewReason, Sample } from 'types';
import type { Draft, ImportInput, ImportSuccess, RowLogEntry } from './types';

export interface ParsedRow {
  rowNumber: number;
  raw: Record<string, string>;
  draft: Draft;
  errors: string[];
}

/** What one import builds up as it works through the file's rows. */
export interface ImportRun {
  importId: string;
  now: string;
  newId: () => string;
  samples: Sample[];
  review: ReviewItem[];
  superseded: ImportSuccess['superseded'];
  rowLog: RowLogEntry[];
  skippedLabNos: string[];
  toReview: (row: ParsedRow, reason: ReviewReason, message: string, suggested?: Field | null) => void;
}

let counter = 0;
const defaultId = () =>
  `${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export function createRun(input: ImportInput): ImportRun {
  const newId = input.newId ?? defaultId;
  const run: ImportRun = {
    importId: newId(),
    now: (input.now ?? new Date()).toISOString(),
    newId,
    samples: [],
    review: [],
    superseded: [],
    rowLog: [],
    skippedLabNos: [],
    toReview: (row, reason, message, suggested = null) => {
      run.review.push({
        id: newId(),
        importId: run.importId,
        rowNumber: row.rowNumber,
        reason,
        message,
        draft: row.draft,
        suggestedFieldId: suggested?.id ?? null,
        raw: row.raw,
        status: 'open',
        createdAt: run.now,
      });
      run.rowLog.push({ rowNumber: row.rowNumber, labNo: row.draft.labNo, outcome: 'review', reason, message });
    },
  };
  return run;
}
