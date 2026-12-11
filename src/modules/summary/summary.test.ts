import { describe, expect, it } from 'vitest';
import type { Field, Measured, Sample } from 'types';
import { shortfall, statusOf } from 'modules/targets';
import {
  bySeverity,
  fieldTrend,
  needsAttention,
  needsText,
  seasonOf,
  seasons,
  severityOf,
  summarizeField,
  summarizeNutrient,
} from './summary';

const field = (name: string, acres: number): Field => ({
  id: name,
  grower: 'G',
  name,
  acres,
  geometry: { type: 'Polygon', coordinates: [] },
});

const sample = (fieldId: string, pH: number | null, p: Measured | number | null, k: number | null): Sample =>
  ({
    id: Math.random().toString(),
    fieldId,
    dateSampled: '2026-10-01',
    results: {
      pH: pH == null ? null : { value: pH },
      pPpm: p == null ? null : typeof p === 'number' ? { value: p } : p,
      kPpm: k == null ? null : { value: k },
      bufferPH: null,
      omPct: null,
      cec: null,
    },
  }) as Sample;

describe('targets', () => {
  it('classifies against the university ranges', () => {
    expect(statusOf({ value: 6.1 }, 'pH')).toBe('below');
    expect(statusOf({ value: 6.2 }, 'pH')).toBe('within');
    expect(statusOf({ value: 55 }, 'P')).toBe('above');
    expect(statusOf(null, 'K')).toBe('unknown');
  });

  it('treats "<5" as below a 30 ppm target', () => {
    expect(statusOf({ value: 5, qualifier: '<' }, 'P')).toBe('below');
    expect(statusOf({ value: 40, qualifier: '<' }, 'P')).toBe('unknown');
  });

  it('measures shortfall in target-range widths', () => {
    expect(shortfall(5.8, 'pH')).toBeCloseTo(0.5);
    expect(shortfall(20, 'P')).toBeCloseTo(0.5);
    expect(shortfall(95, 'K')).toBeCloseTo(0.5);
    expect(shortfall(6.5, 'pH')).toBe(0);
  });
});

describe('summarizeNutrient', () => {
  it('averages only samples that have a value', () => {
    const s = summarizeNutrient([sample('a', 6, 20, 100), sample('a', 6.4, 40, null)], 'K');
    expect(s.average).toEqual({ value: 100 });
    expect(s.samplesWithValue).toBe(1);
  });

  it('carries a "<" through the average', () => {
    const s = summarizeNutrient([sample('a', 6, { value: 5, qualifier: '<' }, 100)], 'P');
    expect(s.average).toEqual({ value: 5, qualifier: '<' });
    expect(s.status).toBe('below');
  });
});

describe('low spots', () => {
  it('flags a nutrient whose average is fine but has low samples', () => {
    const s = summarizeField(field('Patchy', 10), [
      sample('Patchy', 6.0, 40, 140),
      sample('Patchy', 6.6, 40, 140),
      sample('Patchy', 6.6, 40, 140),
    ]);
    expect(s.needs).toEqual([]);
    expect(s.lowSpots).toEqual(['pH']);
    expect(s.nutrients.pH).toMatchObject({ min: { value: 6.0 }, max: { value: 6.6 }, samplesBelow: 1 });
  });

  it('does not double-count a nutrient the field already needs', () => {
    const s = summarizeField(field('Low', 10), [sample('Low', 5.8, 40, 140)]);
    expect(s.needs).toEqual(['pH']);
    expect(s.lowSpots).toEqual([]);
  });
});

describe('needsAttention', () => {
  const big = field('Big', 80);
  const small = field('Small', 20);
  const fine = field('Fine', 50);
  const summaries = [
    summarizeField(small, [sample('Small', 5.8, 20, 140)]), // pH 0.5 + P 0.5 = 1.0
    summarizeField(big, [sample('Big', 6.5, 20, 140)]), // P 0.5
    summarizeField(fine, [sample('Fine', 6.5, 40, 140)]),
  ];

  it('ranks by total shortfall and leaves fine fields out', () => {
    expect(needsAttention(summaries).map((s) => s.field.name)).toEqual(['Small', 'Big']);
  });

  it('breaks ties by acres', () => {
    expect(needsAttention(summaries, 'P').map((s) => s.field.name)).toEqual(['Big', 'Small']);
  });

  it('filters to one nutrient', () => {
    expect(needsAttention(summaries, 'pH').map((s) => s.field.name)).toEqual(['Small']);
  });
});

describe('seasons', () => {
  const on = (date: string | null, pH = 6.5) => ({ ...sample('f', pH, 40, 150), dateSampled: date, reportDate: null });

  it('splits the year into spring and fall by sampling month', () => {
    expect(seasonOf(on('2026-10-03'))).toBe('Fall 2026');
    expect(seasonOf(on('2027-04-12'))).toBe('Spring 2027');
    expect(seasonOf(on('2026-07-01'))).toBe('Fall 2026');
    expect(seasonOf(on(null))).toBe('Undated');
  });

  it('falls back to the report date when the sampling date is missing', () => {
    expect(seasonOf({ ...on(null), reportDate: '2025-11-02' })).toBe('Fall 2025');
  });

  it('orders seasons newest first, not alphabetically', () => {
    const list = seasons([on('2026-10-01'), on('2027-03-01'), on('2025-10-01'), on(null), on('2026-04-01')]);
    expect(list).toEqual(['Spring 2027', 'Fall 2026', 'Spring 2026', 'Fall 2025', 'Undated']);
  });
});

describe('fieldTrend', () => {
  const on = (date: string, pH: number) => ({ ...sample('f', pH, 40, 150), dateSampled: date });

  it('averages each season, oldest first, and skips undated samples', () => {
    const trend = fieldTrend([
      on('2026-10-01', 6.4),
      on('2026-10-02', 6.6),
      on('2024-10-01', 5.8),
      { ...on('2025-01-01', 9), dateSampled: null, reportDate: null },
    ]);
    expect(trend.map((p) => p.season)).toEqual(['Fall 2024', 'Fall 2026']);
    expect(trend[1]).toMatchObject({ samples: 2, pH: { value: 6.5 } });
  });
});

describe('severityOf', () => {
  it('grades fields by total shortfall', () => {
    const f = field('A', 10);
    expect(severityOf(summarizeField(f, []))).toBe('unsampled');
    expect(severityOf(summarizeField(f, [sample('a', 6.5, 40, 150)]))).toBe('ok');
    expect(severityOf(summarizeField(f, [sample('a', 6.0, 40, 150)]))).toBe('below');
    expect(severityOf(summarizeField(f, [sample('a', 6.5, { value: 5, qualifier: '<' }, 150)]))).toBe('urgent');
  });
});

describe('bySeverity', () => {
  it('lists urgent fields first and fields on target last', () => {
    const ok = summarizeField(field('Ok', 80), [sample('Ok', 6.5, 40, 150)]);
    const none = summarizeField(field('None', 90), []);
    const low = summarizeField(field('Low', 10), [sample('Low', 6.0, 40, 150)]);
    const urgent = summarizeField(field('Urgent', 5), [sample('Urgent', 6.5, 5, 150)]);
    expect(bySeverity([ok, none, low, urgent]).map((s) => s.field.name)).toEqual(['Urgent', 'Low', 'None', 'Ok']);
  });
});

describe('needsText', () => {
  it('reads like the field list chips', () => {
    expect(needsText(summarizeField(field('A', 1), []))).toBe('No samples');
    expect(needsText(summarizeField(field('A', 1), [sample('A', 6.5, 40, 150)]))).toBe('On target');
    expect(needsText(summarizeField(field('A', 1), [sample('A', 6.0, 20, 150)]))).toBe('Needs lime · Low P');
  });
});
