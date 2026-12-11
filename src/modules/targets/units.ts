import type { Measured } from 'types';

/**
 * The lab reports P and K as lb/A; the university targets are in ppm.
 * For a standard 6–7 inch (≈2,000,000 lb/acre-furrow-slice) sample depth,
 * 1 ppm ≈ 2 lb/A. If the lab or sampling depth changes, change it here.
 */
export const LB_PER_ACRE_PER_PPM = 2;

export type ReportedUnit = 'ppm' | 'lb/A';

export function toPpm(m: Measured | null, unit: ReportedUnit): Measured | null {
  if (!m) return null;
  if (unit === 'ppm') return m;
  return { ...m, value: round(m.value / LB_PER_ACRE_PER_PPM, 1) };
}

export function round(n: number, digits = 1): number {
  const f = 10 ** digits;
  return Math.round(n * f) / f;
}

export function formatMeasured(m: Measured | null, digits = 1): string {
  if (!m) return '—';
  return `${m.qualifier ?? ''}${m.value.toFixed(digits)}`;
}
