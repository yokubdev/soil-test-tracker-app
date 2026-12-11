import { describe, expect, it } from 'vitest';
import { mapHeaders, parseCsv, parseDate, parseMeasured } from './csv';

describe('parseCsv', () => {
  it('strips the BOM and handles CRLF and blank lines', () => {
    const t = parseCsv('﻿Lab No,pH\r\nA1,6.1\r\n\r\nA2,5.9\r\n');
    expect(t.headers).toEqual(['Lab No', 'pH']);
    expect(t.rows).toEqual([
      { rowNumber: 2, values: { 'Lab No': 'A1', pH: '6.1' } },
      { rowNumber: 4, values: { 'Lab No': 'A2', pH: '5.9' } },
    ]);
  });

  it('keeps trailing spaces in cells as sent', () => {
    const t = parseCsv('Field\ncreek bottom \n');
    expect(t.rows[0].values.Field).toBe('creek bottom ');
  });
});

describe('mapHeaders', () => {
  it('recognises the lab columns and their units', () => {
    const h = mapHeaders(['Lab No', 'Latitude', 'Longitude', 'pH', 'P (lb/A)', 'K (lb/A)', 'OM (%)', 'Mystery']);
    expect(h.columns.p).toBe('P (lb/A)');
    expect(h.columns.om).toBe('OM (%)');
    expect(h.pUnit).toBe('lb/A');
    expect(h.kUnit).toBe('lb/A');
    expect(h.unknownColumns).toEqual(['Mystery']);
  });

  it('treats P/K without a unit as ppm', () => {
    expect(mapHeaders(['P (ppm)', 'K']).pUnit).toBe('ppm');
  });
});

describe('parseMeasured', () => {
  it.each([
    ['6.5', { value: 6.5 }],
    ['<10', { value: 10, qualifier: '<' }],
    ['< 10', { value: 10, qualifier: '<' }],
    ['>300', { value: 300, qualifier: '>' }],
    ['', null],
    ['  ', null],
    ['N/A', null],
  ])('%j', (input, expected) => {
    expect(parseMeasured(input)).toEqual({ ok: true, value: expected });
  });

  it('rejects text', () => {
    expect(parseMeasured('high').ok).toBe(false);
  });
});

describe('parseDate', () => {
  it('reads US dates', () => {
    expect(parseDate('10/3/2026')).toBe('2026-10-03');
    expect(parseDate('1/2/26')).toBe('2026-01-02');
  });
  it('rejects impossible dates', () => {
    expect(parseDate('2/30/2026')).toBeNull();
    expect(parseDate('yesterday')).toBeNull();
  });
});
