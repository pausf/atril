// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DoctorReport, JiraSettingsStatus, ToolReport } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const card = () => screen.queryByRole('region', { name: 'Primeros pasos' })
const step = (name: string) => within(card()!).getByText(name).closest('li')!
const mark = (name: string) => within(step(name)).queryByLabelText(/^(Hecho|Pendiente)$/)?.getAttribute('aria-label')
const rail = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name })
const missing = (tool: string): ToolReport => ({ tool, ok: false, problem: 'no está', install: `brew install ${tool}` })

describe('first-run setup', () => {
  it('signing in ticks its step on the way back', async () => {
    const user = userEvent.setup()
    const STEP = 'Inicia sesión en Claude Code'
    const claude = (signedIn?: boolean): ToolReport => ({ tool: 'claude', ok: true, version: '2', install: '', ...(signedIn === undefined ? {} : { signedIn }) })
    const o = { doctor: [missing('tmux'), missing('claude')] }
    mockApi(o)
    const installTool = vi.fn(async (): Promise<{ ok: true } | { error: string }> => ({ error: 'not allowed' }))
    window.atril.installTool = installTool
    const back = () => act(() => void window.dispatchEvent(new Event('focus')))
    render(createElement(App))
    await waitFor(() => expect(card()).not.toBeNull())

    const primary = () => [...card()!.querySelectorAll('.btn.p')].map((b) => b.textContent)
    // No claude yet: the tools come first. Main's error is read on the step and the button stays.
    await waitFor(() => expect(within(step(STEP)).getByText('primero, las herramientas')).toBeTruthy())
    expect(within(step(STEP)).queryByRole('button')).toBeNull()
    expect(mark(STEP)).toBe('Pendiente')
    expect(within(step('Herramientas listas')).getByText('tmux, claude')).toBeTruthy()
    await user.click(within(step('Herramientas listas')).getByRole('button', { name: 'Instalar lo que falta' }))
    expect(within(step('Herramientas listas')).getByRole('alert').textContent).toBe('not allowed')
    expect(within(step('Herramientas listas')).getByRole('button', { name: 'Instalar lo que falta' })).toBeTruthy()

    expect(primary()).toEqual(['Instalar lo que falta'])

    // Installed and signed out: its button starts the sign-in, and waits for Terminal.
    o.doctor = [claude(false)]
    back()
    await user.click(await within(step(STEP)).findByRole('button', { name: 'Iniciar sesión' }))
    expect(installTool.mock.calls.at(-1)).toEqual(['claude-login'])
    expect(within(step(STEP)).getByRole('alert').textContent).toBe('not allowed')
    expect(primary()).toEqual(['Iniciar sesión'])
    installTool.mockResolvedValue({ ok: true })
    await user.click(within(step(STEP)).getByRole('button', { name: 'Iniciar sesión' }))
    expect(await within(step(STEP)).findByText('Sigue en Terminal…')).toBeTruthy()
    expect(within(step(STEP)).queryByRole('button')).toBeNull()

    // Back without signing in: a new report, the same answer, and the button returns.
    o.doctor = [claude(false)]
    back()
    expect(await within(step(STEP)).findByRole('button', { name: 'Iniciar sesión' })).toBeTruthy()
    // No tool is missing, and the doctor still runs again on focus.
    o.doctor = [claude(true)]
    back()
    await waitFor(() => expect(mark(STEP)).toBe('Hecho'))
    expect(primary()).toEqual(['Abrir proyecto'])
    // Nothing left to wait for: coming back asks nothing again.
    // The tick is on screen before the effect that stops listening has run.
    await act(async () => undefined)
    const again = vi.spyOn(window.atril, 'doctor')
    back()
    expect(again).not.toHaveBeenCalled()

    // An old claude that cannot say it: no tick, no false alarm.
    cleanup()
    mockApi({ doctor: [claude()], repos: [{ id: 'web', path: '/Users/pau/web', mode: 'worktree', reason: '', health: 'ok' }] })
    render(createElement(App))
    await waitFor(() => expect(card()).not.toBeNull())
    await waitFor(() => expect(within(step(STEP)).getByText('no puedo comprobarlo')).toBeTruthy())
    expect(mark(STEP)).toBeUndefined()
    expect(within(step(STEP)).queryByRole('button')).toBeNull()
    // Unknown does not hold the person back: with a repo, what is left is the first work.
    await waitFor(() => expect(primary()).toEqual(['Nueva tarea']))

    // The doctor itself failed: nothing to install, its list says so with «Volver a comprobar».
    cleanup()
    mockApi({})
    window.atril.doctor = () => Promise.reject(new Error('boom'))
    render(createElement(App))
    await waitFor(() => expect(card()).not.toBeNull())
    const seeTools = await within(step('Herramientas listas')).findByRole('button', { name: 'Ver qué falta' })
    expect(mark(STEP)).toBeUndefined()
    expect(step(STEP).textContent).toBe(STEP)
    await user.click(seeTools)
    expect(within(screen.getByRole('dialog', { name: 'Herramientas que faltan' })).getByRole('button', { name: 'Volver a comprobar' })).toBeTruthy()
  })

  it('what cannot be read is still to do, and an old answer never wins', async () => {
    const user = userEvent.setup()
    mockApi({ doctor: [] })
    window.atril.repos.list = () => Promise.reject(new Error('boom'))
    window.atril.settings.jira.status = () => Promise.reject(new Error('boom'))
    render(createElement(App))
    await waitFor(() => expect(card()).not.toBeNull())
    for (const n of ['Abre un proyecto', 'Conecta Jira', 'Conecta GitHub o GitLab']) await waitFor(() => expect(mark(n)).toBe('Pendiente'))

    // Read once per visit to Trabajo: leaving it reads nothing, and a slow first answer does not undo the second.
    cleanup()
    mockApi({ doctor: [] })
    const repo = { id: 'web', path: '/Users/pau/web', mode: 'worktree' as const, reason: '', health: 'ok' as const }
    const status = vi.fn(async () => ({ saved: false as const }))
    window.atril.settings.forge.status = status
    render(createElement(App))
    await waitFor(() => expect(mark('Abre un proyecto')).toBe('Pendiente'))
    await user.click(rail(/Avisos/))
    status.mockClear()
    let slow: (r: []) => void = () => {}
    const first = new Promise<[]>((r) => (slow = r))
    window.atril.repos.list = () => first
    await user.click(rail(/Trabajo/))
    await waitFor(() => expect(status).toHaveBeenCalledTimes(2))
    await user.click(rail(/Avisos/))
    expect(status).toHaveBeenCalledTimes(2)
    window.atril.repos.list = async () => [repo]
    await user.click(rail(/Trabajo/))
    await waitFor(() => expect(mark('Abre un proyecto')).toBe('Hecho'))
    await act(async () => slow([]))
    expect(mark('Abre un proyecto')).toBe('Hecho')
  })

  it('a new person sees what is left to start', async () => {
    const user = userEvent.setup()
    // Read at call time: the test changes them as the person would.
    const o = {
      doctor: [missing('tmux')],
      repos: [{ id: 'web', path: '/Users/pau/web', mode: 'worktree' as const, reason: '', health: 'ok' as const }],
      jira: { saved: false } as JiraSettingsStatus,
      forges: { gitlab: { saved: true as const, account: 'pau' } }
    }
    const api = mockApi(o, { tutorialSeen: false, theme: 'auto', folded: {} })
    render(createElement(App))

    // The tutorial is open on first launch: no card until it closes.
    await screen.findByRole('heading', { name: 'Bienvenido a Atril' })
    expect(card()).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Saltar' }))
    await waitFor(() => expect(card()).not.toBeNull())

    // Six steps, in order.
    const names = within(card()!).getAllByRole('listitem').map((li) => li.querySelector('.setup-name')?.textContent)
    expect(names).toEqual(['Herramientas listas', 'Inicia sesión en Claude Code', 'Abre un proyecto', 'Conecta Jira', 'Conecta GitHub o GitLab', 'Empieza tu primera tarea'])

    // 1–5 marked from the live state; GitLab alone counts as a forge.
    await waitFor(() => expect(mark('Conecta GitHub o GitLab')).toBe('Hecho'))
    expect(mark('Herramientas listas')).toBe('Pendiente')
    expect(mark('Abre un proyecto')).toBe('Hecho')
    expect(mark('Conecta Jira')).toBe('Pendiente')
    // 6 is only its button, never marked.
    expect(mark('Empieza tu primera tarea')).toBeUndefined()

    // Numbered, ticked and dimmed when done.
    expect([...card()!.querySelectorAll('.setup-mark')].map((m) => m.textContent)).toEqual(['1', '', '✓', '4', '✓', '6'])
    expect(step('Abre un proyecto').className).toBe('done')
    expect(step('Conecta Jira').className).toBe('')
    expect(within(step('Conecta Jira')).getByRole('button').className).toBe('btn')
    expect(within(card()!).getByText('Lo que falta para empezar. Cada paso se marca solo.')).toBeTruthy()

    // 4 and 5 are optional, the others not.
    expect(within(step('Conecta Jira')).getByText('opcional')).toBeTruthy()
    expect(within(step('Conecta GitHub o GitLab')).getByText('opcional')).toBeTruthy()
    for (const n of ['Herramientas listas', 'Inicia sesión en Claude Code', 'Abre un proyecto', 'Empieza tu primera tarea']) expect(within(step(n)).queryByText('opcional')).toBeNull()

    // A done step has no button.
    expect(within(step('Abre un proyecto')).queryByRole('button')).toBeNull()
    expect(within(step('Conecta GitHub o GitLab')).queryByRole('button')).toBeNull()

    // 1 names what is missing and its button installs it all in one go.
    expect(within(step('Herramientas listas')).getByText('tmux')).toBeTruthy()
    const installTool = vi.fn(async (): Promise<{ ok: true } | { error: string }> => ({ ok: true }))
    window.atril.installTool = installTool
    await user.click(within(step('Herramientas listas')).getByRole('button', { name: 'Instalar lo que falta' }))
    expect(installTool.mock.calls).toEqual([['missing']])
    expect(within(step('Herramientas listas')).getByText('Instalando en Terminal…')).toBeTruthy()
    expect(within(step('Herramientas listas')).queryByRole('button')).toBeNull()

    // The primary button is the next required step's: here the tools', being installed, so none.
    expect(card()!.querySelectorAll('.btn.p')).toHaveLength(0)

    // 6's button opens «Nueva tarea».
    await user.click(within(step('Empieza tu primera tarea')).getByRole('button', { name: 'Nueva tarea' }))
    expect(await screen.findByRole('dialog', { name: 'Nueva tarea' })).toBeTruthy()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    // 4's button goes to Settings, where Jira is connected.
    await user.click(within(step('Conecta Jira')).getByRole('button', { name: 'Ir a Ajustes' }))
    expect(await screen.findByRole('region', { name: 'Conexiones' })).toBeTruthy()

    // Done elsewhere, it shows done back in Trabajo: a token saved; tmux installed, only the jira CLI left (step 4's).
    o.jira = { saved: true, account: 'Pau', site: 'https://x.atlassian.net' }
    o.doctor = [missing('jira')]
    await user.click(rail(/Trabajo/))
    act(() => void window.dispatchEvent(new Event('focus')))
    await waitFor(() => expect(mark('Conecta Jira')).toBe('Hecho'))
    await waitFor(() => expect(mark('Herramientas listas')).toBe('Hecho'))

    // Ayuda → Tutorial hides it while the tutorial is open.
    act(() => api.menu({ kind: 'tutorial' }))
    await screen.findByRole('heading', { name: 'Bienvenido a Atril' })
    expect(card()).toBeNull()
    await user.keyboard('{Escape}')
    await waitFor(() => expect(card()).not.toBeNull())

    // «Comprobando…» until the doctor answers; 3's button opens the dialog a project is opened from.
    cleanup()
    const fresh = mockApi({ repos: [] })
    let answer: (r: DoctorReport) => void = () => {}
    window.atril.doctor = () => new Promise((r) => (answer = r))
    render(createElement(App))
    await waitFor(() => expect(card()).not.toBeNull())
    expect(within(step('Herramientas listas')).getByText('Comprobando…').className).toBe('setup-opt')
    // Nothing is known about the sign-in yet, and nothing stands out while the report is on its way.
    await waitFor(() => expect(mark('Abre un proyecto')).toBe('Pendiente'))
    expect(step('Inicia sesión en Claude Code').textContent).toBe('Inicia sesión en Claude Code')
    expect(card()!.querySelectorAll('.btn.p')).toHaveLength(0)
    expect(mark('Herramientas listas')).toBeUndefined()
    act(() => answer([]))
    await waitFor(() => expect(mark('Herramientas listas')).toBe('Hecho'))
    await waitFor(() => expect(mark('Abre un proyecto')).toBe('Pendiente'))
    await user.click(within(step('Abre un proyecto')).getByRole('button', { name: 'Abrir proyecto' }))
    expect(await screen.findByRole('dialog', { name: 'Abrir proyecto' })).toBeTruthy()

    // «Ya lo tengo» stores setupDismissed and hides it, also after a restart.
    await user.click(rail(/Trabajo/))
    await user.click(within(card()!).getByRole('button', { name: 'Ya lo tengo' }))
    expect(card()).toBeNull()
    expect(fresh.stored.setupDismissed).toBe(true)
    cleanup()
    mockApi({}, fresh.stored)
    render(createElement(App))
    await screen.findByText('Elige un trabajo')
    expect(card()).toBeNull()

    // A live workspace, even one whose tmux session stopped: nothing to set up.
    cleanup()
    mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', false)] })
    render(createElement(App))
    await screen.findByText('PF-1', { selector: '.ws-branch' })
    expect(card()).toBeNull()

    // Someone who already worked (history has lines) never sees it again.
    cleanup()
    mockApi({ history: [{ branch: 'PF-2', repoId: 'web', mode: 'worktree', closedAt: 1, cost: null }] })
    render(createElement(App))
    await screen.findByText('PF-2')
    expect(card()).toBeNull()
  })
})
