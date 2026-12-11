// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { Providers, routes } from './app'
import { createBackup } from './lib/domain/backup'
import { useAppStore } from './lib/store'

beforeEach(() => {
  localStorage.clear()
  useAppStore.getState().dispatch({ type: 'reset' })
})
afterEach(cleanup)

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>,
  )
}

it('imports the lab file, then places a row from the review list', async () => {
  const user = userEvent.setup()
  renderAt('/import')

  await user.click(await screen.findByRole('button', { name: 'Use the fall 2026 file' }))
  expect(await screen.findByText(/54 rows:/)).toBeTruthy()
  expect(screen.getByText(/No usable GPS point/)).toBeTruthy()

  await user.click(screen.getByRole('link', { name: /To review/ }))
  expect(await screen.findByRole('tab', { name: 'Open (3)' })).toBeTruthy()

  const card = screen.getByText('H26-023').closest('[class*="rounded"]') as HTMLElement
  await user.click(within(card).getByRole('button', { name: 'Place on field' }))
  expect(await screen.findByRole('tab', { name: 'Open (2)' })).toBeTruthy()

  // It's persisted, so the office doesn't lose work on refresh.
  const saved = JSON.parse(localStorage.getItem('soil-test-tracker')!)
  expect(saved.state.data.samples).toHaveLength(52)
})

it('ranks fields on the needs attention page', async () => {
  const user = userEvent.setup()
  renderAt('/import')
  await user.click(await screen.findByRole('button', { name: 'Use the fall 2026 file' }))
  await user.click(screen.getByRole('link', { name: 'Needs attention' }))
  await screen.findByRole('heading', { name: /Needs attention · Fall 2026/ })

  const rows = (await screen.findAllByRole('row')).slice(1).map((r) => within(r).getAllByRole('cell')[1].textContent)
  expect(rows).toEqual(['Schoolhouse', 'Home Place', 'Mill Lot', 'Creek Bottom', 'North 40'])
})

it('lists fields with low spots separately from the ranked list', async () => {
  const user = userEvent.setup()
  renderAt('/import')
  await user.click(await screen.findByRole('button', { name: 'Use the fall 2026 file' }))

  // One low pH sample on Ridge: the field average stays on target.
  const { data, dispatch } = useAppStore.getState()
  const ridge = data.samples.find((s) => s.labNo === 'L2641039')!
  act(() =>
    dispatch({
      type: 'editResults',
      sampleId: ridge.id,
      results: { ...ridge.results, pH: { value: 5.8 } },
      detail: '',
    }),
  )

  await user.click(screen.getByRole('link', { name: 'Needs attention' }))
  const card = (await screen.findByText(/but with low spots/)).closest('[class*="rounded"]') as HTMLElement
  expect(within(card).getByText('Ridge')).toBeTruthy()
  expect(within(card).getByText(/1 of 9 samples below target/)).toBeTruthy()
})

it('restores a backup after a reset', async () => {
  const user = userEvent.setup()
  renderAt('/import')
  await user.click(await screen.findByRole('button', { name: 'Use the fall 2026 file' }))
  const backup = createBackup(useAppStore.getState().data)

  await user.click(screen.getByRole('button', { name: 'Reset all data…' }))
  await user.click(screen.getByRole('button', { name: 'Reset' }))
  expect(useAppStore.getState().data.samples).toHaveLength(0)

  const input = document.querySelector<HTMLInputElement>('input[accept=".json,application/json"]')!
  await user.upload(input, new File([backup], 'backup.json', { type: 'application/json' }))
  expect(await screen.findByText(/has 51 samples on 6 fields/)).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Restore' }))
  expect(useAppStore.getState().data.samples).toHaveLength(51)
})

it('shows a second season as a trend on the field page', async () => {
  const user = userEvent.setup()
  renderAt('/import')
  await user.click(await screen.findByRole('button', { name: 'Use the fall 2026 file' }))
  await screen.findByText(/54 rows:/)
  await user.click(screen.getByRole('button', { name: 'Add a demo 2024 season' }))
  await screen.findByText(/52 rows:/)
  cleanup()

  const millLot = useAppStore.getState().data.fields.find((f) => f.name === 'Mill Lot')!
  renderAt(`/fields/${millLot.id}`)
  expect(await screen.findByRole('img', { name: /^pH by season: Fall 2024 5\.\d+, Fall 2026 5\.8/ })).toBeTruthy()
})
