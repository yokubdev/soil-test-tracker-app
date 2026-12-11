// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { createBackup } from 'modules/backup';
import { useAppStore } from 'store/app.store';
import { AppProviders } from './App';
import { routes } from './router';

beforeEach(() => {
  localStorage.clear();
  useAppStore.getState().dispatch({ type: 'reset' });
});
afterEach(cleanup);

type User = ReturnType<typeof userEvent.setup>;

/** Picks one of the bundled files, checks the preview, then confirms the import. */
async function importFile(user: User, button = 'Use the fall 2026 file') {
  await user.click(await screen.findByRole('button', { name: button }));
  await user.click(await screen.findByRole('button', { name: /^Import \d+ rows$/ }));
  await screen.findByText(/placed on fields/);
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>,
  );
}

it('imports the lab file, then places a row from the review list', async () => {
  const user = userEvent.setup();
  renderAt('/import');

  await user.click(await screen.findByRole('button', { name: 'Use the fall 2026 file' }));
  // Nothing is saved until the preview is confirmed.
  expect(await screen.findByText('Will be placed')).toBeTruthy();
  expect(screen.getByText(/No usable GPS point/)).toBeTruthy();
  expect(useAppStore.getState().data.samples).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: /^Import \d+ rows$/ }));
  expect(await screen.findByText(/54 rows: 51 placed on fields/)).toBeTruthy();

  await user.click(screen.getByRole('link', { name: /To review/ }));
  expect(await screen.findByRole('tab', { name: 'Open · 3' })).toBeTruthy();

  await user.click(screen.getByRole('option', { name: /H26-023/ }));
  await user.click(await screen.findByRole('button', { name: 'Place on Home Place' }));
  expect(await screen.findByRole('tab', { name: 'Open · 2' })).toBeTruthy();

  // It's persisted, so the office doesn't lose work on refresh.
  const saved = JSON.parse(localStorage.getItem('soil-test-tracker')!);
  expect(saved.state.data.samples).toHaveLength(52);
});

it('ranks fields on the needs attention page', async () => {
  const user = userEvent.setup();
  renderAt('/import');
  await importFile(user);
  await user.click(screen.getByRole('link', { name: /Needs attention/ }));
  await screen.findByRole('heading', { name: 'Needs attention' });
  expect(screen.getByText(/^Fall 2026 · imported/)).toBeTruthy();

  const table = screen.getAllByRole('table')[0];
  const rows = within(table)
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByRole('cell')[1].querySelector('span')!.textContent);
  expect(rows).toEqual(['Schoolhouse', 'Home Place', 'Mill Lot', 'Creek Bottom', 'North 40']);
});

it('lists fields with low spots separately from the ranked list', async () => {
  const user = userEvent.setup();
  renderAt('/import');
  await importFile(user);

  // One low pH sample on Ridge: the field average stays on target.
  const { data, dispatch } = useAppStore.getState();
  const ridge = data.samples.find((s) => s.labNo === 'L2641039')!;
  act(() =>
    dispatch({
      type: 'editResults',
      sampleId: ridge.id,
      results: { ...ridge.results, pH: { value: 5.8 } },
      detail: '',
    }),
  );

  await user.click(screen.getByRole('link', { name: /Needs attention/ }));
  const card = (await screen.findByText(/but with low spots/)).closest('[class*="rounded"]') as HTMLElement;
  expect(within(card).getByText('Ridge')).toBeTruthy();
  expect(within(card).getByText(/1 of 9 samples below target/)).toBeTruthy();
});

it('restores a backup after a reset', async () => {
  const user = userEvent.setup();
  renderAt('/import');
  await importFile(user);
  const backup = createBackup(useAppStore.getState().data);
  await user.click(screen.getByRole('button', { name: 'Import another file' }));

  await user.click(screen.getByRole('button', { name: 'Reset all data…' }));
  await user.click(screen.getByRole('button', { name: 'Reset' }));
  expect(useAppStore.getState().data.samples).toHaveLength(0);

  const input = document.querySelector<HTMLInputElement>('input[accept=".json,application/json"]')!;
  await user.upload(input, new File([backup], 'backup.json', { type: 'application/json' }));
  expect(await screen.findByText(/has 51 samples on 6 fields/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Restore' }));
  expect(useAppStore.getState().data.samples).toHaveLength(51);
});

it('shows a second season as a trend on the field page', async () => {
  const user = userEvent.setup();
  renderAt('/import');
  await importFile(user);
  await user.click(screen.getByRole('button', { name: 'Import another file' }));
  await importFile(user, 'Add a demo 2024 season');
  cleanup();

  const millLot = useAppStore.getState().data.fields.find((f) => f.name === 'Mill Lot')!;
  renderAt(`/fields/${millLot.id}`);
  expect(await screen.findByRole('img', { name: /^pH by season: Fall 2024 5\.\d+, Fall 2026 5\.8/ })).toBeTruthy();
});
