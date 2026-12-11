# Harrow Soil Tests

A small office tool for Harrow Agronomy: load the lab's fall soil-test spreadsheet, see each field's results against the university targets, and get a ranked list of fields that need lime, phosphorus or potash.

React + TypeScript + Vite, shadcn/ui components, zustand for state, Leaflet for the map. Data is kept in the browser (localStorage); there is no server.

## Running it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit + UI tests (vitest, Testing Library)
npm run build      # static build in dist/
```

The field boundaries (`fields.geojson`) are bundled. On the Import page, either drop in a lab CSV or click **Use the fall 2026 file** to load the one the client sent (copied in `sample-data/`).

## What's in it

- **Import** – takes the CSV exactly as the lab sends it. Nothing is saved until you've seen a preview of where every row will go. Every row ends up in one of three places, and the screen lists each one with the reason:
  - on a field,
  - on the **To review** list (with a suggested field where we can make one), or
  - skipped because that lab number is already in the tracker (so importing the same file twice is safe).
- **Needs attention** – fields below target this season, ranked (rule below). Filter by lime / phosphorus / potash. Fields that are fine on average but have some low samples are listed separately as "low spots", so a single bad corner isn't hidden by the average.
- **Map** – satellite map of every field with its name and acres, coloured by need (or by pH, P, K or size), sample points, and a side list of fields by acreage. Click a field for its numbers.
- **Fields** – every field grouped by grower. **Update boundaries** takes a new GeoJSON export from the mapping program, previews what changes (new, redrawn and removed fields, samples that move), then re-places GPS samples. Samples placed by hand stay put, and anything that no longer fits goes to review. Each field page shows grower, acres, averages vs. targets, how many samples are low, a map of the sample points, and every sample's results with low values in red.
- **Export** – the needs-attention list (as filtered) and each field's samples download as CSV that opens cleanly in Excel.
- **Fixing mistakes** – edit a sample's results, move it to another field, or delete it (with undo). Edits and moves are recorded on the sample.
- **Seasons and trends** – imports add up over the years. The sidebar picks which season every page shows (latest by default), and each field page charts the field average of pH, P and K per season against the target band. `sample-data/demo_fall_2024.csv` is a made-up earlier season for trying this out ("Add a demo 2024 season" on the import page).
- **Backup and restore** – download all data as a JSON file and restore it later or on another computer. The import screen shows how much of the browser's ~5 MB storage is used.
- **To review** – a list of the rows on one side and the selected row on the other, with its GPS point on the map and why it's there. Place it on the suggested field in one click, pick another, or set it aside. Set-aside rows stay visible in their own tab.

## What I found in the data, and what the app does about it

| In the file                                                                                                                           | What happens                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Field names are inconsistent (`N 40`, `north40`, `CREEK BTM`, `creek bottom ` with a trailing space, `Home Pl.`, `Schoolhse`, blanks) | Samples are matched to fields by **GPS point inside the boundary**, not by name. Names are only used to flag disagreements and to suggest a field when there's no usable point.                                                             |
| H26-011 is labelled `North 40` but its point is inside Creek Bottom (and its numbers look like Creek Bottom's)                        | Placed on Creek Bottom, with a note on the sample saying the label disagreed. Easy to move if the label was right.                                                                                                                          |
| `Mill Lot W` / `Mill Lot E` rows, but one Mill Lot boundary (a two-part polygon)                                                      | Both parts count as Mill Lot. E/W is treated as a zone of the field.                                                                                                                                                                        |
| H26-023 has coordinates `0, 0`                                                                                                        | Sent to review ("no usable GPS point"), with Home Place suggested from the label.                                                                                                                                                           |
| H26-043's point is about 30 m outside the Ridge boundary                                                                              | Sent to review with Ridge suggested. Could be GPS drift or the boundary being slightly off; someone should decide.                                                                                                                          |
| H26-010 appears twice: L2641010 (reported 10/22) and L2641054 (reported 10/29) with a different K                                     | Treated as a re-report: the later one is used, the earlier one goes to review showing what changed. The same rule applies across files.                                                                                                     |
| P and K are in **lb/A**; the targets are in **ppm**                                                                                   | Converted at **2 lb/A = 1 ppm** (standard 6–7" sample depth). The constant is in `src/modules/targets/units.ts`. Without it, Home Place's P and K and Creek Bottom's K would all look fine. Hovering a value shows the lab's original lb/A. |
| P reported as `<10` on Schoolhouse                                                                                                    | Kept as "below detection" (`<5 ppm`), not turned into a number. It's below target either way.                                                                                                                                               |
| Blank K on H26-051, blank Buffer pH / OM on many rows                                                                                 | Stored as missing, not zero. Averages only use samples that have a value.                                                                                                                                                                   |
| Acres missing from the boundaries file                                                                                                | Calculated from the boundary geometry.                                                                                                                                                                                                      |
| BOM at the start of the file, CRLF line endings                                                                                       | Handled by the parser. Columns are found by name, so a reordered or renamed column (e.g. `Lab Number`, `P (ppm)`) still works.                                                                                                              |

Rows that can't be read (text in a number column, impossible values like pH 65, no lab number, no pH/P/K at all) also go to review with the reason rather than disappearing.

Things that aren't in this file but are common in lab exports, handled anyway:

- **Latitude/longitude swapped, or a dropped minus sign** – if the point is outside every field but a corrected point lands inside one, the row goes to review with the correction and that field suggested.
- **A title line above the column headers** – the header row is found by its column names; the lines above are listed on the import screen.
- **The lab re-sends a lab number with corrected values** – it goes to review showing what changed; placing it replaces the earlier result. Re-importing an unchanged file is still a no-op, even if the office has since edited a sample (we compare against what the lab originally sent).
- **Deleted samples** stay deleted when the same file is imported again.

After a sample is moved or edited its notes are rebuilt, and placing a sample on a field its GPS point isn't in shows how far away it is, before and after.

## How "needs attention" is ranked

A field needs lime, P or potash when the **average of its samples this season** is below the bottom of the target range (pH 6.2, P 30 ppm, K 120 ppm).

To put pH, P and K on one scale, the shortfall is measured against the width of each target range (pH 0.8, P 20 ppm, K 50 ppm). So being 0.4 pH units low, 10 ppm short on P, or 25 ppm short on K each count as 0.5. A field's priority is the sum of its shortfalls, so fields that are badly off, or short on several things, come first. Ties go to the larger field.

With the fall 2026 file that gives: Schoolhouse (P very low), Home Place (P and K), Mill Lot (lime), Creek Bottom (K), North 40 (lime).

This is a judgement call and easy to change (`needsAttention` in `src/modules/summary/summary.ts`). Two alternatives worth asking the client about: put lime first, since low pH ties up P and K and lime takes months to work; or weight by acres, if "first" means "most product to order".

## Assumptions to confirm with Harrow

- 2 lb/A = 1 ppm for their lab and sampling depth.
- Field averages are the right basis for a whole-field recommendation (rather than, say, "any sample below target" or zone management).
- A later report for the same Sample ID replaces the earlier one.
- A season comes from the sampling month: January–June is spring, July–December is fall ("Spring 2027", "Fall 2026"). Each year can have both.
- The brief mentions "a few answers we usually give", but they weren't in the PDF I received.

## What I'd do next

- Shared storage (a small backend or a hosted DB) so more than one computer sees the same data, with sign-in. Right now each browser has its own copy.
- Application rate suggestions (lime by buffer pH, P/K build-up) once Harrow confirms which university guide tables they use.
- Keep a boundary version per season, so a field that is split or merged later doesn't re-place older samples.
- Browser end-to-end tests (Playwright) for the map and dialogs, which jsdom can't exercise well.

## Layout

Feature logic lives in `modules/`, screens in `pages/`, and code imports from `src` by bare path (`modules/summary`, `components/ui/button`). See [CLAUDE.md](CLAUDE.md) for the conventions.

```
src/
  modules/      feature logic, plain TypeScript with tests next to it
    import/     CSV parsing and the import steps (parse, screen, resends, place)
    fields/     boundaries, acres, point-in-polygon, GPS fixes
    summary/    per-field averages, ranking, seasons, banner text
    targets/    target ranges and lb/A to ppm
    export/     CSV export and download
    backup/     backup file in and out
  store/        zustand store (persisted to localStorage) and its reducer
  pages/        one folder per screen, with its page-only components
  components/   shared components (map, samples, values); ui/ is shadcn/ui
  layouts/      the app shell
  types/        shared data types
  config.ts     storage keys and map tile URLs
sample-data/    the files the client sent
```
