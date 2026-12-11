import type { AppData } from 'types';

const APP = 'harrow-soil-tests';

export function createBackup(data: AppData, now = new Date()): string {
  return JSON.stringify({ app: APP, exportedAt: now.toISOString(), data }, null, 2);
}

export type BackupParse = { ok: true; data: AppData; exportedAt: string | null } | { ok: false; error: string };

export function readBackup(text: string): BackupParse {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "This isn't a backup file (it isn't valid JSON)." };
  }
  const file = parsed as { app?: unknown; exportedAt?: unknown; data?: Partial<AppData> };
  if (file?.app !== APP || typeof file.data !== 'object' || file.data == null) {
    return { ok: false, error: "This isn't a Harrow Soil Tests backup file." };
  }
  const d = file.data;
  if (d.version !== 1)
    return { ok: false, error: `This backup is from a newer version of the app (format ${d.version}).` };
  for (const key of ['fields', 'samples', 'review', 'imports'] as const) {
    if (!Array.isArray(d[key])) return { ok: false, error: `The backup is damaged: "${key}" is missing.` };
  }
  return {
    ok: true,
    data: { ...(d as AppData), deletedLabNos: d.deletedLabNos ?? [] },
    exportedAt: typeof file.exportedAt === 'string' ? file.exportedAt : null,
  };
}

/** Rough size of what we keep in localStorage; browsers usually allow about 5 MB per site. */
export function storageBytes(data: AppData): number {
  return new Blob([JSON.stringify(data)]).size;
}

export const STORAGE_LIMIT_BYTES = 5 * 1024 * 1024;
