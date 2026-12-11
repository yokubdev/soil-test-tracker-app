import { useMemo } from 'react';
import { useAppStore } from 'store/app.store';
import { type FieldSummary, seasonOf, seasons, summarizeField } from './summary';

export function useSeason() {
  const samples = useAppStore((s) => s.data.samples);
  const picked = useAppStore((s) => s.season);
  const setSeason = useAppStore((s) => s.setSeason);
  const all = useMemo(() => seasons(samples), [samples]);
  // Default to the latest season, and fall back to it if the picked one no longer has samples.
  const season = picked && all.includes(picked) ? picked : (all[0] ?? null);
  return { season, setSeason, all };
}

export function useFieldSummaries(): FieldSummary[] {
  const fields = useAppStore((s) => s.data.fields);
  const samples = useAppStore((s) => s.data.samples);
  const { season } = useSeason();
  return useMemo(
    () =>
      fields.map((f) =>
        summarizeField(
          f,
          samples.filter((s) => s.fieldId === f.id && seasonOf(s) === season),
        ),
      ),
    [fields, samples, season],
  );
}
