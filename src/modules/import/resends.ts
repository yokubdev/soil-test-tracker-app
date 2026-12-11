import type { Sample } from 'types';
import { describeChanges, formatUsDate } from './notes';
import type { ImportRun, ParsedRow } from './run';

type Version = { kind: 'file'; row: ParsedRow } | { kind: 'existing'; sample: Sample };

const info = (v: Version) => (v.kind === 'file' ? v.row.draft : v.sample);

/**
 * The lab sometimes re-reports a Sample ID under a new lab number. The latest report
 * wins; older rows in this file go to review and older saved samples are returned in
 * `run.superseded` for the store to move. Returns the file rows that lost.
 */
export function resolveResends(candidates: ParsedRow[], run: ImportRun, existingSamples: Sample[]): Set<ParsedRow> {
  const bySampleId = new Map<string, Version[]>();
  for (const row of candidates) {
    const sid = row.draft.sampleId;
    if (sid) bySampleId.set(sid, [...(bySampleId.get(sid) ?? []), { kind: 'file', row }]);
  }
  for (const sample of existingSamples) {
    if (sample.sampleId && bySampleId.has(sample.sampleId))
      bySampleId.get(sample.sampleId)!.push({ kind: 'existing', sample });
  }

  const lost = new Set<ParsedRow>();
  for (const [sid, versions] of bySampleId) {
    if (versions.length < 2) continue;
    const [winner, ...older] = newestFirst(versions).map((v) => ({ v, d: info(v) }));
    for (const { v, d: old } of older) {
      const message =
        `The lab re-reported sample ${sid}: Lab No ${winner.d.labNo} (reported ${formatUsDate(winner.d.reportDate)}) ` +
        `replaces Lab No ${old.labNo} (reported ${formatUsDate(old.reportDate)}).` +
        describeChanges(old.results, winner.d.results);
      if (v.kind === 'file') {
        lost.add(v.row);
        run.toReview(v.row, 'superseded', message);
      } else {
        supersede(v.sample, message, run);
      }
    }
  }
  return lost;
}

/** Latest report date first; ties go to the later lab number. */
function newestFirst(versions: Version[]): Version[] {
  return [...versions].sort((a, b) => {
    const ra = info(a).reportDate ?? '';
    const rb = info(b).reportDate ?? '';
    if (ra !== rb) return ra < rb ? 1 : -1;
    return info(a).labNo < info(b).labNo ? 1 : -1;
  });
}

function supersede(sample: Sample, message: string, run: ImportRun) {
  const { id: _id, fieldId, assignment: _a, history: _h, ...draft } = sample;
  run.superseded.push({
    sampleId: sample.id,
    review: {
      id: run.newId(),
      importId: run.importId,
      rowNumber: sample.rowNumber,
      reason: 'superseded',
      message,
      draft,
      suggestedFieldId: fieldId,
      raw: sample.raw,
      status: 'open',
      createdAt: run.now,
    },
  });
}
