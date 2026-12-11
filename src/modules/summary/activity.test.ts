import { describe, expect, it } from 'vitest';
import type { Sample } from 'types';
import { recentActivity } from './activity';

const sample = (labNo: string, history: Sample['history']): Sample =>
  ({ labNo, sampleId: '', history }) as unknown as Sample;

describe('recentActivity', () => {
  it('groups imports by file and lists edits newest first', () => {
    const items = recentActivity([
      sample('L1', [{ at: '2026-10-01T10:00:00Z', action: 'imported', detail: 'Imported from fall.csv, row 2' }]),
      sample('L2', [
        { at: '2026-10-01T10:00:00Z', action: 'imported', detail: 'Imported from fall.csv, row 3' },
        { at: '2026-10-05T09:00:00Z', action: 'edited', detail: 'pH 6.1 → 6.3' },
      ]),
    ]);
    expect(items).toEqual([
      { at: '2026-10-05T09:00:00Z', text: 'L2 edited: pH 6.1 → 6.3', file: '', kind: 'edit' },
      { at: '2026-10-01T10:00:00Z', text: '2 samples imported', file: 'fall.csv', kind: 'import' },
    ]);
  });

  it('keeps only the latest few', () => {
    const history = Array.from({ length: 9 }, (_, i) => ({
      at: `2026-10-0${i + 1}T00:00:00Z`,
      action: 'edited' as const,
      detail: `change ${i}`,
    }));
    expect(recentActivity([sample('L1', history)], 3).map((i) => i.text)).toEqual([
      'L1 edited: change 8',
      'L1 edited: change 7',
      'L1 edited: change 6',
    ]);
  });
});
