// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrCheck, MrChecks, MrCommits, MrItem, MrLists } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const GH = 'https://github.com/acme/web/pull/1'
const TWO = 'https://github.com/acme/web/pull/2'
const ago = (h: number): string => new Date(Date.now() - h * 3_600_000).toISOString()
const MR: MrItem = { forge: 'github', url: GH, title: 'Envío con IVA', project: 'acme/web', author: 'ana', updatedAt: ago(1), target: 'main', branch: 'feat/iva' }
const COMMITS = { commits: [{ sha: 'abcdef1234', title: '<b>suma</b> el IVA', author: 'Eva', at: ago(3), url: 'https://h/c1' }] }
const check = (name: string, state: MrCheck['state'], o: Partial<MrCheck> = {}): MrCheck => ({ name, state, url: `https://h/${name}`, ...o })

let hidden = false
beforeEach(() => {
  hidden = false
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden)
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})
const see = async (now: boolean): Promise<void> => {
  hidden = !now
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
}
async function open() {
  const lists: MrLists = { connected: ['github'], mine: [], review: [MR, { ...MR, forge: 'gitlab', url: TWO, title: 'Otra' }], following: [], more: { mine: [], review: [], following: [] }, errors: [] }
  const mr = vi.mocked(mockApi({ mrs: lists, pages: { [GH]: { files: [], reviewers: [] }, [TWO]: { files: [], reviewers: [] } } }).mrApi)
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
  const tab = (name: string | RegExp) => user.click(screen.getByRole('tab', { name }))
  const pane = () => within(screen.getByRole('tabpanel'))
  return { mr, user, tab, pane, text: () => screen.getByRole('tabpanel').textContent }
}
const later = <T,>(): { it: Promise<T>; go: (v: T) => Promise<void> } => {
  let done!: (v: T) => void
  const p = new Promise<T>((r) => (done = r))
  return { it: p, go: (v) => act(async () => done(v)) }
}

it('the commits and the checks have their tabs', async () => {
  const s = await open()
  expect(screen.getAllByRole('tab').map((e) => e.textContent!.replace(/ \d+$/, ''))).toEqual(['Conversación', 'Código', 'Commits', 'Pruebas'])
  expect([s.mr.commits.mock.calls, s.mr.checks.mock.calls]).toEqual([[], []])
  for (const [name, what, reading, none, one, shown, cant] of [
    ['Commits', 'commits', 'Leyendo los commits…', 'Esta MR no tiene commits.', COMMITS, '<b>suma</b> el IVA', 'No puedo enseñarte los commits de esta MR.'],
    ['Pruebas', 'checks', 'Leyendo las pruebas…', 'Esta MR no tiene pruebas.', { checks: [check('unit', 'passed')] }, 'unit', 'No puedo enseñarte las pruebas de esta MR.']
  ] as const) {
    const api = s.mr[what] as unknown as { mockReturnValueOnce: (v: unknown) => void; mockImplementationOnce: (f: () => unknown) => void; mock: { calls: unknown[] } }
    const first = later<unknown>()
    api.mockReturnValueOnce(first.it)
    expect(screen.getByRole('tab', { name }).className).toBe('')
    await s.tab(name)
    const tab = screen.getByRole('tab', { name })
    expect([tab.getAttribute('aria-selected'), tab.className, s.text(), api.mock.calls]).toEqual(['true', 'on', reading, [[GH]]])
    await first.go({ [what]: [] })
    expect(s.text()).toBe(`${none}Volver a comprobar`)
    // Read again: the rows stay until the answer, and through a failure.
    api.mockReturnValueOnce(Promise.resolve({ ...one, more: true }))
    await s.user.click(s.pane().getByRole('button', { name: 'Volver a comprobar' }))
    expect(s.text()).toContain(shown)
    expect(s.text()).toContain('No están todos aquí. Abrir en GitHub ↗')
    expect(s.pane().getAllByRole('listitem')).toHaveLength(1)
    await s.user.click(s.pane().getByRole('button', { name: 'Abrir en GitHub ↗' }))
    expect(s.mr.open).toHaveBeenLastCalledWith(GH)
    const again = later<unknown>()
    api.mockReturnValueOnce(again.it)
    await s.user.click(s.pane().getByRole('button', { name: 'Volver a comprobar' }))
    expect(s.text()).not.toContain(reading)
    expect([s.text()!.includes(shown), s.pane().getByRole<HTMLButtonElement>('button', { name: 'Volver a comprobar' }).disabled]).toEqual([true, true])
    await again.go({ error: 'GitHub no responde.', detail: 'HTTP 503', fix: 'retry' })
    for (const said of ['GitHub no responde.', cant, 'HTTP 503']) expect(s.pane().getByRole('alert').textContent).toContain(said)
    expect(s.pane().getAllByRole('listitem').some((e) => e.textContent!.includes(shown))).toBe(true)
    api.mockReturnValueOnce(Promise.resolve(one))
    await s.user.click(within(s.pane().getByRole('alert')).getByRole('button', { name: 'Volver a comprobar' }))
    expect([s.pane().queryByRole('alert'), s.text()!.includes('No están todos')]).toEqual([null, false])
    // Opened again it is read again, and an answer for a tab that was left is dropped.
    const old = later<unknown>()
    api.mockReturnValueOnce(old.it)
    await s.tab(/^Código/)
    await s.tab(name)
    expect(s.text()).toBe(reading)
    await s.tab(/^Código/)
    api.mockReturnValueOnce(Promise.resolve({ [what]: [] }))
    await s.tab(name)
    await old.go(one)
    expect(s.text()).not.toContain(shown)
    // Main itself failing is told too.
    api.mockImplementationOnce(() => Promise.reject(new Error('x')))
    await s.user.click(s.pane().getByRole('button', { name: 'Volver a comprobar' }))
    expect(s.pane().getByRole('alert').textContent).toContain('Atril no ha podido hacerlo.')
    expect(s.pane().queryByText('Ver detalle')).toBeNull()
  }
  // Nor does the answer of one MR reach the next.
  const left = later<MrChecks>()
  s.mr.checks.mockReturnValueOnce(left.it)
  await s.user.click(s.pane().getByRole('button', { name: 'Volver a comprobar' }))
  await s.user.click(screen.getByRole('button', { name: /Tus MR/ }))
  await s.user.click(await screen.findByRole('button', { name: /^Otra/ }))
  s.mr.checks.mockResolvedValueOnce({ checks: [], more: true })
  await s.tab('Pruebas')
  await left.go({ checks: [check('ajena', 'passed')] })
  expect([s.mr.checks.mock.calls.at(-1), s.text()]).toEqual([[TWO], 'Esta MR no tiene pruebas.No están todos aquí. Abrir en GitLab ↗Volver a comprobar'])
  // The token: Settings is where it is fixed.
  s.mr.commits.mockResolvedValueOnce({ error: 'GitHub ha rechazado tu token.', fix: 'settings' })
  await s.tab('Commits')
  await s.user.click(s.pane().getByRole('button', { name: 'Abrir Ajustes' }))
  expect(await screen.findByRole('heading', { name: 'Ajustes' })).toBeTruthy()
})

it('each row opens its place on the forge', async () => {
  const s = await open()
  s.mr.commits.mockResolvedValue({ commits: [...COMMITS.commits, { sha: '0123456789', title: 'sin firma', author: '', at: '', url: 'https://h/c2' }] })
  await s.tab('Commits')
  const [row, bare] = s.pane().getAllByRole('listitem')
  expect(row!.textContent).toBe('<b>suma</b> el IVAEva · hace 3 h · abcdef1Ver commit')
  expect(bare!.textContent).toBe('sin firma0123456Ver commit')
  await s.user.click(within(row!).getByRole('button', { name: 'Ver commit: <b>suma</b> el IVA' }))
  expect(window.atril.chat.open).toHaveBeenLastCalledWith('https://h/c1')

  s.mr.checks.mockResolvedValue({ checks: [check('e2e', 'failed', { group: 'test', seconds: 90 }), check('lint', 'failed', { optional: true, seconds: 7 }), check('build', 'running'), check('deploy', 'waiting'), check('unit', 'passed'), check('docs', 'skipped')] })
  await s.tab('Pruebas')
  expect(s.pane().getAllByRole('listitem').map((e) => e.textContent)).toEqual(['Fallae2etest · 1 min 30 sVer registro', 'Fallalint7 s · puede fallarVer registro', 'En cursobuildVer registro', 'EsperandodeployVer registro', 'PasaunitVer registro', 'SaltadadocsVer registro'])
  expect(s.pane().getAllByRole('listitem').map((e) => e.querySelector('.tag')!.className)).toEqual(['tag ci-fail', 'tag ci-fail', 'tag ci-running', 'tag', 'tag ci-pass', 'tag'])
  // The colours hold wherever the tag is.
  const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
  for (const [k, colour] of [['fail', 'bad-text'], ['pass', 'text'], ['running', 'run-text']]) expect(css).toMatch(new RegExp(`\\n\\.tag\\.ci-${k} \\{[^}]*color: var\\(--${colour}\\)`))
  await s.user.click(s.pane().getByRole('button', { name: 'Ver registro: e2e' }))
  expect(window.atril.chat.open).toHaveBeenLastCalledWith('https://h/e2e')
})

it('what still runs is followed while it is on screen', async () => {
  const s = await open()
  vi.useFakeTimers()
  const press = (name: string | RegExp) => act(async () => screen.getByRole('tab', { name }).click())
  const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
  const n = (): number => s.mr.checks.mock.calls.length
  const say = (...states: MrCheck['state'][]) => s.mr.checks.mockResolvedValue({ checks: states.map((x, i) => check(`c${i}`, x)) } satisfies MrChecks)
  say('passed', 'running')
  await press('Pruebas')
  await wait(14_999)
  expect(n()).toBe(1)
  say('waiting')
  await wait(1)
  expect(n()).toBe(2)
  await wait(15_000)
  expect(n()).toBe(3)
  // Out of sight it is not asked, and back in sight at once.
  await see(false)
  await wait(60_000)
  expect(n()).toBe(3)
  await see(true)
  expect(n()).toBe(4)
  await wait(14_999)
  expect(n()).toBe(4)
  // A failure ends it; asking by hand goes on with it.
  s.mr.checks.mockResolvedValue({ error: 'x', fix: 'retry' })
  await wait(1)
  await wait(60_000)
  await see(false)
  await see(true)
  expect(n()).toBe(5)
  say('running')
  await act(async () => s.pane().getByRole('button', { name: 'Volver a comprobar' }).click())
  await wait(15_000)
  expect(n()).toBe(7)
  // Opened with the window out of sight, it waits for it.
  await press(/^Código/)
  await wait(60_000)
  expect(n()).toBe(7)
  hidden = true
  await press('Pruebas')
  await wait(60_000)
  expect(n()).toBe(8)
  // Nothing runs any more.
  say('failed', 'passed', 'skipped')
  await see(true)
  await wait(60_000)
  await see(false)
  await see(true)
  expect(n()).toBe(9)
  // Leaving the MR ends it too.
  say('running')
  await act(async () => s.pane().getByRole('button', { name: 'Volver a comprobar' }).click())
  await act(async () => screen.getByRole('button', { name: /Tus MR/ }).click())
  await wait(60_000)
  await see(false)
  await see(true)
  expect(n()).toBe(10)
  await act(async () => screen.getByRole('button', { name: /^Envío con IVA/ }).click())
  // Commits are never followed.
  s.mr.commits.mockResolvedValue(COMMITS satisfies MrCommits)
  await press('Commits')
  await wait(60_000)
  await see(false)
  await see(true)
  expect(s.mr.commits.mock.calls.length).toBe(1)
})
