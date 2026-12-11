import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { FeatureCollection } from 'geojson'
import seedBoundaries from '@/data/fields.geojson?raw'
import type { AppData } from './domain/types'
import { createReducer, initialData, type Action } from './state'

const STORAGE_KEY = 'soil-test-tracker:v1'
const boundaries = JSON.parse(seedBoundaries) as FeatureCollection
const reducer = createReducer(boundaries)

// Storage can be unavailable (private mode, sandboxed frames); the app still works, it just won't remember.
function readStorage(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // ignore
  }
}

function load(): AppData {
  const raw = readStorage(STORAGE_KEY)
  if (!raw) return initialData(boundaries)
  try {
    const data = JSON.parse(raw) as AppData
    if (data.version === 1) return { ...data, deletedLabNos: data.deletedLabNos ?? [] }
  } catch {
    // fall through
  }
  // Keep whatever was there so it can be recovered by hand, then start clean.
  writeStorage(`${STORAGE_KEY}:unreadable-${Date.now()}`, raw)
  return initialData(boundaries)
}

const StoreContext = createContext<{ data: AppData; dispatch: (a: Action) => void } | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, dispatch] = useReducer(reducer, undefined, load)
  useEffect(() => {
    writeStorage(STORAGE_KEY, JSON.stringify(data))
  }, [data])
  const value = useMemo(() => ({ data, dispatch }), [data])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export function useFieldName() {
  const { data } = useStore()
  return useCallback((id: string | null | undefined) => data.fields.find((f) => f.id === id)?.name ?? '—', [data.fields])
}
