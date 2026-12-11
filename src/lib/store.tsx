import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import type { FeatureCollection } from 'geojson'
import seedBoundaries from '@/data/fields.geojson?raw'
import { fieldsFromGeoJSON } from './domain/fields'
import type { ImportOutcome } from './domain/importer'
import type { AppData, ReviewItem, Sample, SampleResults } from './domain/types'

const STORAGE_KEY = 'soil-test-tracker:v1'

type Action =
  | { type: 'import'; outcome: Extract<ImportOutcome, { ok: true }> }
  | { type: 'editResults'; sampleId: string; results: SampleResults; detail: string }
  | { type: 'move'; sampleId: string; fieldId: string; detail: string }
  | { type: 'delete'; sampleId: string }
  | { type: 'restore'; sample: Sample }
  | { type: 'assign'; reviewId: string; fieldId: string; detail: string }
  | { type: 'dismiss'; reviewId: string }
  | { type: 'reopen'; reviewId: string }
  | { type: 'reset' }

function initialData(): AppData {
  return {
    version: 1,
    fields: fieldsFromGeoJSON(JSON.parse(seedBoundaries) as FeatureCollection),
    samples: [],
    review: [],
    imports: [],
    deletedLabNos: [],
  }
}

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
  if (!raw) return initialData()
  try {
    const data = JSON.parse(raw) as AppData
    if (data.version === 1) return data
  } catch {
    // fall through
  }
  // Keep whatever was there so it can be recovered by hand, then start clean.
  writeStorage(`${STORAGE_KEY}:unreadable-${Date.now()}`, raw)
  return initialData()
}

const stamp = () => new Date().toISOString()

function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'import': {
      const { outcome } = action
      const replaced = new Set(outcome.superseded.map((s) => s.sampleId))
      return {
        ...state,
        samples: [...state.samples.filter((s) => !replaced.has(s.id)), ...outcome.samples],
        review: [...state.review, ...outcome.review, ...outcome.superseded.map((s) => s.review)],
        imports: [outcome.record, ...state.imports],
      }
    }
    case 'editResults':
      return updateSample(state, action.sampleId, (s) => ({
        ...s,
        results: action.results,
        history: [...s.history, { at: stamp(), action: 'edited', detail: action.detail }],
      }))
    case 'move':
      return updateSample(state, action.sampleId, (s) => ({
        ...s,
        fieldId: action.fieldId,
        assignment: 'manual',
        history: [...s.history, { at: stamp(), action: 'moved', detail: action.detail }],
      }))
    case 'delete': {
      const sample = state.samples.find((s) => s.id === action.sampleId)
      if (!sample) return state
      return {
        ...state,
        samples: state.samples.filter((s) => s.id !== sample.id),
        deletedLabNos: [...state.deletedLabNos, sample.labNo],
      }
    }
    case 'restore':
      return {
        ...state,
        samples: [...state.samples, action.sample],
        deletedLabNos: state.deletedLabNos.filter((n) => n !== action.sample.labNo),
      }
    case 'assign': {
      const item = state.review.find((r) => r.id === action.reviewId)
      if (!item?.draft) return state
      const sample: Sample = {
        ...item.draft,
        id: item.id,
        fieldId: action.fieldId,
        assignment: 'manual',
        history: [{ at: stamp(), action: 'assigned', detail: action.detail }],
      }
      return {
        ...state,
        samples: [...state.samples, sample],
        review: state.review.filter((r) => r.id !== action.reviewId),
      }
    }
    case 'dismiss':
      return setReviewStatus(state, action.reviewId, 'dismissed')
    case 'reopen':
      return setReviewStatus(state, action.reviewId, 'open')
    case 'reset':
      return initialData()
  }
}

function updateSample(state: AppData, id: string, fn: (s: Sample) => Sample): AppData {
  return { ...state, samples: state.samples.map((s) => (s.id === id ? fn(s) : s)) }
}

function setReviewStatus(state: AppData, id: string, status: ReviewItem['status']): AppData {
  return { ...state, review: state.review.map((r) => (r.id === id ? { ...r, status } : r)) }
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

export function useField(id: string | undefined) {
  const { data } = useStore()
  return data.fields.find((f) => f.id === id)
}

export function useFieldName() {
  const { data } = useStore()
  return useCallback((id: string | null | undefined) => data.fields.find((f) => f.id === id)?.name ?? '—', [data.fields])
}
