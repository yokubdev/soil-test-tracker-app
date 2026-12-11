import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { fieldsFromGeoJSON } from 'modules/fields';
import { importLabFile } from 'modules/import';
import { needsAttention, summarizeField } from 'modules/summary';
import { needsAttentionCsv, samplesCsv, toCsv } from './export';

describe('toCsv', () => {
  it('quotes commas, quotes and line breaks', () => {
    expect(toCsv([['a,b', 'say "hi"', 'two\nlines', 3, null]])).toBe('"a,b","say ""hi""","two\nlines",3,\r\n');
  });

  it('stops spreadsheets running text as a formula', () => {
    expect(toCsv([['=HYPERLINK("x")', '+1', '-2', -2]])).toBe(`"'=HYPERLINK(""x"")",'+1,'-2,-2\r\n`);
  });
});

describe('exports from the fall 2026 file', () => {
  const fields = fieldsFromGeoJSON(JSON.parse(readFileSync('sample-data/fields.geojson', 'utf8')));
  const out = importLabFile({
    text: readFileSync('sample-data/lab_results_fall_2026.csv', 'utf8'),
    fileName: 'x.csv',
    fields,
    existingSamples: [],
    existingReview: [],
  });
  if (!out.ok) throw new Error(out.error);
  const summaries = fields.map((f) =>
    summarizeField(
      f,
      out.samples.filter((s) => s.fieldId === f.id),
    ),
  );

  it('writes the ranked needs list', () => {
    const lines = needsAttentionCsv(needsAttention(summaries)).trim().split('\r\n');
    expect(lines[0]).toBe('Rank,Grower,Field,Acres,Samples,pH,P ppm,K ppm,Needs,Priority');
    expect(lines[1]).toBe('1,Whitlow Family Farm,Schoolhouse,16.9,5,6.5,<5,143,Phosphorus,1.25');
    expect(lines).toHaveLength(6);
  });

  it('writes one line per sample with blanks for missing values', () => {
    const csv = samplesCsv(out.samples, (id) => fields.find((f) => f.id === id)!.name);
    const row = csv.split('\r\n').find((l) => l.includes('L2641051'))!;
    expect(row).toContain(',<5.0,,'); // P below detection, K blank
  });
});
