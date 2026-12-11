import type { MultiPolygon, Polygon } from 'geojson';

/** A lab value. `qualifier: '<'` means the lab reported "below detection", e.g. "<10". */
export interface Measured {
  value: number;
  qualifier?: '<' | '>';
}

export type Nutrient = 'pH' | 'P' | 'K';

export interface Field {
  id: string;
  grower: string;
  name: string;
  geometry: Polygon | MultiPolygon;
  /** Computed from the boundary (the export lost the acres). */
  acres: number;
}

export interface SampleResults {
  pH: Measured | null;
  bufferPH: Measured | null;
  omPct: Measured | null;
  /** Stored in ppm. The lab sends lb/A; we convert on import (see units.ts). */
  pPpm: Measured | null;
  kPpm: Measured | null;
  cec: Measured | null;
}

export interface HistoryEntry {
  at: string;
  action: 'imported' | 'edited' | 'moved' | 'assigned' | 'restored';
  detail: string;
}

export interface Sample {
  id: string;
  labNo: string;
  sampleId: string;
  fieldId: string;
  /** What the lab wrote, kept verbatim for traceability. */
  growerLabel: string;
  fieldLabel: string;
  sampledBy: string;
  lat: number | null;
  lng: number | null;
  dateSampled: string | null; // ISO yyyy-mm-dd
  reportDate: string | null;
  results: SampleResults;
  /** Results exactly as the lab sent them, kept when the office edits `results`. */
  labResults?: SampleResults;
  /** How the sample got onto its field. */
  assignment: 'location' | 'manual';
  /** Things the office should know about this row, e.g. the lab's field name disagrees with the GPS point. */
  notes: string[];
  importId: string;
  rowNumber: number;
  raw: Record<string, string>;
  history: HistoryEntry[];
}

export type ReviewReason =
  | 'no-location'
  | 'outside-fields'
  | 'ambiguous-location'
  | 'duplicate-lab-no'
  | 'changed-resend'
  | 'field-removed'
  | 'superseded'
  | 'unreadable'
  | 'no-results';

export interface ReviewItem {
  id: string;
  importId: string;
  rowNumber: number;
  reason: ReviewReason;
  message: string;
  /** Parsed version of the row when it could be parsed, so it can be assigned in one click. */
  draft: Omit<Sample, 'id' | 'fieldId' | 'assignment' | 'history'> | null;
  suggestedFieldId: string | null;
  raw: Record<string, string>;
  status: 'open' | 'dismissed';
  createdAt: string;
}

export interface ImportRecord {
  id: string;
  fileName: string;
  importedAt: string;
  totalRows: number;
  assigned: number;
  toReview: number;
  skipped: number;
  withNotes: number;
  /** Lines above the header row that aren't data, e.g. a report title. */
  preamble?: string[];
  /** Lab numbers that were already in the system and therefore not imported again. */
  skippedLabNos: string[];
  /** Existing samples that a newer report in this file replaced (moved to review). */
  supersededLabNos: string[];
}

export interface AppData {
  version: 1;
  fields: Field[];
  samples: Sample[];
  review: ReviewItem[];
  imports: ImportRecord[];
  /** Lab numbers the office deleted, so re-importing the same file doesn't bring them back. */
  deletedLabNos: string[];
}
