import { growerMatches, labelMatchesName } from 'modules/fields';
import { formatMeasured } from 'modules/targets';
import type { Field, SampleResults } from 'types';
import type { Draft } from './types';

export function formatUsDate(iso: string | null): string {
  if (!iso) return 'unknown date';
  const [y, m, d] = iso.split('-').map(Number);
  return `${m}/${d}/${y}`;
}

/** Things worth a second look on a row we could place, without blocking it. */
export function notesFor(d: Draft, field: Field): string[] {
  const notes: string[] = [];
  if (!d.fieldLabel) notes.push('The lab left the field name blank; placed by GPS.');
  else if (!labelMatchesName(d.fieldLabel, field.name))
    notes.push(`The lab labelled this "${d.fieldLabel}", which doesn't match ${field.name}.`);
  if (d.growerLabel && !growerMatches(d.growerLabel, field.grower))
    notes.push(`The lab says grower "${d.growerLabel}", but ${field.name} belongs to ${field.grower}.`);
  const r = d.results;
  if (!r.pH) notes.push('No pH reported.');
  if (!r.pPpm) notes.push('No P reported.');
  if (!r.kPpm) notes.push('No K reported.');
  if (r.pPpm?.qualifier === '<') notes.push(`P below the lab's detection limit (${formatMeasured(r.pPpm, 0)} ppm).`);
  if (r.kPpm?.qualifier === '<') notes.push(`K below the lab's detection limit (${formatMeasured(r.kPpm, 0)} ppm).`);
  if (!d.dateSampled) notes.push('Sample date missing or unreadable.');
  return notes;
}

export function describeChanges(oldR: SampleResults, newR: SampleResults): string {
  const changes = resultChanges(oldR, newR);
  return changes.length ? ` Changed: ${changes.join(', ')}.` : ' Results are identical.';
}

export function resultChanges(oldR: SampleResults, newR: SampleResults): string[] {
  const keys: [keyof SampleResults, string][] = [
    ['pH', 'pH'],
    ['bufferPH', 'Buffer pH'],
    ['omPct', 'OM %'],
    ['pPpm', 'P ppm'],
    ['kPpm', 'K ppm'],
    ['cec', 'CEC'],
  ];
  return keys
    .filter(([k]) => formatMeasured(oldR[k], 2) !== formatMeasured(newR[k], 2))
    .map(([k, label]) => `${label} ${formatMeasured(oldR[k])} → ${formatMeasured(newR[k])}`);
}
