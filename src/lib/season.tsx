import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import { seasonOf, seasons, summarizeField, type FieldSummary } from './domain/summary'
import { useStore } from './store'

const SeasonContext = createContext<{ season: string | null; setSeason: (s: string) => void; all: string[] } | null>(null)

export function SeasonProvider({ children }: { children: ReactNode }) {
  const { data } = useStore()
  const all = useMemo(() => seasons(data.samples), [data.samples])
  const [picked, setSeason] = useState<string | null>(null)
  // Default to the latest season; fall back if the picked one no longer has samples.
  const season = picked && all.includes(picked) ? picked : (all[0] ?? null)
  return <SeasonContext.Provider value={{ season, setSeason, all }}>{children}</SeasonContext.Provider>
}

export function useSeason() {
  const ctx = useContext(SeasonContext)
  if (!ctx) throw new Error('useSeason must be used inside SeasonProvider')
  return ctx
}

export function useFieldSummaries(): FieldSummary[] {
  const { data } = useStore()
  const { season } = useSeason()
  return useMemo(
    () =>
      data.fields.map((f) =>
        summarizeField(
          f,
          data.samples.filter((s) => s.fieldId === f.id && seasonOf(s) === season),
        ),
      ),
    [data.fields, data.samples, season],
  )
}
