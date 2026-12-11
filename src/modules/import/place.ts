import {
  fieldsContaining,
  guessCoordinateFix,
  isUsableCoordinate,
  nearestField,
  suggestFieldByName,
} from 'modules/fields';
import type { Field, Sample } from 'types';
import { notesFor } from './notes';
import type { ImportRun, ParsedRow } from './run';

/** Puts each row on the field its GPS point falls inside, or sends it to review with a reason. */
export function placeRows(rows: ParsedRow[], run: ImportRun, fields: Field[], fileName: string) {
  for (const row of rows) {
    const field = locate(row, run, fields);
    if (field) place(row, field, run, fileName);
  }
}

/** Returns the one field the point is in; otherwise files the row for review and returns null. */
function locate(row: ParsedRow, run: ImportRun, fields: Field[]): Field | null {
  const d = row.draft;
  const byName = suggestFieldByName(fields, d.growerLabel, d.fieldLabel);
  const nameHint = byName ? ` The lab's label "${d.fieldLabel}" points to ${byName.name} (${byName.grower}).` : '';

  if (!isUsableCoordinate(d.lat, d.lng)) {
    const where = d.lat == null || d.lng == null ? 'is blank' : `is (${d.lat}, ${d.lng})`;
    run.toReview(row, 'no-location', `No usable GPS point: the location ${where}.${nameHint}`, byName);
    return null;
  }
  const lng = d.lng!;
  const hits = fieldsContaining(fields, d.lat, lng);
  if (hits.length === 1) return hits[0];

  if (hits.length > 1) {
    run.toReview(
      row,
      'ambiguous-location',
      `The GPS point sits on the line between ${hits.map((h) => h.name).join(' and ')}.${nameHint}`,
      byName && hits.includes(byName) ? byName : null,
    );
    return null;
  }

  const original = `(${d.lat}, ${lng})`;
  const fix = guessCoordinateFix(fields, d.lat, lng);
  if (fix) {
    row.draft = { ...d, lat: fix.lat, lng: fix.lng, notes: [`GPS corrected from ${original}: ${fix.what}.`] };
    run.toReview(
      row,
      'outside-fields',
      `The GPS point ${original} is outside every field, but ${fix.what}. Corrected, it falls inside ${fix.field.name}.${nameHint}`,
      fix.field,
    );
    return null;
  }
  const near = nearestField(fields, d.lat, lng);
  const nearText = near ? ` Nearest is ${near.field.name}, about ${Math.round(near.meters)} m away.` : '';
  run.toReview(
    row,
    'outside-fields',
    `The GPS point ${original} is outside every field boundary.${nearText}${nameHint}`,
    byName ?? (near && near.meters < 100 ? near.field : null),
  );
  return null;
}

function place(row: ParsedRow, field: Field, run: ImportRun, fileName: string) {
  const d = row.draft;
  const notes = notesFor(d, field);
  const sample: Sample = {
    ...d,
    labResults: d.results,
    notes,
    id: run.newId(),
    fieldId: field.id,
    assignment: 'location',
    history: [
      {
        at: run.now,
        action: 'imported',
        detail: `Imported from ${fileName}, row ${row.rowNumber}; placed on ${field.name} by GPS.`,
      },
    ],
  };
  run.samples.push(sample);
  run.rowLog.push({
    rowNumber: row.rowNumber,
    labNo: d.labNo,
    outcome: 'assigned',
    fieldId: field.id,
    message: `Placed on ${field.name} (${field.grower}) by GPS point.`,
    notes,
  });
}
