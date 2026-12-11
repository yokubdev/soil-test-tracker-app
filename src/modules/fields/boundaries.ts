import type { FeatureCollection } from 'geojson';
import { notesFor } from 'modules/import';
import type { AppData, Field, ReviewItem, Sample } from 'types';
import { fieldsContaining, fieldsFromGeoJSON, isUsableCoordinate } from './fields';

export type BoundaryParse = { ok: true; fields: Field[] } | { ok: false; error: string };

export function readBoundaries(text: string): BoundaryParse {
  let fc: FeatureCollection;
  try {
    fc = JSON.parse(text);
  } catch {
    return { ok: false, error: "This isn't a GeoJSON file (it isn't valid JSON)." };
  }
  if (fc?.type !== 'FeatureCollection' || !Array.isArray(fc.features)) {
    return { ok: false, error: 'Expected a GeoJSON FeatureCollection, as exported from the mapping program.' };
  }
  const fields = fieldsFromGeoJSON(fc);
  if (fields.length === 0) return { ok: false, error: 'The file has no field boundaries (polygons) in it.' };
  return { ok: true, fields };
}

export interface BoundaryChange {
  data: AppData;
  added: Field[];
  updated: Field[];
  removed: Field[];
  /** Samples placed by GPS that now fall in a different field. */
  moved: { sample: Sample; from: string; to: string }[];
  toReview: ReviewItem[];
}

/**
 * Swap in a new set of field boundaries. Samples that were placed by GPS are placed again;
 * samples someone placed by hand keep their field if it still exists. Anything that can't be
 * placed goes to the review list, so a boundary update never loses samples.
 */
export function applyBoundaries(data: AppData, fields: Field[], newId: () => string, now = new Date()): BoundaryChange {
  const before = new Map(data.fields.map((f) => [f.id, f]));
  const after = new Map(fields.map((f) => [f.id, f]));
  const added = fields.filter((f) => !before.has(f.id));
  const updated = fields.filter((f) => {
    const old = before.get(f.id);
    return old && JSON.stringify(old.geometry) !== JSON.stringify(f.geometry);
  });
  const removed = data.fields.filter((f) => !after.has(f.id));

  const samples: Sample[] = [];
  const moved: BoundaryChange['moved'] = [];
  const toReview: ReviewItem[] = [];
  const at = now.toISOString();

  const sendToReview = (s: Sample, reason: ReviewItem['reason'], message: string, suggested: string | null) => {
    const { id: _id, fieldId: _f, assignment: _a, history: _h, ...draft } = s;
    toReview.push({
      id: newId(),
      importId: s.importId,
      rowNumber: s.rowNumber,
      reason,
      message,
      draft,
      suggestedFieldId: suggested,
      raw: s.raw,
      status: 'open',
      createdAt: at,
    });
  };

  for (const s of data.samples) {
    const current = before.get(s.fieldId);
    const name = current?.name ?? 'its field';
    if (s.assignment === 'manual' || !isUsableCoordinate(s.lat, s.lng)) {
      if (after.has(s.fieldId)) samples.push(s);
      else sendToReview(s, 'field-removed', `${name} isn't in the new boundaries file.`, null);
      continue;
    }
    const hits = fieldsContaining(fields, s.lat, s.lng!);
    if (hits.length !== 1) {
      const where = hits.length
        ? `on the line between ${hits.map((h) => h.name).join(' and ')}`
        : 'outside every field';
      sendToReview(
        s,
        hits.length ? 'ambiguous-location' : 'outside-fields',
        `With the new boundaries, the GPS point is ${where}. It was on ${name}.`,
        after.has(s.fieldId) ? s.fieldId : null,
      );
      continue;
    }
    const field = hits[0];
    if (field.id === s.fieldId) {
      samples.push({ ...s, notes: notesFor(s, field) });
      continue;
    }
    moved.push({ sample: s, from: name, to: field.name });
    samples.push({
      ...s,
      fieldId: field.id,
      notes: notesFor(s, field),
      history: [
        ...s.history,
        { at, action: 'moved', detail: `Boundaries updated: moved from ${name} to ${field.name}.` },
      ],
    });
  }

  return {
    data: { ...data, fields, samples, review: [...data.review, ...toReview] },
    added,
    updated,
    removed,
    moved,
    toReview,
  };
}
