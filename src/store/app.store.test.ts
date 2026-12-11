// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});

it('loads data saved by the earlier version of the app', async () => {
  const legacy = { version: 1, fields: [], samples: [{ id: 'a' }], review: [], imports: [] };
  localStorage.setItem('soil-test-tracker:v1', JSON.stringify(legacy));
  const { useAppStore } = await import('./app.store');
  expect(useAppStore.getState().data.samples).toEqual([{ id: 'a' }]);
  expect(useAppStore.getState().data.deletedLabNos).toEqual([]);
});

it('starts fresh when storage throws', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new Error('denied');
  });
  const { useAppStore } = await import('./app.store');
  expect(useAppStore.getState().data.fields).toHaveLength(6);
  vi.restoreAllMocks();
});
