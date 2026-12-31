// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

afterEach(cleanup)
it('a new skill left gives the focus back', async () => {
  mockSystemTheme(false, true)
  const user = userEvent.setup()
  mockApi({ repos: [{ id: 'shop', path: '/r/shop', mode: 'worktree', reason: '', health: 'ok' }], skills: { shop: { items: [], warnings: [] } } })
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Skills/ }))
  for (const name of ['Nueva skill personal', 'Nueva skill de proyecto']) {
    const made = (await screen.findAllByRole('button', { name }))[0]!
    await user.click(made)
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(made)
  }
})
