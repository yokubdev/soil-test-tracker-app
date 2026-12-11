import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  fieldsContaining,
  fieldsFromGeoJSON,
  isUsableCoordinate,
  labelMatchesName,
  suggestFieldByName,
} from './fields';

const fields = fieldsFromGeoJSON(JSON.parse(readFileSync('sample-data/fields.geojson', 'utf8')));

describe('fieldsFromGeoJSON', () => {
  it('loads every boundary and computes acres', () => {
    expect(fields.map((f) => f.name)).toEqual([
      'North 40',
      'Creek Bottom',
      'Home Place',
      'Mill Lot',
      'Ridge',
      'Schoolhouse',
    ]);
    // "North 40" should come out close to 40 acres.
    expect(fields[0].acres).toBeGreaterThan(38);
    expect(fields[0].acres).toBeLessThan(43);
  });

  it('counts both parts of a multipolygon', () => {
    const mill = fields.find((f) => f.name === 'Mill Lot')!;
    expect(mill.geometry.type).toBe('MultiPolygon');
    expect(fieldsContaining(fields, 40.125794, -88.645545)).toEqual([mill]); // west block
    expect(fieldsContaining(fields, 40.126448, -88.643082)).toEqual([mill]); // east block
  });
});

describe('isUsableCoordinate', () => {
  it('rejects 0,0 and blanks', () => {
    expect(isUsableCoordinate(0, 0)).toBe(false);
    expect(isUsableCoordinate(null, -88.6)).toBe(false);
    expect(isUsableCoordinate(40.13, -88.65)).toBe(true);
  });
});

describe('labelMatchesName', () => {
  it.each([
    ['N 40', 'North 40'],
    ['north40', 'North 40'],
    ['creek bottom ', 'Creek Bottom'],
    ['CREEK BTM', 'Creek Bottom'],
    ['Home Pl.', 'Home Place'],
    ['HOME PLACE', 'Home Place'],
    ['Mill Lot W', 'Mill Lot'],
    ['Mill lot east', 'Mill Lot'],
    ['ridge field', 'Ridge'],
    ['Schoolhse', 'Schoolhouse'],
    ['School House', 'Schoolhouse'],
  ])('"%s" matches %s', (label, name) => {
    expect(labelMatchesName(label, name)).toBe(true);
  });

  it.each([
    ['North 40', 'Creek Bottom'],
    ['Ridge', 'Schoolhouse'],
    ['', 'Ridge'],
  ])('"%s" does not match %s', (label, name) => {
    expect(labelMatchesName(label, name)).toBe(false);
  });
});

describe('suggestFieldByName', () => {
  it('uses grower and field name together', () => {
    expect(suggestFieldByName(fields, 'Brandt Bros', 'Home Place')?.name).toBe('Home Place');
    expect(suggestFieldByName(fields, 'Okafor Farms', 'Home Place')).toBeNull();
    expect(suggestFieldByName(fields, 'Brandt Bros', '')).toBeNull();
  });
});
