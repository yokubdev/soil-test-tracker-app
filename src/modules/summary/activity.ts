import type { Sample } from 'types';

export interface ActivityItem {
  at: string;
  text: string;
  /** Source file for imports, empty for hand edits. */
  file: string;
  kind: 'import' | 'edit';
}

/**
 * The latest things that happened to a field's samples. Imports are grouped per
 * file so a 40-row upload shows as one line, not forty.
 */
export function recentActivity(samples: Sample[], limit = 6): ActivityItem[] {
  const imports = new Map<string, ActivityItem & { count: number }>();
  const edits: ActivityItem[] = [];
  for (const s of samples) {
    for (const h of s.history) {
      if (h.action !== 'imported') {
        edits.push({ at: h.at, text: `${s.sampleId || s.labNo} ${h.action}: ${h.detail}`, file: '', kind: 'edit' });
        continue;
      }
      const file = /from (.+?), row/.exec(h.detail)?.[1] ?? 'lab file';
      const entry = imports.get(file) ?? { at: h.at, text: '', file, kind: 'import' as const, count: 0 };
      entry.count++;
      imports.set(file, entry);
    }
  }
  const grouped = [...imports.values()].map(({ count, ...e }) => ({
    ...e,
    text: `${count} sample${count > 1 ? 's' : ''} imported`,
  }));
  return [...grouped, ...edits].sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
