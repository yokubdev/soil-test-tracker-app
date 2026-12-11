import type { Tone } from 'components/values';
import type { ReviewReason } from 'types';

export const REASON: Record<ReviewReason, { label: string; tone: Tone }> = {
  'no-location': { label: 'No usable GPS', tone: 'red' },
  'outside-fields': { label: 'GPS outside all fields', tone: 'orange' },
  'ambiguous-location': { label: 'On a boundary line', tone: 'orange' },
  'duplicate-lab-no': { label: 'Duplicate lab number', tone: 'gray' },
  'changed-resend': { label: 'Lab sent new values', tone: 'orange' },
  'field-removed': { label: 'Field no longer exists', tone: 'red' },
  superseded: { label: 'Replaced by a newer report', tone: 'gray' },
  unreadable: { label: "Couldn't read", tone: 'red' },
  'no-results': { label: 'No results', tone: 'red' },
};
