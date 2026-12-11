import { useCallback } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type { FeatureCollection } from 'geojson';
import config from 'config';
import type { AppData } from 'types';
import seedBoundaries from '../data/fields.geojson?raw';
import { type Action, createReducer, initialData } from './app.reducer';

const STORAGE_KEY = config.storage.key;
const LEGACY_KEY = config.storage.legacy_key;

const boundaries = JSON.parse(seedBoundaries) as FeatureCollection;
const reducer = createReducer(boundaries);

interface AppStore {
  data: AppData;
  /** UI-only: which season the screens show. Not persisted; null means "latest". */
  season: string | null;
  dispatch: (action: Action) => void;
  setSeason: (season: string) => void;
}

// localStorage can be missing or throw (private mode, sandboxed frames). The app keeps working
// without it; it just won't remember anything between visits.
const safeStorage: StateStorage = {
  getItem(name) {
    try {
      const value = localStorage.getItem(name);
      if (value != null || name !== STORAGE_KEY) return value;
      // Data saved before the move to zustand was the bare AppData object.
      const legacy = localStorage.getItem(LEGACY_KEY);
      return legacy && JSON.stringify({ state: { data: JSON.parse(legacy) }, version: 1 });
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    try {
      localStorage.setItem(name, value);
    } catch {
      // full or unavailable
    }
  },
  removeItem(name) {
    try {
      localStorage.removeItem(name);
    } catch {
      // unavailable
    }
  },
};

export const useAppStore = create<AppStore>()(
  persist(
    (set) => ({
      data: initialData(boundaries),
      season: null,
      dispatch: (action) => set((s) => ({ data: reducer(s.data, action) })),
      setSeason: (season) => set({ season }),
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ data: s.data }),
      merge: (persisted, current) => {
        const data = (persisted as Partial<AppStore> | undefined)?.data;
        return data?.version === 1
          ? { ...current, data: { ...data, deletedLabNos: data.deletedLabNos ?? [] } }
          : current;
      },
    },
  ),
);

export const useData = () => useAppStore((s) => s.data);
export const useDispatch = () => useAppStore((s) => s.dispatch);

export function useFieldName() {
  const fields = useAppStore((s) => s.data.fields);
  return useCallback((id: string | null | undefined) => fields.find((f) => f.id === id)?.name ?? '—', [fields]);
}
