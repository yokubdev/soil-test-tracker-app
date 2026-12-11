import { describe, expect, it } from 'vitest';
import type { Field, Sample } from 'types';
import { attentionDetail, attentionTitle } from './banner';
import { summarizeField } from './summary';

const field: Field = { id: 'f', grower: 'G', name: 'North', acres: 40, geometry: { type: 'Polygon', coordinates: [] } };

const sample = (pH: number, p: number, k: number): Sample =>
  ({
    id: Math.random().toString(),
    fieldId: 'f',
    results: { pH: { value: pH }, pPpm: { value: p }, kPpm: { value: k }, bufferPH: null, omPct: null, cec: null },
  }) as Sample;

describe('attention banner', () => {
  it('names every low nutrient and says when the whole field is low', () => {
    const s = summarizeField(field, [sample(6.5, 10, 80), sample(6.6, 12, 90)]);
    expect(attentionTitle(s.needs, s.nutrients)).toBe('Phosphorus and potash are below target across the whole field');
    expect(attentionDetail(s.needs, s.nutrients)).toBe(
      '2 of 2 P results are low, the lowest 10. 2 of 2 K results are low, the lowest 80. pH is on target.',
    );
  });

  it('keeps pH lower case at the start of a sentence', () => {
    const s = summarizeField(field, [sample(5.5, 40, 140), sample(6.4, 40, 140)]);
    expect(attentionTitle(s.needs, s.nutrients)).toBe('pH is below target');
  });
});
