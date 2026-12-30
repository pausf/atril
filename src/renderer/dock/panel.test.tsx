// @vitest-environment jsdom
import { cleanup, render, screen, within, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { QaReport } from '../../preload/api'
import { mockApi, workspace } from '../mockApi'
import { FlowPanel, type PanelTests } from '../flow/FlowPanel'
import { TestsTab } from '../flow/TestsTab'
import { UiProvider } from '../ui'

afterEach(cleanup)
const report: QaReport = { change: 'c', criteria: [{ id: 'W1', text: 'Se compra' }], entries: [{ id: 'W1', status: 'pass', note: '', steps: [] }], at: 1, target: null } as unknown as QaReport

async function open(dock: boolean) {
  mockApi({ workspaces: [workspace('w1', 'a'), workspace('w2', 'b')], qaReports: { w1: report } }, { tutorialSeen: true, theme: 'auto', folded: {} })
  const onWork = vi.fn()
  const tests: PanelTests | undefined = dock ? { pending: {}, setPending: vi.fn(), onWork } : undefined
  const ui = (id: string, t = tests) => (
    <UiProvider>
      <FlowPanel workspaceId={id} stopped={false} flow={null} boxes={{ boxes: [], total: 0 } as never} onBig={vi.fn()} onOpenLibretto={vi.fn()} subAsk={{ n: 0, id: '' }} shown tests={t} />
    </UiProvider>
  )
  const { rerender } = render(ui('w1'))
  await screen.findByRole('tab', { name: /Código/ })
  return { user: userEvent.setup(), onWork, show: (id: string) => rerender(ui(id)), usual: () => rerender(<UiProvider><FlowPanel workspaceId="w1" stopped={false} flow={null} boxes={{ boxes: [], total: 0 } as never} onBig={vi.fn()} onOpenLibretto={vi.fn()} subAsk={{ n: 0, id: '' }} shown /></UiProvider>) }
}
const tabs = (): string[] => screen.getAllByRole('tab').map((x) => x.textContent!)
const on = (): string => screen.getByRole('tab', { selected: true }).textContent!

it('the panel opens on the code and has its tests', async () => {
  const { user, onWork, show, usual } = await open(true)
  expect([tabs(), on()]).toEqual([['Código', 'Libretto', 'Pruebas', 'Actividad'], 'Código'])
  await user.click(screen.getByRole('tab', { name: 'Pruebas' }))
  const panel = screen.getByRole('tabpanel')
  expect(await within(panel).findByText('1 de 1 pasan')).toBeTruthy()
  await user.click(within(panel).getByRole('button', { name: 'Ver su QA' }))
  expect(onWork).toHaveBeenLastCalledWith('w1')
  // One with nothing to test says so, and its QA is still at hand.
  show('w2')
  expect(await screen.findByText('Este trabajo no tiene criterios que probar')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Ver su QA' }))
  expect(onWork).toHaveBeenLastCalledWith('w2')
  usual()
  expect([tabs(), on()]).toEqual([['Libretto', 'Actividad', 'Código'], 'Libretto'])
})

it('the usual panel is as it was', async () => {
  await open(false)
  expect([tabs(), on()]).toEqual([['Libretto', 'Actividad', 'Código'], 'Libretto'])
})

it('the tab of tests says nothing until the report has been read', async () => {
  mockApi()
  vi.spyOn(window.atril.qa, 'report').mockReturnValue(new Promise(() => undefined))
  const r = render(<TestsTab id="w1" on onWork={() => undefined} pending={{}} setPending={() => undefined} />)
  await act(async () => undefined)
  expect(r.container.innerHTML).toBe('')
})
