// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import type { QaReport, QaTarget } from '../../preload/api'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { UiProvider } from '../ui'
import { QaScreen } from './QaScreen'

afterEach(cleanup)
const web: QaTarget = { key: 'chrome:', platform: 'chrome', dir: '', command: 'pnpm dev', why: 'x', source: 'detected' }
const ws = workspace('w1', 'feat/w1')
async function open(target: QaTarget | null) {
  mockSystemTheme(false, true)
  const report: QaReport = { change: 'c', criteria: [{ id: 'W1', text: 'Se compra' }], entries: [], at: 0, note: '', branch: 'feat/w1', head: 'h', target, targets: target ? [target] : [] }
  mockApi({ workspaces: [ws], qaReports: { w1: report }, qa: { w1: { target, live: false, shots: [] } } }, { tutorialSeen: true, theme: 'auto', folded: {} })
  render(
    <UiProvider>
      <QaScreen workspaces={[ws]} start={{ id: 'w1' }} onChat={() => undefined} pending={{}} setPending={() => undefined} openSettings={() => undefined} onNewTask={() => undefined} known dock />
    </UiProvider>
  )
  await waitFor(() => expect(screen.getAllByText('Se compra').length).toBeGreaterThan(0))
}
it('a project it cannot open has the room', async () => {
  await open(null)
  expect(document.querySelector('.qa-rest')).toBeNull()
  cleanup()
  await open(web)
  expect(document.querySelector('.qa-rest')?.textContent).toBe('Ahora no se está probando nada')
})
