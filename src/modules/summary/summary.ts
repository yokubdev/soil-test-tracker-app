import { NUTRIENTS, round, shortfall, type Status, statusOf } from 'modules/targets';
import type { Field, Measured, Nutrient, Sample, SampleResults } from 'types';

const RESULT_KEY: Record<Nutrient, keyof SampleResults> = { pH: 'pH', P: 'pPpm', K: 'kPpm' };

export function resultFor(s: Sample, n: Nutrient): Measured | null {
  return s.results[RESULT_KEY[n]];
}

/**
 * Sampling happens twice a year at most: after harvest (fall) or before planting (spring).
 * January–June counts as spring, July–December as fall.
 */
export function seasonOf(s: Sample): string {
  const date = s.dateSampled ?? s.reportDate;
  if (!date) return 'Undated';
  const year = date.slice(0, 4);
  const month = Number(date.slice(5, 7));
  return `${month >= 7 ? 'Fall' : 'Spring'} ${year}`;
}

function seasonKey(season: string): number {
  const [part, year] = season.split(' ');
  if (!year) return -Infinity;
  return Number(year) * 2 + (part === 'Fall' ? 1 : 0);
}

/** Newest first; "Undated" goes last. */
export function seasons(samples: Sample[]): string[] {
  return [...new Set(samples.map(seasonOf))].sort((a, b) => seasonKey(b) - seasonKey(a));
}

export interface SeasonPoint {
  season: string;
  samples: number;
  pH: Measured | null;
  P: Measured | null;
  K: Measured | null;
}

/** Field averages per season, oldest first, for the trend chart. */
export function fieldTrend(samples: Sample[]): SeasonPoint[] {
  return seasons(samples)
    .filter((season) => season !== 'Undated')
    .reverse()
    .map((season) => {
      const inSeason = samples.filter((s) => seasonOf(s) === season);
      return {
        season,
        samples: inSeason.length,
        pH: summarizeNutrient(inSeason, 'pH').average,
        P: summarizeNutrient(inSeason, 'P').average,
        K: summarizeNutrient(inSeason, 'K').average,
      };
    });
}

export interface NutrientSummary {
  nutrient: Nutrient;
  /** Field average. With "<" values we use the detection limit, so the true average is at most this. */
  average: Measured | null;
  status: Status;
  samplesBelow: number;
  samplesWithValue: number;
  min: Measured | null;
  max: Measured | null;
  shortfall: number;
}

export interface FieldSummary {
  field: Field;
  samples: Sample[];
  nutrients: Record<Nutrient, NutrientSummary>;
  needs: Nutrient[];
  /** On target on average, but with some samples below: worth a look, e.g. for variable-rate application. */
  lowSpots: Nutrient[];
  score: number;
}

export function summarizeNutrient(samples: Sample[], nutrient: Nutrient): NutrientSummary {
  const values = samples.map((s) => resultFor(s, nutrient)).filter((m): m is Measured => m != null);
  if (values.length === 0)
    return {
      nutrient,
      average: null,
      status: 'unknown',
      samplesBelow: 0,
      samplesWithValue: 0,
      min: null,
      max: null,
      shortfall: 0,
    };
  const mean = values.reduce((sum, m) => sum + m.value, 0) / values.length;
  const censored = values.some((m) => m.qualifier === '<');
  const average: Measured = { value: round(mean, nutrient === 'pH' ? 2 : 1), ...(censored && { qualifier: '<' }) };
  const status = statusOf(average, nutrient);
  return {
    nutrient,
    average,
    status,
    samplesBelow: values.filter((m) => statusOf(m, nutrient) === 'below').length,
    samplesWithValue: values.length,
    min: values.reduce((a, b) => (b.value < a.value ? b : a)),
    max: values.reduce((a, b) => (b.value > a.value ? b : a)),
    shortfall: status === 'below' ? shortfall(average.value, nutrient) : 0,
  };
}

export function summarizeField(field: Field, samples: Sample[]): FieldSummary {
  const nutrients = Object.fromEntries(NUTRIENTS.map((n) => [n, summarizeNutrient(samples, n)])) as Record<
    Nutrient,
    NutrientSummary
  >;
  const needs = NUTRIENTS.filter((n) => nutrients[n].status === 'below');
  const lowSpots = NUTRIENTS.filter((n) => !needs.includes(n) && nutrients[n].samplesBelow > 0);
  const score = needs.reduce((sum, n) => sum + nutrients[n].shortfall, 0);
  return { field, samples, nutrients, needs, lowSpots, score };
}

/**
 * The "needs attention" order:
 *   1. Sum each field's shortfalls (see `shortfall` in targets.ts); biggest total first.
 *   2. Ties go to the bigger field, since more acres are affected.
 * With a nutrient filter, only that nutrient's shortfall counts.
 */
export function needsAttention(summaries: FieldSummary[], only?: Nutrient): FieldSummary[] {
  return summaries
    .filter((s) => (only ? s.needs.includes(only) : s.needs.length > 0))
    .sort((a, b) => priorityOf(b, only) - priorityOf(a, only) || b.field.acres - a.field.acres);
}

/** The overall score, or the shortfall on one nutrient when the list is filtered to it. */
export function priorityOf(s: FieldSummary, only?: Nutrient): number {
  return only ? s.nutrients[only].shortfall : s.score;
}

export type Severity = 'urgent' | 'below' | 'ok' | 'unsampled';

/**
 * For colouring fields on the map. "Urgent" means a priority of 0.75 or more,
 * i.e. three quarters of a target range short in total.
 */
export function severityOf(s: FieldSummary): Severity {
  if (s.samples.length === 0) return 'unsampled';
  if (s.needs.length === 0) return 'ok';
  return s.score >= URGENT_SCORE ? 'urgent' : 'below';
}

export const URGENT_SCORE = 0.75;

const SEVERITY_ORDER: Record<Severity, number> = { urgent: 0, below: 1, unsampled: 2, ok: 3 };

/** Worst first, then by priority score, then bigger fields first. */
export function bySeverity(summaries: FieldSummary[]): FieldSummary[] {
  return [...summaries].sort(
    (a, b) =>
      SEVERITY_ORDER[severityOf(a)] - SEVERITY_ORDER[severityOf(b)] ||
      b.score - a.score ||
      b.field.acres - a.field.acres,
  );
}

/** Short label for a field's needs: "Needs lime · Low P", "On target" or "No samples". */
export function needsText(s: FieldSummary): string {
  if (s.samples.length === 0) return 'No samples';
  if (s.needs.length === 0) return 'On target';
  return s.needs.map((n) => (n === 'pH' ? 'Needs lime' : `Low ${n}`)).join(' · ');
}
