import { describe, expect, it } from 'vitest';
import type { AppData } from 'types';
import { createBackup, readBackup } from './backup';

const data: AppData = { version: 1, fields: [], samples: [], review: [], imports: [], deletedLabNos: ['L1'] };

describe('backup', () => {
  it('round-trips', () => {
    const r = readBackup(createBackup(data, new Date('2026-12-01T00:00:00Z')));
    expect(r).toEqual({ ok: true, data, exportedAt: '2026-12-01T00:00:00.000Z' });
  });

  it.each([
    ['not json', /valid JSON/],
    ['{"hello":1}', /isn't a Harrow/],
    ['{"app":"harrow-soil-tests","data":{"version":2}}', /newer version/],
    ['{"app":"harrow-soil-tests","data":{"version":1,"fields":[]}}', /"samples" is missing/],
  ])('rejects %s', (text, error) => {
    const r = readBackup(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(error);
  });

  it('fills in fields added after older backups', () => {
    const { deletedLabNos: _, ...old } = data;
    const r = readBackup(JSON.stringify({ app: 'harrow-soil-tests', data: old }));
    expect(r.ok && r.data.deletedLabNos).toEqual([]);
  });
});
