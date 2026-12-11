import type { Field, ImportRecord, ReviewItem, ReviewReason, Sample } from 'types';

export type Draft = NonNullable<ReviewItem['draft']>;

export interface ImportInput {
  text: string;
  fileName: string;
  fields: Field[];
  existingSamples: Sample[];
  existingReview: ReviewItem[];
  deletedLabNos?: string[];
  now?: Date;
  newId?: () => string;
}

export interface ImportSuccess {
  ok: true;
  record: ImportRecord;
  samples: Sample[];
  review: ReviewItem[];
  /** Existing samples replaced by a newer report in this file; the store moves them to review. */
  superseded: { sampleId: string; review: ReviewItem }[];
  /** One line per row, so the import screen can show exactly where every row went. */
  rowLog: RowLogEntry[];
}

export type ImportOutcome = { ok: false; error: string } | ImportSuccess;

export interface RowLogEntry {
  rowNumber: number;
  labNo: string;
  outcome: 'assigned' | 'review' | 'skipped';
  fieldId?: string;
  reason?: ReviewReason;
  message: string;
  notes?: string[];
}
