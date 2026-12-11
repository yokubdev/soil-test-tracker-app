import type { FeatureCollection } from 'geojson'
import { applyBoundaries } from './domain/boundaries'
import { distanceToField, fieldsFromGeoJSON, isUsableCoordinate } from './domain/fields'
import { notesFor, type ImportOutcome } from './domain/importer'
import type { AppData, Field, ReviewItem, Sample, SampleResults } from './domain/types'

export type Action =
  | { type: 'import'; outcome: Extract<ImportOutcome, { ok: true }> }
  | { type: 'editResults'; sampleId: string; results: SampleResults; detail: string }
  | { type: 'move'; sampleId: string; fieldId: string; detail: string }
  | { type: 'delete'; sampleId: string }
  | { type: 'restore'; sample: Sample }
  | { type: 'assign'; reviewId: string; fieldId: string; detail: string }
  | { type: 'dismiss'; reviewId: string }
  | { type: 'reopen'; reviewId: string }
  | { type: 'reset' }
  | { type: 'restoreBackup'; data: AppData }
  | { type: 'replaceBoundaries'; fields: Field[] }

export function initialData(boundaries: FeatureCollection): AppData {
  return {
    version: 1,
    fields: fieldsFromGeoJSON(boundaries),
    samples: [],
    review: [],
    imports: [],
    deletedLabNos: [],
  }
}

export function createReducer(
  boundaries: FeatureCollection,
  now: () => string = () => new Date().toISOString(),
  newId: () => string = () => crypto.randomUUID(),
) {
  return function reducer(state: AppData, action: Action): AppData {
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
        return updateSample(state, action.sampleId, (s) =>
          withNotes(state.fields, {
            ...s,
            results: action.results,
            history: [...s.history, { at: now(), action: 'edited', detail: action.detail }],
          }),
        )
      case 'move':
        return updateSample(state, action.sampleId, (s) =>
          withNotes(state.fields, {
            ...s,
            fieldId: action.fieldId,
            assignment: 'manual',
            history: [...s.history, { at: now(), action: 'moved', detail: action.detail }],
          }),
        )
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
        const sample = withNotes(state.fields, {
          ...item.draft,
          labResults: item.draft.results,
          id: item.id,
          fieldId: action.fieldId,
          assignment: 'manual',
          history: [{ at: now(), action: 'assigned', detail: action.detail }],
        })
        return {
          ...state,
          // A corrected re-send replaces the earlier result for the same lab number.
          samples: [...state.samples.filter((s) => s.labNo !== sample.labNo), sample],
          review: state.review.filter((r) => r.id !== action.reviewId),
        }
      }
      case 'dismiss':
        return setReviewStatus(state, action.reviewId, 'dismissed')
      case 'reopen':
        return setReviewStatus(state, action.reviewId, 'open')
      case 'reset':
        return initialData(boundaries)
      case 'restoreBackup':
        return action.data
      case 'replaceBoundaries':
        return applyBoundaries(state, action.fields, newId, new Date(now())).data
    }
  }
}

/** Notes describe the sample on its current field, so they're rebuilt after any change. */
function withNotes(fields: Field[], s: Sample): Sample {
  const field = fields.find((f) => f.id === s.fieldId)
  if (!field) return s
  const gpsFix = s.notes.filter((n) => n.startsWith('GPS corrected'))
  const notes = [...gpsFix, ...notesFor(s, field)]
  const away = gpsDistanceNote(field, s)
  if (away) notes.unshift(away)
  return { ...s, notes }
}

export function gpsDistanceNote(field: Field, s: Pick<Sample, 'lat' | 'lng'>): string | null {
  if (!isUsableCoordinate(s.lat, s.lng)) return null
  const m = distanceToField(field, s.lat, s.lng!)
  if (m === 0) return null
  return `The GPS point is ${m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`} outside ${field.name}.`
}

function updateSample(state: AppData, id: string, fn: (s: Sample) => Sample): AppData {
  return { ...state, samples: state.samples.map((s) => (s.id === id ? fn(s) : s)) }
}

function setReviewStatus(state: AppData, id: string, status: ReviewItem['status']): AppData {
  return { ...state, review: state.review.map((r) => (r.id === id ? { ...r, status } : r)) }
}
