import { readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { describe, expect, it } from 'vitest';
import { importLabFile } from 'modules/import';
import type { AppData } from 'types';
import { applyBoundaries, readBoundaries } from './boundaries';
import { fieldsFromGeoJSON } from './fields';

const geojson = readFileSync('sample-data/fields.geojson', 'utf8');
const fields = fieldsFromGeoJSON(JSON.parse(geojson));
const out = importLabFile({
  text: readFileSync('sample-data/lab_results_fall_2026.csv', 'utf8'),
  fileName: 'x.csv',
  fields,
  existingSamples: [],
  existingReview: [],
});
if (!out.ok) throw new Error(out.error);
const data: AppData = { version: 1, fields, samples: out.samples, review: out.review, imports: [], deletedLabNos: [] };

let n = 0;
const newId = () => `b${n++}`;

function edited(change: (fc: FeatureCollection) => void) {
  const fc = JSON.parse(geojson) as FeatureCollection;
  change(fc);
  const r = readBoundaries(JSON.stringify(fc));
  if (!r.ok) throw new Error(r.error);
  return r.fields;
}

describe('readBoundaries', () => {
  it.each([
    ['nope', /valid JSON/],
    ['{"type":"Feature"}', /FeatureCollection/],
    ['{"type":"FeatureCollection","features":[]}', /no field boundaries/],
  ])('rejects %s', (text, error) => {
    const r = readBoundaries(text);
    expect(!r.ok && r.error).toMatch(error);
  });
});

describe('applyBoundaries', () => {
  it('changes nothing when the boundaries are the same', () => {
    const r = applyBoundaries(data, fields, newId);
    expect([r.added, r.updated, r.removed, r.moved, r.toReview].map((a) => a.length)).toEqual([0, 0, 0, 0, 0]);
    expect(r.data.samples).toHaveLength(51);
  });

  it('re-places GPS samples when a field is renamed', () => {
    const next = edited((fc) => (fc.features[1].properties!.Field = 'Creek Bottom South'));
    const r = applyBoundaries(data, next, newId);
    expect(r.added.map((f) => f.name)).toEqual(['Creek Bottom South']);
    expect(r.removed.map((f) => f.name)).toEqual(['Creek Bottom']);
    expect(r.moved).toHaveLength(7);
    expect(r.data.samples.filter((s) => s.fieldId === 'okafor-farms--creek-bottom-south')).toHaveLength(7);
    expect(r.toReview).toHaveLength(0);
  });

  it('sends samples to review when their field disappears', () => {
    const manual = { ...data.samples[0], assignment: 'manual' as const };
    const withManual = { ...data, samples: [manual, ...data.samples.slice(1)] };
    const next = edited((fc) => (fc.features = fc.features.filter((f) => f.properties!.Field !== 'North 40')));
    const r = applyBoundaries(withManual, next, newId);
    expect(r.removed.map((f) => f.name)).toEqual(['North 40']);
    expect(r.data.samples.some((s) => s.fieldId === 'okafor-farms--north-40')).toBe(false);
    expect(r.toReview).toHaveLength(9);
    expect(r.toReview.filter((i) => i.reason === 'field-removed')).toHaveLength(1);
    expect(r.toReview.filter((i) => i.reason === 'outside-fields')).toHaveLength(8);
    // Nothing is lost: every sample is either still on a field or on the review list.
    expect(r.data.samples.length + r.toReview.length).toBe(51);
  });

  it('notices a redrawn boundary', () => {
    const next = edited((fc) => {
      const ring = (fc.features[4].geometry as GeoJSON.Polygon).coordinates[0];
      ring[3] = [ring[3][0], ring[3][1] + 0.001]; // pull Ridge's north-west corner out
    });
    expect(applyBoundaries(data, next, newId).updated.map((f) => f.name)).toEqual(['Ridge']);
  });
});
