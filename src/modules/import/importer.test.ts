import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fieldsFromGeoJSON } from 'modules/fields';
import type { ReviewItem, Sample } from 'types';
import { importLabFile } from './importer';

const fields = fieldsFromGeoJSON(JSON.parse(readFileSync('sample-data/fields.geojson', 'utf8')));
const labFile = readFileSync('sample-data/lab_results_fall_2026.csv', 'utf8');
const fieldName = (id: string) => fields.find((f) => f.id === id)!.name;

let n = 0;
const run = (text: string, existing: { samples?: Sample[]; review?: ReviewItem[] } = {}) => {
  const out = importLabFile({
    text,
    fileName: 'test.csv',
    fields,
    existingSamples: existing.samples ?? [],
    existingReview: existing.review ?? [],
    now: new Date('2026-12-01T00:00:00Z'),
    newId: () => `id${n++}`,
  });
  if (!out.ok) throw new Error(out.error);
  return out;
};

const HEADER =
  'Lab No,Sample ID,Grower,Field,Sampled By,Latitude,Longitude,Date Sampled,Report Date,pH,Buffer pH,OM (%),P (lb/A),K (lb/A),CEC (meq/100g)';

describe('importing the fall 2026 lab file', () => {
  const out = run(labFile);

  it('accounts for every row', () => {
    expect(out.record.totalRows).toBe(54);
    expect(out.samples.length + out.review.length + out.record.skipped).toBe(54);
    expect(out.rowLog).toHaveLength(54);
    expect(out.record).toMatchObject({ assigned: 51, toReview: 3, skipped: 0 });
  });

  it('places samples by GPS, not by the messy field names', () => {
    const counts: Record<string, number> = {};
    for (const s of out.samples) counts[fieldName(s.fieldId)] = (counts[fieldName(s.fieldId)] ?? 0) + 1;
    expect(counts).toEqual({
      'North 40': 9,
      'Creek Bottom': 7,
      'Home Place': 13,
      'Mill Lot': 8,
      Ridge: 9,
      Schoolhouse: 5,
    });
  });

  it('flags a sample whose label disagrees with its location', () => {
    const s = out.samples.find((x) => x.labNo === 'L2641011')!;
    expect(fieldName(s.fieldId)).toBe('Creek Bottom');
    expect(s.notes.join(' ')).toMatch(/labelled this "North 40"/);
  });

  it('sends a 0,0 point to review with a suggestion from the name', () => {
    const r = out.review.find((x) => x.draft?.labNo === 'L2641023')!;
    expect(r.reason).toBe('no-location');
    expect(fieldName(r.suggestedFieldId!)).toBe('Home Place');
  });

  it('sends a point just outside a boundary to review', () => {
    const r = out.review.find((x) => x.draft?.labNo === 'L2641043')!;
    expect(r.reason).toBe('outside-fields');
    expect(r.message).toMatch(/Nearest is Ridge/);
    expect(fieldName(r.suggestedFieldId!)).toBe('Ridge');
  });

  it('keeps the latest report when the lab re-reports a sample', () => {
    const kept = out.samples.filter((s) => s.sampleId === 'H26-010');
    expect(kept.map((s) => s.labNo)).toEqual(['L2641054']);
    const old = out.review.find((x) => x.draft?.labNo === 'L2641010')!;
    expect(old.reason).toBe('superseded');
    expect(old.message).toMatch(/K ppm 101.5 → 93.5/);
  });

  it('converts P and K from lb/A to ppm and keeps "<" values', () => {
    const s = out.samples.find((x) => x.labNo === 'L2641001')!;
    expect(s.results.pPpm).toEqual({ value: 36 });
    expect(s.results.kPpm).toEqual({ value: 133.5 });
    const low = out.samples.find((x) => x.labNo === 'L2641049')!;
    expect(low.results.pPpm).toEqual({ value: 5, qualifier: '<' });
  });

  it('keeps a blank K as missing rather than zero', () => {
    const s = out.samples.find((x) => x.labNo === 'L2641051')!;
    expect(s.results.kPpm).toBeNull();
    expect(s.notes).toContain('No K reported.');
  });

  it('does not import the same file twice', () => {
    const again = run(labFile, { samples: out.samples, review: out.review });
    expect(again.samples).toHaveLength(0);
    expect(again.review).toHaveLength(0);
    expect(again.record.skipped).toBe(54);
  });
});

describe('importer edge cases', () => {
  const row = (
    labNo: string,
    extra: Partial<Record<'lat' | 'lng' | 'pH' | 'P' | 'K' | 'report' | 'sid', string>> = {},
  ) =>
    [
      labNo,
      extra.sid ?? `S-${labNo}`,
      'Okafor Farms',
      'North 40',
      'JT',
      extra.lat ?? '40.131819',
      extra.lng ?? '-88.659457',
      '10/3/2026',
      extra.report ?? '10/22/2026',
      extra.pH ?? '6.0',
      '',
      '3',
      extra.P ?? '60',
      extra.K ?? '250',
      '12',
    ].join(',');

  it('rejects a file without the columns it needs', () => {
    const out = importLabFile({
      text: 'Name,Value\na,1',
      fileName: 'x.csv',
      fields,
      existingSamples: [],
      existingReview: [],
    });
    expect(out.ok).toBe(false);
  });

  it('reviews unreadable values instead of dropping them', () => {
    const out = run([HEADER, row('X1', { pH: 'abc' })].join('\n'));
    expect(out.review[0]).toMatchObject({ reason: 'unreadable' });
    expect(out.review[0].message).toMatch(/pH: "abc" is not a number/);
  });

  it('reviews impossible pH', () => {
    expect(run([HEADER, row('X2', { pH: '65' })].join('\n')).review[0].reason).toBe('unreadable');
  });

  it('reviews rows with no results at all', () => {
    expect(run([HEADER, row('X3', { pH: '', P: '', K: '' })].join('\n')).review[0].reason).toBe('no-results');
  });

  it('reviews a lab number repeated within the file', () => {
    const out = run([HEADER, row('X4'), row('X4', { sid: 'other' })].join('\n'));
    expect(out.samples).toHaveLength(1);
    expect(out.review[0]).toMatchObject({ reason: 'duplicate-lab-no', rowNumber: 3 });
  });

  it('reviews blank coordinates', () => {
    expect(run([HEADER, row('X5', { lat: '', lng: '' })].join('\n')).review[0].reason).toBe('no-location');
  });

  it('replaces an earlier import when a later file re-reports the sample', () => {
    const first = run([HEADER, row('X6', { sid: 'S1' })].join('\n'));
    const second = run([HEADER, row('X7', { sid: 'S1', report: '11/5/2026', K: '200' })].join('\n'), {
      samples: first.samples,
    });
    expect(second.samples.map((s) => s.labNo)).toEqual(['X7']);
    expect(second.superseded).toHaveLength(1);
    expect(second.superseded[0].sampleId).toBe(first.samples[0].id);
  });
});

describe('deleted samples', () => {
  it('stay out when the same file is imported again', () => {
    const out = importLabFile({
      text: labFile,
      fileName: 'again.csv',
      fields,
      existingSamples: [],
      existingReview: [],
      deletedLabNos: ['L2641001'],
    });
    if (!out.ok) throw new Error(out.error);
    expect(out.samples.some((s) => s.labNo === 'L2641001')).toBe(false);
    expect(out.rowLog.find((r) => r.labNo === 'L2641001')?.message).toMatch(/deleted earlier/);
  });
});

describe('messy files', () => {
  const okRow = 'X1,S1,Okafor Farms,North 40,JT,40.131819,-88.659457,10/3/2026,10/22/2026,6.0,,3,60,250,12';

  it('finds the header below a title line', () => {
    const out = run(['Harrow Agronomy soil report,,,', 'Printed 10/22/2026', HEADER, okRow].join('\n'));
    expect(out.samples).toHaveLength(1);
    expect(out.samples[0].rowNumber).toBe(4);
    expect(out.record.preamble).toEqual(['Harrow Agronomy soil report', 'Printed 10/22/2026']);
  });

  it('suggests a fix for swapped latitude and longitude', () => {
    const out = run([HEADER, okRow.replace('40.131819,-88.659457', '-88.659457,40.131819')].join('\n'));
    const r = out.review[0];
    expect(r.reason).toBe('outside-fields');
    expect(r.message).toMatch(/swapped/);
    expect(fieldName(r.suggestedFieldId!)).toBe('North 40');
    expect(r.draft).toMatchObject({ lat: 40.131819, lng: -88.659457 });
  });

  it('suggests a fix for a longitude missing its minus sign', () => {
    const out = run([HEADER, okRow.replace('-88.659457', '88.659457')].join('\n'));
    expect(out.review[0].message).toMatch(/minus sign/);
    expect(fieldName(out.review[0].suggestedFieldId!)).toBe('North 40');
  });

  it('accounts for every row of a file full of junk', () => {
    const junk = [
      HEADER,
      okRow,
      ',,,,,,,,,,,,,,', // blank in every column: ignored as an empty line
      'X2,,,,,,,,,,,,,,',
      'X3,S3,?,?,?,abc,def,??,??,7,,,,,',
      'X4,S4,Okafor Farms,North 40,JT,40.131819,-88.659457,10/3/2026,10/22/2026,6.1,,,"<",,',
      'X5,S5,Okafor Farms,North 40,JT,40.131819,-88.659457',
      okRow,
      'X6,S6,Nobody,Nowhere,JT,10,10,10/3/2026,10/22/2026,6.1,,,40,200,',
    ];
    const out = run(junk.join('\n'));
    const dataRows = junk.length - 2; // header + the all-blank line
    expect(out.record.totalRows).toBe(dataRows);
    expect(out.rowLog).toHaveLength(dataRows);
    expect(out.samples.length + out.review.length + out.record.skipped).toBe(dataRows);
    expect(out.rowLog.every((r) => r.message)).toBe(true);
  });
});

describe('re-sent lab numbers', () => {
  const first = run(labFile);

  it('reviews a lab number that comes back with different results', () => {
    const corrected = labFile.replace(
      'L2641001,H26-001,Okafor Farms,North 40,JT,40.131819,-88.659457,10/3/2026,10/22/2026,5.9',
      'L2641001,H26-001,Okafor Farms,North 40,JT,40.131819,-88.659457,10/3/2026,10/22/2026,6.4',
    );
    const out = run(corrected, { samples: first.samples, review: first.review });
    expect(out.review).toHaveLength(1);
    expect(out.review[0]).toMatchObject({ reason: 'changed-resend' });
    expect(out.review[0].message).toMatch(/pH 5.9 → 6.4/);
    expect(fieldName(out.review[0].suggestedFieldId!)).toBe('North 40');
  });

  it("doesn't flag samples the office edited when the same file comes in again", () => {
    const edited = first.samples.map((s) =>
      s.labNo === 'L2641001' ? { ...s, results: { ...s.results, pH: { value: 7.5 } } } : s,
    );
    const out = run(labFile, { samples: edited, review: first.review });
    expect(out.review).toHaveLength(0);
  });
});
