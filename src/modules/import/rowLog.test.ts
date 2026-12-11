import { describe, expect, it } from 'vitest';
import { rowNeedsLook } from './rowLog';

describe('rowNeedsLook', () => {
  it('flags everything except rows placed without a note', () => {
    expect(rowNeedsLook({ rowNumber: 2, labNo: 'L1', outcome: 'assigned', message: '' })).toBe(false);
    expect(
      rowNeedsLook({ rowNumber: 2, labNo: 'L1', outcome: 'assigned', message: '', notes: ['No pH reported.'] }),
    ).toBe(true);
    expect(rowNeedsLook({ rowNumber: 2, labNo: 'L1', outcome: 'review', message: '' })).toBe(true);
    expect(rowNeedsLook({ rowNumber: 2, labNo: 'L1', outcome: 'skipped', message: '' })).toBe(true);
  });
});
