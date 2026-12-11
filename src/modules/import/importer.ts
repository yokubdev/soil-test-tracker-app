import type { ImportRecord } from 'types';
import { parseRows, readLabTable } from './parse';
import { placeRows } from './place';
import { resolveResends } from './resends';
import { createRun } from './run';
import { screenRows } from './screen';
import type { ImportInput, ImportOutcome } from './types';

/**
 * Reads a lab CSV and decides where every row goes, without saving anything.
 * Each row ends up placed on a field, in review with a reason, or skipped as
 * already known, and the row log says which.
 */
export function importLabFile(input: ImportInput): ImportOutcome {
  const read = readLabTable(input.text);
  if (!read.ok) return read;

  const run = createRun(input);
  const rows = parseRows(read.table, read.header, run.importId);
  const candidates = screenRows(rows, run, input);
  const lost = resolveResends(candidates, run, input.existingSamples);
  placeRows(
    candidates.filter((row) => !lost.has(row)),
    run,
    input.fields,
    input.fileName,
  );

  run.rowLog.sort((a, b) => a.rowNumber - b.rowNumber);
  const record: ImportRecord = {
    id: run.importId,
    fileName: input.fileName,
    importedAt: run.now,
    totalRows: read.table.rows.length,
    assigned: run.samples.length,
    toReview: run.review.length,
    skipped: run.skippedLabNos.length,
    withNotes: run.samples.filter((s) => s.notes.length).length,
    skippedLabNos: run.skippedLabNos,
    ...(read.table.preamble.length && { preamble: read.table.preamble }),
    supersededLabNos: run.superseded.map((s) => s.review.draft!.labNo),
  };
  const { samples, review, superseded, rowLog } = run;
  return { ok: true, record, samples, review, superseded, rowLog };
}
