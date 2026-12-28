// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ForgeId, ForgeStatus, NotifySettings } from '../../preload/api'
import { App } from '../App'
import { dictationState, mockApi, mockSystemTheme } from '../mockApi'
import { UiProvider } from '../ui'
import { Settings } from './Settings'
import { ForgeCard } from './Forges'

const NAMES = ['Conexiones', 'Repos', 'Kubernetes', 'Avisos del Mac', 'Apariencia e idioma', 'Móvil', 'Otras IA', 'Dictado', 'Ayuda']
const HEADINGS = [['Conexiones', 'Jira', 'GitHub', 'GitLab'], ['Repos'], ['Kubernetes'], ['Notificaciones', 'Cuándo'], ['Apariencia', 'Idioma'], ['Tu móvil'], ['Conectar otra IA'], ['Dictado'], ['Fallos', 'Diagnóstico']]

const index = (): HTMLElement => screen.getByRole('navigation', { name: 'Secciones de Ajustes' })
const entry = (name: string): HTMLElement => within(index()).getByText(name).closest('button')!
const chosen = (): (string | undefined)[] => within(index()).getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'true').map((b) => b.querySelector('.set-name')?.textContent ?? undefined)
const headings = (): (string | null)[] => screen.queryAllByRole('heading', { level: 3 }).filter((h) => h.closest('.set-section')).map((h) => h.textContent)
const states = (): (string | null)[] => within(index()).getAllByRole('button').map((b) => b.querySelector('.set-state')?.textContent ?? null)
const rail = (name: RegExp): HTMLElement => within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name })

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const alone = (reveal?: Parameters<typeof Settings>[0]['reveal']) => (
  <UiProvider>
    <Settings reveal={reveal} onRepos={() => undefined} />
  </UiProvider>
)

it('one section at a time', async () => {
  mockApi()
  const { pods } = window.atril
  vi.mocked(pods.clusters).mockResolvedValue({ names: ['shop'], current: 'shop' })
  const user = userEvent.setup()
  render(alone())
  await waitFor(() => expect(states()[3]).not.toBeNull())
  await waitFor(() => expect(states()[2]).toBe('1 clúster'))
  expect(within(index()).getAllByRole('button').map((b) => [b.querySelector('.set-name')?.textContent, b.querySelectorAll('svg').length])).toEqual(NAMES.map((n) => [n, 1]))
  expect(within(screen.getByRole('region', { name: 'Conexiones' })).getByText(/Tus agentes nunca los reciben/).textContent).toBe('Tus tokens se guardan cifrados en el Llavero de tu Mac. Una vez guardados no se pueden volver a ver: solo reemplazar o borrar. Tus agentes nunca los reciben.')

  // What is half typed stays there while another section is looked at.
  await user.click(within(screen.getByRole('region', { name: 'GitHub' })).getByRole('button', { name: 'Conectar' }))
  await user.type(screen.getByLabelText('Token'), 'ghp_half')
  // Each one opens from its top, however far down the last one was.
  const top = vi.fn()
  document.querySelector('main')!.scrollTo = top
  for (const [i, name] of NAMES.entries()) {
    // A cluster is not asked until its section is looked at.
    expect(vi.mocked(pods.check).mock.calls).toHaveLength(i > 2 ? 1 : 0)
    await user.click(entry(name))
    expect([chosen(), headings()]).toEqual([[name], HEADINGS[i]])
  }
  expect(top.mock.calls).toEqual(NAMES.map(() => [{ top: 0 }]))
  expect(document.querySelectorAll('.set-section')).toHaveLength(NAMES.length)
  await user.click(entry('Conexiones'))
  expect((screen.getByLabelText('Token') as HTMLInputElement).value).toBe('ghp_half')
})

it('a forge card reads the forge it is given', async () => {
  mockApi({ forges: { github: { saved: true, account: 'ana', site: 'https://github.com' } } })
  const told = vi.fn()
  const card = (forge: ForgeId) => (
    <UiProvider>
      <ForgeCard forge={forge} onSaved={told} />
    </UiProvider>
  )
  const { rerender } = render(card('github'))
  await waitFor(() => expect(told.mock.calls).toEqual([['github', true]]))
  rerender(card('gitlab'))
  await waitFor(() => expect(told.mock.calls).toEqual([['github', true], ['gitlab', false]]))
})

it('the index says how each stands', async () => {
  const forges: Partial<Record<ForgeId, ForgeStatus>> = { gitlab: { saved: true, account: 'pau', site: 'https://gitlab.com' } }
  const repo = (id: string) => ({ id, path: `/r/${id}`, override: null, health: 'ok' }) as never
  mockApi({ forges, repos: [repo('shop-web'), repo('orders-api')], dictation: dictationState('parakeet', { parakeet: { state: 'here' } }) }, { tutorialSeen: true, theme: 'dark', language: 'es', folded: {} })
  const types = (await window.atril.notify.get()).types
  const kinds = Object.keys(types).length
  vi.mocked(window.atril.notify.get).mockResolvedValue({ ...(await window.atril.notify.get()), types: Object.fromEntries(Object.keys(types).map((k, i) => [k, i < 2 ? 'mac' : 'list'])) } as NotifySettings)
  vi.mocked(window.atril.mcp.get).mockResolvedValue({ on: true, acts: false, address: 'x' })
  vi.mocked(window.atril.pods.clusters).mockResolvedValue({ names: ['shop', 'test'], current: 'shop' })
  render(alone())
  await waitFor(() => expect(states()).toEqual(['2 de 3 conectadas', '2 repos', '2 clústeres', `2 de ${kinds} llegan al Mac`, 'Oscuro · Español', 'Apagado', 'Pueden entrar', 'Parakeet v3', 'Fallos y diagnóstico']))
  cleanup()

  // One repo is one; what could not be read says nothing.
  mockApi({ repos: [repo('shop-web')] })
  vi.mocked(window.atril.pods.clusters).mockResolvedValue({ names: ['shop'], current: 'shop' })
  window.atril.settings.jira.status = () => Promise.reject(new Error('read died'))
  window.atril.notify.get = () => Promise.reject(new Error('read died'))
  window.atril.mcp.get = () => Promise.reject(new Error('read died'))
  window.atril.phone.get = () => Promise.reject(new Error('read died'))
  window.atril.dictation.get = () => Promise.reject(new Error('read died'))
  render(alone())
  await waitFor(() => expect(states()).toEqual([null, '1 repo', '1 clúster', null, 'Automático · Sistema', null, null, null, 'Fallos y diagnóstico']))
  cleanup()

  // Nor what is still being read.
  mockApi({}, { tutorialSeen: true, theme: 'light', language: 'en', folded: {} })
  window.atril.repos.list = () => new Promise(() => undefined)
  render(alone())
  const english = (): (string | null)[] => within(screen.getByRole('navigation', { name: 'Settings sections' })).getAllByRole('button').map((b) => b.querySelector('.set-state')?.textContent ?? null)
  await waitFor(() => expect(english()).toEqual(['1 of 3 connected', null, null, expect.stringMatching(/ of \d+ reach the Mac$/), 'Light · English', 'Off', 'Off', 'No model yet', 'Failures and diagnostics']))
})

it('what is asked for from outside opens its section', async () => {
  const issue = { key: 'PF-1', summary: 'Entrega', type: 'Task', status: 'To Do', statusId: '1', project: 'PF', components: [], group: 'todo', repoId: 'shop-web' } as const
  const api = mockApi({ proposal: { command: 'claude', repoId: 'shop-web', branch: 'feat/pf-1' }, issues: [{ ...issue, components: [] }], repos: [{ id: 'shop-web', path: '/r', mode: 'worktree', reason: '', health: 'ok' }] }, { tutorialSeen: true, theme: 'auto', folded: {} })
  const user = userEvent.setup()
  render(<App />)
  await user.click(rail(/Ajustes/))
  await user.click(entry('Ayuda'))

  // The palette asks for a connection with another section on screen.
  act(() => api.menu({ kind: 'palette' }))
  await user.type(await screen.findByRole('combobox'), 'Conectar GitHub')
  await user.keyboard('{Enter}')
  await waitFor(() => expect(chosen()).toEqual(['Conexiones']))
  await waitFor(() => expect(screen.getByLabelText('Token')).toBeTruthy())

  // Out and in again by the rail starts over, on the connections and with the row folded.
  await user.click(rail(/Tareas/))
  await user.click(rail(/Ajustes/))
  expect([chosen(), screen.queryByLabelText('Token')]).toEqual([['Conexiones'], null])

  // A task that cannot start because its repo's folder is gone: the dialog gives way to the repos.
  window.atril.jira.start = async () => ({ error: 'La carpeta de shop-web ya no existe (/r).', fix: 'settings' })
  await user.click(rail(/Tareas/))
  await user.keyboard('{Alt>}')
  await user.click(await screen.findByRole('button', { name: /^Empezar/ }))
  await user.keyboard('{/Alt}')
  const go = await within(await screen.findByRole('dialog')).findByRole<HTMLButtonElement>('button', { name: 'Empezar' })
  await waitFor(() => expect(go.disabled).toBe(false))
  await user.click(go)
  await user.click(await screen.findByRole('button', { name: 'Abrir Ajustes' }))
  expect([screen.queryByRole('dialog'), chosen()]).toEqual([null, ['Repos']])

  // A task of one's own with no repo to put it in.
  cleanup()
  mockApi({}, { tutorialSeen: true, theme: 'auto', folded: {} })
  render(<App />)
  await user.click(rail(/Tareas/))
  await user.click(await screen.findByRole('button', { name: 'Nueva tarea' }))
  await user.click(await within(await screen.findByRole('dialog')).findByRole('button', { name: /Ajustes/ }))
  expect([screen.queryByRole('dialog'), chosen()]).toEqual([null, ['Repos']])
  cleanup()

  // The tutorial's last three steps point at a card each, on screen.
  mockApi({ jira: { saved: false } }, { tutorialSeen: false, theme: 'auto', folded: {} })
  render(<App />)
  await user.click(await screen.findByRole('button', { name: 'Enséñamelo · 3 min' }))
  for (const [target, name] of [['connections', 'Conexiones'], ['repos', 'Repos'], ['appearance', 'Apariencia e idioma']] as const) {
    for (let i = 0; i < 30 && !document.querySelector(`.set-section:not([hidden]) [data-tour="${target}"]`); i++) await user.click(await screen.findByRole('button', { name: 'Siguiente' }))
    expect(chosen()).toEqual([name])
  }
  await act(async () => undefined)
  cleanup()

  // The dev photos of a card open where it is.
  const card = (): HTMLElement | null => screen.queryByText('Harness · 0 de 0')
  for (const [view, name] of [['settings-board', 'Conexiones'], ['create-repo', 'Repos'], ['settings-harness', 'Repos'], ['settings-crashes', 'Ayuda']] as const) {
    mockApi({ repos: [{ id: 'web', path: '/r/web', mode: 'worktree', reason: '', health: 'ok' }], harness: { web: { items: [] } } }, { tutorialSeen: true, theme: 'auto', folded: {} })
    window.atril.snapshotView = async () => view
    render(<App />)
    await waitFor(() => expect(chosen()).toEqual([name]))
    // One of them opens the Harness of every repo, and no other does.
    if (view === 'settings-harness') await waitFor(() => expect(card()).toBeTruthy())
    else if (name === 'Repos') expect(card()).toBeNull()
    cleanup()
  }
})

it('the index is beside the section, or a row over it in a narrow window', () => {
  const css = readFileSync(join(__dirname, '..', 'styles.css'), 'utf8')
  const rule = (from: string, sel: string): string => from.split(`${sel} {`)[1]?.split('}')[0] ?? ''
  expect(rule(css, '\n.set-body')).toContain('grid-template-columns: 220px minmax(0, 760px)')
  // Nothing moves when how each stands is read, and the one under the pointer is not taken for the one chosen.
  expect(rule(css, '\n.set-index button')).toContain('grid-template-rows: auto 18px')
  expect(rule(css, '\n.set-index button:hover:not([aria-current])')).not.toContain('background: var(--chip)')
  const narrow = css.split('@media (max-width: 999px) {\n  .set-body')[1] ?? ''
  expect(narrow.split('}')[0]).toContain('grid-template-columns: minmax(0, 760px)')
  expect(rule(narrow, '  .set-index')).toMatch(/display: flex;\s+overflow-x: auto/)
  expect(rule(narrow, '  .set-index button')).toContain('grid-template-rows: auto;')
  expect(rule(narrow, '  .set-state')).toContain('display: none')
})
