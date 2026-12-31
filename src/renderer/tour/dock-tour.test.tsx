// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { dockSteps, IN_PANEL, Tour } from './Tour'
import { UiProvider } from '../ui'

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  // What is in the drawer of the projects is folded away.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return (this.closest('.works, #flow-panel, [data-tour="rail"]') ? new DOMRect(10, 10, 120, 40) : new DOMRect(0, 0, 0, 0)) as DOMRect
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const folded = (): boolean => document.querySelector('.panel-toggle')!.getAttribute('aria-expanded') === 'false'

it('the tour of the dock says where the quota that cannot be read is', async () => {
  mockSystemTheme(false, true)
  mockApi({ workspaces: [workspace('aaaaaaa1', 'feat/cart')] }, { tutorialSeen: true, theme: 'auto', folded: {}, look: 'dock' })
  window.atril.usage.get = async () => ({ error: 'No session', fix: 'claude', detail: '401' })
  render(<App />)
  await waitFor(() => expect(document.querySelector('.docked .foot-err')).toBeTruthy())
  const steps = dockSteps((k) => k)
  render(
    <UiProvider>
      <Tour dock screen="work" startAt={steps.findIndex((s) => s.target === 'usage')} goTo={() => undefined} onStep={() => undefined} onClose={() => undefined} />
    </UiProvider>
  )
  expect(document.querySelector('.tip p')?.textContent).toMatch(/^Arriba va tu cuota de Claude/)
})

it('the tour of the dock opens the panel it tells about', async () => {
  for (const wide of [true, false]) {
    mockSystemTheme(false, wide)
    const user = userEvent.setup()
    const api = mockApi(
      { workspaces: [workspace('aaaaaaa1', 'feat/cart')], flow: { stage: 'build', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 2, total: 5, firstOpen: 'T3' } } },
      { tutorialSeen: false, theme: 'auto', folded: {}, look: 'dock' }
    )
    render(<App />)
    await waitFor(() => expect(document.querySelector('.docked .wk-open')).toBeTruthy())
    await user.click(document.querySelector<HTMLElement>('.wk-open')!)
    await user.click(screen.getByRole('button', { name: 'Enséñamelo · 3 min' }))
    const seen: Record<string, boolean> = {}
    for (let left = 26; left && document.querySelector('.tip'); left--) {
      const step = document.querySelector<HTMLElement>('.spot')?.dataset['target']
      if (step) seen[step] = folded()
      if (step === 'new-work' || step === 'workspaces') expect(document.querySelector(`.works[data-tour="${step}"], .works [data-tour="${step}"]`)).toBeTruthy()
      if (step === 'activity') break
      await user.keyboard('{ArrowRight}')
    }
    expect(seen).toMatchObject({ rail: true, 'new-work': true, workspaces: true, flow: false })
    for (const [step, shut] of Object.entries(seen)) expect(shut, step).toBe(!IN_PANEL.includes(step))
    await user.keyboard('{Escape}')
    // As the person had it, and nothing of it kept.
    expect([folded(), 'dock-panel' in api.stored.folded]).toEqual([true, false])
    // Opened again it begins as the first time, though it was left inside the panel.
    act(() => api.menu({ kind: 'tutorial' }))
    await screen.findByRole('button', { name: 'Enséñamelo · 3 min' })
    expect(folded()).toBe(true)
    cleanup()
  }
})
