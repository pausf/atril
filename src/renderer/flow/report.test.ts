// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowStage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

type Answer = { copied: true } | { error: string; detail?: string }

const stage = (change?: string): FlowStage => (change ? { stage: 'construir', change, others: [] } : { stage: 'entrada', others: [] })

async function boot(flows: Record<string, FlowStage>, report: (id: string) => Promise<Answer>) {
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false), workspace('bbbbbbb2', 'PF-2', false), workspace('ccccccc3', 'PF-3', false)], states: { aaaaaaa1: 'working', bbbbbbb2: 'working', ccccccc3: 'working' }, flows })
  const fn = vi.fn(report)
  window.atril.flow.report = fn
  const user = userEvent.setup()
  render(createElement(App))
  await screen.findAllByText('PF-1')
  return { api, fn, user }
}
const pick = async (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(await screen.findByRole('button', { name: new RegExp(`^${name}`) }))
const panel = (): HTMLElement => document.querySelector('.col.right') as HTMLElement
const changeLine = async (name: string): Promise<HTMLElement> => (await within(panel()).findByText(name)).closest('.fmeta') as HTMLElement
const copyButton = async (name: string): Promise<HTMLButtonElement> => within(await changeLine(name)).getByRole('button', { name: 'Copiar informe' }) as HTMLButtonElement

/** A report call that waits until the test answers it. */
function deferred() {
  const waits: Array<(a: Answer) => void> = []
  return { report: () => new Promise<Answer>((r) => void waits.push(r)), answer: (a: Answer) => act(() => waits.shift()!(a)) }
}

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('work report', () => {
  it('the panel copies the report and says so', async () => {
    const d = deferred()
    const { fn, user } = await boot({ aaaaaaa1: stage('add-x'), bbbbbbb2: stage('add-y') }, d.report)
    await pick(user, 'PF-1')
    const button = await copyButton('add-x')
    // At the line's right, after the change's name.
    expect(within(await changeLine('add-x')).getByText('add-x').compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(panel()).queryByRole('status')).toBeNull()

    // Pending: asked once for that work, disabled, nothing said yet.
    await user.click(button)
    await user.click(button)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(fn).toHaveBeenCalledWith('aaaaaaa1')
    expect(button.disabled).toBe(true)
    await d.answer({ copied: true })
    expect((await within(await changeLine('add-x')).findByRole('status')).textContent).toBe('Copiado')
    expect(button.disabled).toBe(false)

    // Pressing again clears the last answer while it waits.
    await user.click(button)
    expect(fn).toHaveBeenCalledTimes(2)
    expect(within(panel()).queryByText('Copiado')).toBeNull()

    // Another work: the answer is gone, the button works, and the late answer for the first work is dropped.
    await pick(user, 'PF-2')
    const other = await copyButton('add-y')
    expect(other.disabled).toBe(false)
    await d.answer({ copied: true })
    expect(within(panel()).queryByText('Copiado')).toBeNull()
    await user.click(other)
    expect(fn).toHaveBeenLastCalledWith('bbbbbbb2')
    await d.answer({ copied: true })
    await within(panel()).findByText('Copiado')
    await pick(user, 'PF-1')
    await copyButton('add-x')
    expect(within(panel()).queryByText('Copiado')).toBeNull()

    // Without a change line, no button.
    await pick(user, 'PF-3')
    await waitFor(() => expect(within(panel()).queryByText(/Cambio:/)).toBeNull())
    expect(within(panel()).queryByRole('button', { name: 'Copiar informe' })).toBeNull()
  })

  it('a report that cannot be copied shows a problem with the detail folded', async () => {
    const answers: Array<() => Promise<Answer>> = [
      async () => ({ error: 'No he podido copiar el informe.', detail: 'pasteboard busy' }),
      () => Promise.reject(new Error("Error invoking remote method 'atril:flow:report': Error: ipc died")),
      async () => ({ copied: true })
    ]
    const { fn, user } = await boot({ aaaaaaa1: stage('add-x') }, () => answers.shift()!())
    await pick(user, 'PF-1')
    await user.click(await copyButton('add-x'))

    const problem = await within(panel()).findByRole('alert')
    // Its own block, right after the «Cambio:» line.
    expect((await changeLine('add-x')).nextElementSibling).toBe(problem)
    expect(within(problem).getByText('No he podido copiar el informe.')).toBeTruthy()
    expect(within(problem).getByText('Tu portapapeles sigue como estaba.')).toBeTruthy()
    expect(within(problem).getByText('pasteboard busy').closest('details')?.querySelector('summary')?.textContent).toBe('Ver detalle')
    expect(within(panel()).queryByText('Copiado')).toBeNull()

    // «Volver a intentar» asks again; a rejection reads as its own words under the same title.
    await user.click(within(problem).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(within(panel()).getByRole('alert').querySelector('code')?.textContent).toBe('ipc died'))
    expect(within(within(panel()).getByRole('alert')).getByText('No he podido copiar el informe.')).toBeTruthy()

    // A good answer takes the problem away.
    await user.click(within(within(panel()).getByRole('alert')).getByRole('button', { name: 'Volver a intentar' }))
    expect((await within(panel()).findByRole('status')).textContent).toBe('Copiado')
    expect(within(panel()).queryByRole('alert')).toBeNull()
  })

  it("the palette copies the selected work's report on its panel", async () => {
    const d = deferred()
    const { api, fn, user } = await boot({ aaaaaaa1: stage('add-x'), ccccccc3: stage() }, d.report)
    const box = (): HTMLInputElement => screen.getByRole('combobox', { name: 'Buscar en Atril' })
    const labels = (): string[] => Array.from(document.querySelectorAll('[role="listbox"] [role="option"] .pl-label')).map((o) => o.textContent ?? '')
    const palette = async (): Promise<void> => {
      act(() => api.menu({ kind: 'palette' }))
      await screen.findByRole('dialog', { name: 'Buscar' })
    }

    // No work selected: not listed.
    await palette()
    expect(labels()).not.toContain('Copiar informe')
    await user.keyboard('{Escape}')

    // A selected work with no change: not listed.
    await pick(user, 'PF-3')
    await palette()
    expect(labels()).not.toContain('Copiar informe')
    await user.keyboard('{Escape}')

    // A selected work with a change: after the settings actions, before the works; English words find it too.
    await pick(user, 'PF-1')
    await user.click(within(panel()).getByRole('tab', { name: 'Actividad' }))
    await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Avisos/ }))
    await palette()
    const all = labels()
    expect(all.indexOf('Copiar informe')).toBe(all.indexOf('Conectar GitLab') + 1)
    expect(all[all.indexOf('Copiar informe') + 1]).toMatch(/^PF-/)
    await user.type(box(), 'copy report')
    expect(labels()).toEqual(['Copiar informe'])
    await user.keyboard('{Enter}')

    // Trabajo, «Uno», the drawer open, the Libretto tab, and the same copy as the button.
    expect(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Trabajo/ }).getAttribute('aria-current')).toBe('page')
    expect(document.querySelector('.body.panel-open')).toBeTruthy()
    expect(within(panel()).getByRole('tab', { name: 'Libretto' }).getAttribute('aria-selected')).toBe('true')
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(1))
    expect(fn).toHaveBeenCalledWith('aaaaaaa1')
    expect((await copyButton('add-x')).disabled).toBe(true)

    // While it waits, running it again switches the tab back but asks nothing more.
    await user.click(within(panel()).getByRole('tab', { name: 'Actividad' }))
    await palette()
    await user.type(box(), 'copiar informe{Enter}')
    await waitFor(() => expect(within(panel()).getByRole('tab', { name: 'Libretto' }).getAttribute('aria-selected')).toBe('true'))
    expect(fn).toHaveBeenCalledTimes(1)
    await d.answer({ copied: true })
    expect((await within(await changeLine('add-x')).findByRole('status')).textContent).toBe('Copiado')
  })
})
