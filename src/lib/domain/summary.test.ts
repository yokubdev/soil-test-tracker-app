import { describe, expect, it } from 'vitest'
import type { Field, Measured, Sample } from './types'
import { needsAttention, summarizeField, summarizeNutrient } from './summary'
import { shortfall, statusOf } from './targets'

const field = (name: string, acres: number): Field => ({
  id: name,
  grower: 'G',
  name,
  acres,
  geometry: { type: 'Polygon', coordinates: [] },
})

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
  }) as Sample

describe('targets', () => {
  it('classifies against the university ranges', () => {
    expect(statusOf({ value: 6.1 }, 'pH')).toBe('below')
    expect(statusOf({ value: 6.2 }, 'pH')).toBe('within')
    expect(statusOf({ value: 55 }, 'P')).toBe('above')
    expect(statusOf(null, 'K')).toBe('unknown')
  })

  it('treats "<5" as below a 30 ppm target', () => {
    expect(statusOf({ value: 5, qualifier: '<' }, 'P')).toBe('below')
    expect(statusOf({ value: 40, qualifier: '<' }, 'P')).toBe('unknown')
  })

  it('measures shortfall in target-range widths', () => {
    expect(shortfall(5.8, 'pH')).toBeCloseTo(0.5)
    expect(shortfall(20, 'P')).toBeCloseTo(0.5)
    expect(shortfall(95, 'K')).toBeCloseTo(0.5)
    expect(shortfall(6.5, 'pH')).toBe(0)
  })
})

describe('summarizeNutrient', () => {
  it('averages only samples that have a value', () => {
    const s = summarizeNutrient([sample('a', 6, 20, 100), sample('a', 6.4, 40, null)], 'K')
    expect(s.average).toEqual({ value: 100 })
    expect(s.samplesWithValue).toBe(1)
  })

  it('carries a "<" through the average', () => {
    const s = summarizeNutrient([sample('a', 6, { value: 5, qualifier: '<' }, 100)], 'P')
    expect(s.average).toEqual({ value: 5, qualifier: '<' })
    expect(s.status).toBe('below')
  })
})

describe('low spots', () => {
  it('flags a nutrient whose average is fine but has low samples', () => {
    const s = summarizeField(field('Patchy', 10), [
      sample('Patchy', 6.0, 40, 140),
      sample('Patchy', 6.6, 40, 140),
      sample('Patchy', 6.6, 40, 140),
    ])
    expect(s.needs).toEqual([])
    expect(s.lowSpots).toEqual(['pH'])
    expect(s.nutrients.pH).toMatchObject({ min: { value: 6.0 }, max: { value: 6.6 }, samplesBelow: 1 })
  })

  it('does not double-count a nutrient the field already needs', () => {
    const s = summarizeField(field('Low', 10), [sample('Low', 5.8, 40, 140)])
    expect(s.needs).toEqual(['pH'])
    expect(s.lowSpots).toEqual([])
  })
})

describe('needsAttention', () => {
  const big = field('Big', 80)
  const small = field('Small', 20)
  const fine = field('Fine', 50)
  const summaries = [
    summarizeField(small, [sample('Small', 5.8, 20, 140)]), // pH 0.5 + P 0.5 = 1.0
    summarizeField(big, [sample('Big', 6.5, 20, 140)]), // P 0.5
    summarizeField(fine, [sample('Fine', 6.5, 40, 140)]),
  ]

  it('ranks by total shortfall and leaves fine fields out', () => {
    expect(needsAttention(summaries).map((s) => s.field.name)).toEqual(['Small', 'Big'])
  })

  it('breaks ties by acres', () => {
    expect(needsAttention(summaries, 'P').map((s) => s.field.name)).toEqual(['Big', 'Small'])
  })

  it('filters to one nutrient', () => {
    expect(needsAttention(summaries, 'pH').map((s) => s.field.name)).toEqual(['Small'])
  })
})
