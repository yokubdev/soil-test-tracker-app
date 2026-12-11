import area from '@turf/area';
import booleanPointInPolygon from '@turf/boolean-point-in-polygon';
import { point } from '@turf/helpers';
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon } from 'geojson';
import type { Field } from 'types';

export const SQ_METERS_PER_ACRE = 4046.8564224;

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function pickProp(props: Record<string, unknown> | null, ...keys: string[]): string {
  if (!props) return '';
  for (const [k, v] of Object.entries(props)) {
    if (keys.includes(k.toLowerCase()) && v != null) return String(v).trim();
  }
  return '';
}

/** Turn the mapping program's GeoJSON export into fields, computing acres from the boundary. */
export function fieldsFromGeoJSON(fc: FeatureCollection): Field[] {
  const fields: Field[] = [];
  const seen = new Map<string, number>();
  for (const f of fc.features as Feature<Geometry, Record<string, unknown> | null>[]) {
    if (!f.geometry || (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon')) continue;
    const grower = pickProp(f.properties, 'grower', 'owner', 'farm') || 'Unknown grower';
    const name = pickProp(f.properties, 'field', 'name', 'field name') || 'Unnamed field';
    let id = `${slugify(grower)}--${slugify(name)}`;
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    if (n > 0) id = `${id}-${n + 1}`;
    const geometry = f.geometry as Polygon | MultiPolygon;
    fields.push({ id, grower, name, geometry, acres: acresOf(geometry) });
  }
  return fields;
}

export function acresOf(geometry: Polygon | MultiPolygon): number {
  const m2 = area({ type: 'Feature', properties: {}, geometry });
  return Math.round((m2 / SQ_METERS_PER_ACRE) * 10) / 10;
}

/** Every field whose boundary contains the point (boundary counts as inside). */
export function totalAcres(fields: Pick<Field, 'acres'>[]): number {
  return fields.reduce((sum, f) => sum + f.acres, 0);
}

export function fieldsContaining(fields: Field[], lat: number, lng: number): Field[] {
  const p = point([lng, lat]);
  return fields.filter((f) => booleanPointInPolygon(p, f.geometry));
}

/** Distance in metres from a point to the nearest field edge, using a flat-earth approximation (fine at field scale). */
export function nearestField(fields: Field[], lat: number, lng: number): { field: Field; meters: number } | null {
  const mPerDegLat = 111_320;
  const mPerDegLng = 111_320 * Math.cos((lat * Math.PI) / 180);
  let best: { field: Field; meters: number } | null = null;
  for (const field of fields) {
    const polygons = field.geometry.type === 'Polygon' ? [field.geometry.coordinates] : field.geometry.coordinates;
    for (const ring of polygons.flat()) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [ax, ay] = [(ring[i][0] - lng) * mPerDegLng, (ring[i][1] - lat) * mPerDegLat];
        const [bx, by] = [(ring[i + 1][0] - lng) * mPerDegLng, (ring[i + 1][1] - lat) * mPerDegLat];
        const dx = bx - ax;
        const dy = by - ay;
        const t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
        const d = Math.hypot(ax + t * dx, ay + t * dy);
        if (!best || d < best.meters) best = { field, meters: d };
      }
    }
  }
  return best;
}

/** 0 if the point is inside the field, otherwise metres to its nearest edge. */
export function distanceToField(field: Field, lat: number, lng: number): number {
  if (fieldsContaining([field], lat, lng).length) return 0;
  return nearestField([field], lat, lng)?.meters ?? Infinity;
}

/**
 * Typical spreadsheet slips: latitude and longitude swapped, or a dropped minus sign.
 * Returns the first fix that lands the point inside exactly one field.
 */
export function guessCoordinateFix(
  fields: Field[],
  lat: number,
  lng: number,
): { lat: number; lng: number; field: Field; what: string } | null {
  const tries: [number, number, string][] = [
    [lng, lat, 'latitude and longitude look swapped'],
    [lat, -lng, 'the longitude looks like it lost its minus sign'],
    [-lat, lng, 'the latitude looks like it gained a minus sign'],
    [lng, -lat, 'latitude and longitude look swapped, and a minus sign is missing'],
    [-lng, lat, 'latitude and longitude look swapped, and a minus sign is missing'],
  ];
  for (const [la, ln, what] of tries) {
    if (!isUsableCoordinate(la, ln)) continue;
    const hits = fieldsContaining(fields, la, ln);
    if (hits.length === 1) return { lat: la, lng: ln, field: hits[0], what };
  }
  return null;
}

export function isUsableCoordinate(lat: number | null, lng: number | null): lat is number {
  if (lat == null || lng == null) return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return false;
  // 0,0 is what GPS units / spreadsheets write when there was no fix.
  if (Math.abs(lat) < 1e-6 && Math.abs(lng) < 1e-6) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Field-name matching. Only used to (a) suggest a field for rows with no
// usable GPS point and (b) flag rows where the lab's name disagrees with the
// boundary the point falls in. Location always wins over the name.
// ---------------------------------------------------------------------------

const ABBREVIATIONS: Record<string, string> = {
  n: 'north',
  s: 'south',
  e: 'east',
  w: 'west',
  ne: 'northeast',
  nw: 'northwest',
  se: 'southeast',
  sw: 'southwest',
  btm: 'bottom',
  bttm: 'bottom',
  bot: 'bottom',
  pl: 'place',
  plc: 'place',
  hse: 'house',
  rd: 'road',
  cr: 'creek',
  ck: 'creek',
  mtn: 'mountain',
};
const DIRECTIONS = new Set(['north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest']);
const FILLER = new Set(['field', 'fld', 'the']);

export function nameTokens(s: string): string[] {
  const tokens = s
    .toLowerCase()
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((t) => ABBREVIATIONS[t] ?? t)
    .filter((t) => !FILLER.has(t));
  // A trailing direction is a zone of the field ("Mill Lot E", "Mill lot east"), not part of its name.
  while (tokens.length > 1 && DIRECTIONS.has(tokens[tokens.length - 1])) tokens.pop();
  return tokens;
}

function isAbbreviationOf(short: string, long: string): boolean {
  if (!short || short[0] !== long[0]) return false;
  let i = 0;
  for (const ch of long) if (ch === short[i]) i++;
  return i === short.length;
}

/** Does the lab's field label plausibly refer to this field name? */
export function labelMatchesName(label: string, name: string): boolean {
  const a = nameTokens(label).join('');
  const b = nameTokens(name).join('');
  if (!a || !b) return false;
  return a === b || isAbbreviationOf(a, b);
}

export function growerMatches(label: string, grower: string): boolean {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const a = norm(label);
  const b = norm(grower);
  return !!a && (a === b || b.startsWith(a) || a.startsWith(b));
}

/** Best-effort field suggestion by grower + field name; null unless exactly one field fits. */
export function suggestFieldByName(fields: Field[], growerLabel: string, fieldLabel: string): Field | null {
  if (!fieldLabel.trim()) return null;
  const byGrower = growerLabel.trim() ? fields.filter((f) => growerMatches(growerLabel, f.grower)) : fields;
  const matches = byGrower.filter((f) => labelMatchesName(fieldLabel, f.name));
  return matches.length === 1 ? matches[0] : null;
}

/** Rough "is any corner of this field within ~500 m" check; good enough to pick what to show on a small map. */
export function withinDegrees(f: Field, lat: number, lng: number, deg: number): boolean {
  const rings = f.geometry.type === 'Polygon' ? [f.geometry.coordinates[0]] : f.geometry.coordinates.map((p) => p[0]);
  return rings.some((ring) => ring.some(([x, y]) => Math.abs(y - lat) < deg && Math.abs(x - lng) < deg * 1.3));
}
