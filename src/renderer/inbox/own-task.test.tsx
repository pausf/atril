// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

afterEach(cleanup)
it('the mode is before what refines it', async () => {
  mockSystemTheme(false, true)
  const user = userEvent.setup()
  mockApi({ repos: [{ id: 'web', path: '/w', mode: 'worktree', reason: '', health: 'ok' }] })
  render(<App />)
  await user.click(within(await screen.findByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Tareas/ }))
  await user.click((await screen.findAllByRole('button', { name: 'Nueva tarea' })).at(-1)!)
  const dialog = await screen.findByRole('dialog', { name: 'Nueva tarea' })
  const text = within(dialog).getByLabelText('¿Qué hay que hacer?')
  await user.type(text, 'Filtro')
  const mode = within(dialog).getAllByRole('radio')[0]!
  const refine = dialog.querySelector('details')!
  expect([text.compareDocumentPosition(mode), mode.compareDocumentPosition(refine)]).toEqual([4, 4])
})
