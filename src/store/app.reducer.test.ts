import { readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { beforeEach, describe, expect, it } from 'vitest';
import { importLabFile } from 'modules/import';
import type { AppData } from 'types';
import { createReducer, initialData } from './app.reducer';

const boundaries = JSON.parse(readFileSync('sample-data/fields.geojson', 'utf8')) as FeatureCollection;
const labFile = readFileSync('sample-data/lab_results_fall_2026.csv', 'utf8');
const reducer = createReducer(boundaries, () => '2026-12-01T00:00:00.000Z');

function imported(state: AppData) {
  const outcome = importLabFile({
    text: labFile,
    fileName: 'fall.csv',
    fields: state.fields,
    existingSamples: state.samples,
    existingReview: state.review,
    deletedLabNos: state.deletedLabNos,
  });
  if (!outcome.ok) throw new Error(outcome.error);
  return reducer(state, { type: 'import', outcome });
}

let state: AppData;
const sample = (labNo: string) => state.samples.find((s) => s.labNo === labNo)!;

beforeEach(() => {
  state = imported(initialData(boundaries));
});

describe('app state', () => {
  it('imports samples and review items', () => {
    expect(state.samples).toHaveLength(51);
    expect(state.review).toHaveLength(3);
    expect(state.imports).toHaveLength(1);
  });

  it('edits results, keeps the lab values and logs the change', () => {
    const s = sample('L2641001');
    state = reducer(state, {
      type: 'editResults',
      sampleId: s.id,
      results: { ...s.results, pH: { value: 6.4 } },
      detail: 'pH 5.9 → 6.4',
    });
    expect(sample('L2641001').results.pH).toEqual({ value: 6.4 });
    expect(sample('L2641001').labResults?.pH).toEqual({ value: 5.9 });
    expect(sample('L2641001').history.at(-1)).toMatchObject({ action: 'edited', detail: 'pH 5.9 → 6.4' });
  });

  it('moving a sample to its labelled field clears the mismatch note', () => {
    const s = sample('L2641011'); // labelled North 40, GPS in Creek Bottom
    expect(s.notes.join()).toMatch(/doesn't match Creek Bottom/);
    state = reducer(state, { type: 'move', sampleId: s.id, fieldId: 'okafor-farms--north-40', detail: '' });
    const moved = sample('L2641011');
    expect(moved.assignment).toBe('manual');
    expect(moved.notes.join()).not.toMatch(/doesn't match/);
    expect(moved.notes.join()).toMatch(/GPS point is \d+ m outside North 40/);
  });

  it('deletes with undo, and a re-import does not bring it back', () => {
    const s = sample('L2641001');
    state = reducer(state, { type: 'delete', sampleId: s.id });
    expect(state.samples).toHaveLength(50);
    state = imported(state);
    expect(state.samples).toHaveLength(50);

    state = reducer(state, { type: 'restore', sample: s });
    expect(state.samples).toHaveLength(51);
    expect(state.deletedLabNos).toEqual([]);
  });

  it('places a review row on a field', () => {
    const item = state.review.find((r) => r.reason === 'no-location')!;
    state = reducer(state, { type: 'assign', reviewId: item.id, fieldId: item.suggestedFieldId!, detail: 'by hand' });
    expect(state.review).toHaveLength(2);
    expect(sample('L2641023')).toMatchObject({ fieldId: 'brandt-bros--home-place', assignment: 'manual' });
  });

  it('a corrected re-send replaces the earlier result when placed', () => {
    const before = sample('L2641001');
    const outcome = importLabFile({
      text: labFile.replace(',10/22/2026,5.9,6.62', ',10/22/2026,6.4,6.62'),
      fileName: 'corrected.csv',
      fields: state.fields,
      existingSamples: state.samples,
      existingReview: state.review,
    });
    if (!outcome.ok) throw new Error(outcome.error);
    state = reducer(state, { type: 'import', outcome });
    const item = state.review.find((r) => r.reason === 'changed-resend')!;
    state = reducer(state, { type: 'assign', reviewId: item.id, fieldId: before.fieldId, detail: '' });
    expect(state.samples.filter((s) => s.labNo === 'L2641001')).toHaveLength(1);
    expect(sample('L2641001').results.pH).toEqual({ value: 6.4 });
  });

  it('dismisses and reopens without losing the row', () => {
    const id = state.review[0].id;
    state = reducer(state, { type: 'dismiss', reviewId: id });
    expect(state.review.find((r) => r.id === id)?.status).toBe('dismissed');
    state = reducer(state, { type: 'reopen', reviewId: id });
    expect(state.review.find((r) => r.id === id)?.status).toBe('open');
  });

  it('restores a backup in place of the current data', () => {
    const backup = structuredClone(state);
    state = reducer(state, { type: 'reset' });
    state = reducer(state, { type: 'restoreBackup', data: backup });
    expect(state).toEqual(backup);
  });

  it('replaces field boundaries and re-places GPS samples', () => {
    const renamed = state.fields.map((f) =>
      f.name === 'Ridge' ? { ...f, id: 'whitlow-family-farm--ridge-west', name: 'Ridge West' } : f,
    );
    state = reducer(state, { type: 'replaceBoundaries', fields: renamed });
    expect(state.samples.filter((s) => s.fieldId === 'whitlow-family-farm--ridge-west')).toHaveLength(9);
  });

  it('reset keeps the field boundaries', () => {
    state = reducer(state, { type: 'reset' });
    expect(state.samples).toHaveLength(0);
    expect(state.fields).toHaveLength(6);
  });
});
