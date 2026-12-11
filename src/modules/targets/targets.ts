import type { Measured, Nutrient } from 'types';

export interface Target {
  nutrient: Nutrient;
  label: string;
  unit: string;
  min: number;
  max: number;
  /** What it means when below target. */
  need: 'lime' | 'phosphorus' | 'potash';
}

/** From the university guide, as given by Harrow Agronomy. */
export const TARGETS: Record<Nutrient, Target> = {
  pH: { nutrient: 'pH', label: 'pH', unit: '', min: 6.2, max: 7.0, need: 'lime' },
  P: { nutrient: 'P', label: 'Phosphorus (P)', unit: 'ppm', min: 30, max: 50, need: 'phosphorus' },
  K: { nutrient: 'K', label: 'Potassium (K)', unit: 'ppm', min: 120, max: 170, need: 'potash' },
};

export const NUTRIENTS: Nutrient[] = ['pH', 'P', 'K'];

export const NUTRIENT_NAME: Record<Nutrient, string> = { pH: 'pH', P: 'Phosphorus', K: 'Potash' };

/** The name as it reads mid-sentence: "pH", "phosphorus", "potash". */
export function nutrientWord(n: Nutrient): string {
  return n === 'pH' ? 'pH' : NUTRIENT_NAME[n].toLowerCase();
}

export type Status = 'below' | 'within' | 'above' | 'unknown';

export function statusOf(m: Measured | null, nutrient: Nutrient): Status {
  if (!m) return 'unknown';
  const t = TARGETS[nutrient];
  // "<10" means the true value is at most 10, so if 10 is already below target, it's below.
  if (m.qualifier === '<') return m.value <= t.min ? 'below' : 'unknown';
  if (m.qualifier === '>') return m.value >= t.max ? 'above' : 'unknown';
  if (m.value < t.min) return 'below';
  if (m.value > t.max) return 'above';
  return 'within';
}

/**
 * How far below the bottom of the target a value is, measured in
 * "target-range widths" (pH 0.8, P 20 ppm, K 50 ppm). 0 when not below.
 * This puts pH, P and K on one scale so they can be added up.
 */
export function shortfall(value: number, nutrient: Nutrient): number {
  const t = TARGETS[nutrient];
  if (value >= t.min) return 0;
  return (t.min - value) / (t.max - t.min);
}

const NEED_LABEL: Record<Nutrient, string> = { pH: 'Lime', P: 'Phosphorus', K: 'Potash' };

export function needLabel(n: Nutrient): string {
  return NEED_LABEL[n];
}

export function targetText(n: Nutrient): string {
  const t = TARGETS[n];
  const digits = n === 'pH' ? 1 : 0;
  return `${t.min.toFixed(digits)}–${t.max.toFixed(digits)}${t.unit ? ` ${t.unit}` : ''}`;
}

/** Values outside these ranges are typos, not soil. Used on import and when editing. */
export function validateResults(r: {
  pH: Measured | null;
  bufferPH: Measured | null;
  omPct: Measured | null;
  pPpm: Measured | null;
  kPpm: Measured | null;
  cec: Measured | null;
}): string[] {
  const errors: string[] = [];
  const check = (m: Measured | null, label: string, min: number, max: number) => {
    if (m && (m.value < min || m.value > max)) errors.push(`${label} ${m.value} is outside ${min}–${max}`);
  };
  check(r.pH, 'pH', 3, 10);
  check(r.bufferPH, 'Buffer pH', 3, 10);
  check(r.omPct, 'OM %', 0, 100);
  check(r.pPpm, 'P', 0, 1000);
  check(r.kPpm, 'K', 0, 2000);
  check(r.cec, 'CEC', 0, 200);
  return errors;
}
