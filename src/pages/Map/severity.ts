import type { Tone } from 'components/values';
import type { Severity } from 'modules/summary';

export const SEVERITY_BAR: Record<Severity, string> = {
  urgent: 'bg-red-500',
  below: 'bg-amber-500',
  ok: 'bg-green-500',
  unsampled: 'bg-zinc-400',
};

export const SEVERITY_TONE: Record<Severity, Tone> = { urgent: 'red', below: 'amber', ok: 'green', unsampled: 'gray' };
