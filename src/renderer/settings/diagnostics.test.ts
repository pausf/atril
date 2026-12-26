// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mockApi } from '../mockApi'
import { Settings } from './Settings'
import { UiProvider } from '../ui'

afterEach(cleanup)

type Copy = { copied: true } | { error: string; detail?: string }

function open(copy: () => Promise<Copy>) {
  mockApi()
  const fn = vi.fn(copy)
  window.atril.diagnostics.copy = fn
  render(createElement(UiProvider, null, createElement(Settings, { onRepos: () => undefined, reveal: { card: 'help', n: 1 } })))
  return fn
}

describe('Diagnostico card', () => {
  it('the card copies and says so', async () => {
    let finish: (r: Copy) => void = () => undefined
    const copy = open(() => new Promise<Copy>((resolve) => (finish = resolve)))
    const card = await screen.findByRole('region', { name: 'Diagnóstico' })
    expect(within(card).getByText(/Nunca lleva tokens, direcciones, correos ni nombres de cuenta\./)).toBeTruthy()
    expect([...card.closest('.set-section')!.querySelectorAll('h3')].at(-1)?.textContent).toBe('Diagnóstico')
    const button = within(card).getByRole('button', { name: 'Copiar diagnóstico' })
    expect(within(card).queryByRole('status')).toBeNull()

    // Pending: asked once, disabled, nothing said yet.
    await userEvent.click(button)
    expect(copy).toHaveBeenCalledTimes(1)
    expect((button as HTMLButtonElement).disabled).toBe(true)
    expect(within(card).queryByText('Copiado')).toBeNull()
    finish({ copied: true })
    expect((await within(card).findByRole('status')).textContent).toBe('Copiado')
    expect((button as HTMLButtonElement).disabled).toBe(false)

    // Pressing again clears the last answer while it waits.
    await userEvent.click(button)
    expect(copy).toHaveBeenCalledTimes(2)
    expect(within(card).queryByText('Copiado')).toBeNull()
    finish({ copied: true })
    await within(card).findByText('Copiado')
  })

  it('a refusal and a rejection show a problem with the detail folded', async () => {
    const answers: Array<() => Promise<Copy>> = [
      async () => ({ error: 'No he podido copiar el diagnóstico.', detail: 'pasteboard busy' }),
      () => Promise.reject(new Error("Error invoking remote method 'atril:diagnostics:copy': Error: ipc died")),
      async () => ({ copied: true })
    ]
    const copy = open(() => answers.shift()!())
    const card = await screen.findByRole('region', { name: 'Diagnóstico' })
    const button = within(card).getByRole('button', { name: 'Copiar diagnóstico' })

    await userEvent.click(button)
    const problem = await within(card).findByRole('alert')
    expect(within(problem).getByText('No he podido copiar el diagnóstico.')).toBeTruthy()
    expect(within(problem).getByText('pasteboard busy').closest('details')).toBeTruthy()
    expect(within(card).queryByText('Copiado')).toBeNull()

    // «Volver a intentar» asks again; a rejection reads as its own words.
    await userEvent.click(within(problem).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(copy).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(within(card).getByRole('alert').querySelector('code')?.textContent).toBe('ipc died'))
    expect(within(card).queryByText('Copiado')).toBeNull()

    // A good answer takes the problem away.
    await userEvent.click(within(within(card).getByRole('alert')).getByRole('button', { name: 'Volver a intentar' }))
    expect((await within(card).findByRole('status')).textContent).toBe('Copiado')
    expect(within(card).queryByRole('alert')).toBeNull()
  })
})
