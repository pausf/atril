// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrActResult, MrItem, MrListName, MrLists, MrPage, MrPageFile, MrThread } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const URL_ = 'https://github.com/acme/web/pull/1'
const NOW = new Date().toISOString()
const MR: MrItem = { forge: 'github', url: URL_, title: 'Envío con IVA', project: 'acme/web', author: 'pau', updatedAt: NOW, branch: 'feat/iva' }
const F = '```'
const fence = (text: string, word = 'suggestion'): string => `${F}${word}\n${text}${F}`
const FILE: MrPageFile = {
  path: 'src/envio.ts',
  oldPath: 'src/viejo.ts',
  added: 1,
  removed: 1,
  lines: [
    { kind: 'context', old: 7, new: 7, text: 'siete' },
    { kind: 'removed', old: 8, text: 'viejo' },
    { kind: 'added', new: 8, text: 'ocho' },
    { kind: 'context', old: 9, new: 9, text: 'nueve' }
  ]
}
const PAGE: MrPage = { files: [FILE], head: 'h1', reviewers: [] }
const said = (body: string, id = 'c1', author = 'marta') => ({ id, author, at: NOW, body })
const th = (body: string, o: Partial<MrThread> = {}): MrThread => ({ id: 't1', forge: 'github', file: 'src/envio.ts', line: 8, comments: [said(body)], yourTurn: false, ...o })

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  vi.restoreAllMocks()
  cleanup()
})

async function open(threads: MrThread[], { page = PAGE, list = 'mine' as MrListName } = {}) {
  cleanup()
  const lists: MrLists = { connected: ['github'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], [list]: [MR] }
  const api = mockApi({ mrs: lists, pages: { [URL_]: page }, threads: { [URL_]: { threads, more: false } } })
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
  const view = await screen.findByRole('region', { name: 'Envío con IVA' })
  await waitFor(() => expect(view.querySelector('.mr-thread')).toBeTruthy())
  await within(view).findByRole('tab', { name: `Código ${'files' in page ? page.files.length : 0}` })
  const changes = () => within(view).queryAllByRole('group', { name: /^Cambio que propone/ })
  const rows = (el: HTMLElement) => [...el.querySelectorAll('.mr-ln')].map((l) => l.textContent)
  return { api: api.mrApi, user, view, changes, rows, apply: () => within(view).queryByRole('button', { name: 'Aplicar el cambio' }) }
}

it('a proposed change shows as a change', async () => {
  // In its place, between the words around it, which keep their format.
  let s = await open([th(`Mejor **así**:\n\n${fence('OCHO\nY MÁS\n')}\n\n¿Te parece?`)])
  const [change] = s.changes()
  expect(change!.getAttribute('aria-label')).toBe('Cambio que propone marta')
  expect(change!.firstElementChild!.textContent).toBe('Cambio que propone marta')
  expect(s.rows(change!)).toEqual(['−ocho', '+OCHO', '+Y MÁS'])
  expect([...change!.querySelectorAll('.mr-ln')].map((l) => l.className)).toEqual(['mr-ln removed', 'mr-ln added', 'mr-ln added'])
  const text = s.view.querySelector('.mr-comment')!.textContent!
  expect(text.indexOf('Mejor así')).toBeLessThan(text.indexOf('ocho'))
  expect(text.indexOf('¿Te parece?')).toBeGreaterThan(text.indexOf('Y MÁS'))
  expect(within(s.view).getByText('así').tagName).toBe('STRONG')

  // Its own numbers, the thread's first line, two in a comment, and none inside.
  s = await open([th(`${fence('A\n', 'suggestion:-1+1')}\n${fence('')}`)])
  expect(s.changes().map(s.rows)).toEqual([['−siete', '−ocho', '−nueve', '+A'], ['−ocho']])
  expect(s.changes().map((c) => !!within(c).queryByText('Quita estas líneas'))).toEqual([false, true])
  s = await open([th(fence('A\n'), { from: 7 })])
  expect(s.rows(s.changes()[0]!)).toEqual(['−siete', '−ocho', '+A'])
  // The file by its old name.
  s = await open([th(fence('A\n'), { file: 'src/viejo.ts' })])
  expect(s.rows(s.changes()[0]!)).toEqual(['−ocho', '+A'])

  // Lines the diff does not have: only what comes, and nothing to press.
  for (const [body, o] of [[fence('A\n', 'suggestion:-0+3'), {}], [fence('A\n'), { file: 'otro.ts' }]] as const) {
    s = await open([th(body, o)])
    expect([s.rows(s.changes()[0]!), s.apply()]).toEqual([['+A'], null])
  }
  // Already in the code on screen: nothing goes, nothing to press.
  s = await open([th(fence('ocho\n'))])
  expect([s.rows(s.changes()[0]!), s.apply()]).toEqual([['+ocho'], null])
  // The same with Windows line ends, and lines that were added beside it.
  const code = (...text: string[]) => ({ page: { ...PAGE, files: [{ ...FILE, lines: text.map((x, i) => ({ kind: 'context' as const, old: i + 7, new: i + 7, text: x })) }] } })
  s = await open([th(fence('ocho\n'))], code('siete\r', 'ocho\r'))
  expect([s.rows(s.changes()[0]!), s.apply()]).toEqual([['+ocho'], null])
  s = await open([th(fence('ocho\nNUEVA\n'))], code('siete', 'ocho', 'NUEVA'))
  expect([s.rows(s.changes()[0]!), s.apply()]).toEqual([['+ocho', '+NUEVA'], null])
  s = await open([th(fence('OCHO\n'))], code('siete\r', 'ocho\r'))
  expect(s.rows(s.changes()[0]!)).toEqual(['−ocho', '+OCHO'])
  // Taking out an empty line is a change.
  s = await open([th(fence(''))], { page: { ...PAGE, files: [{ ...FILE, lines: [{ kind: 'context', old: 8, new: 8, text: '' }] }] } })
  expect([s.rows(s.changes()[0]!), !!s.apply()]).toEqual([['−'], true])
  // Not a change: another word, outdated, on no line, on no file, on the old side or from it.
  for (const [body, o] of [[fence('A\n', 'ts'), {}], [fence('A\n'), { outdated: true }], [fence('A\n'), { line: undefined }], [fence('A\n'), { file: undefined }], [fence('A\n'), { side: 'old' }], [fence('A\n'), { mixed: true }]] as Array<[string, Partial<MrThread>]>) {
    s = await open([th(body, o)])
    expect(s.changes(), JSON.stringify(o)).toEqual([])
    expect(s.view.querySelector('.mr-comment .md-code')!.textContent).toContain('A')
  }
})

it('a proposed change is applied with a yes', async () => {
  const two = `Mira:\n\n${fence('A\n')}\n${fence('B\n')}`
  const s = await open([th('nada', { comments: [said('nada'), said(two, 'c2', 'leo')] })])
  const ask = async (i = 1) => {
    await s.user.click(within(s.changes()[i]!).getByRole('button', { name: 'Aplicar el cambio' }))
    return screen.getByRole('dialog', { name: '¿Aplicar este cambio en feat/iva?', description: 'Se sube un commit a tu nombre.' })
  }
  let dialog = await ask()
  expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancelar' }))
  await s.user.keyboard('{Escape}')
  expect([screen.queryByRole('dialog'), vi.mocked(s.api.applyChange).mock.calls]).toEqual([null, []])

  // Refused: the dialog goes, and the thread says why with its one button.
  const counts = () => [s.api.page, s.api.threads, s.api.list].map((f) => vi.mocked(f as () => unknown).mock.calls.length)
  const no = async (r: MrActResult): Promise<HTMLElement> => {
    vi.mocked(s.api.applyChange).mockResolvedValueOnce(r)
    await s.user.click(within(await ask()).getByRole('button', { name: 'Aplicar' }))
    const alert = await within(s.view).findByRole('alert')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(alert.closest('article')!.contains(s.changes()[0]!)).toBe(true)
    return alert
  }
  let alert = await no({ error: 'Este archivo no se puede cambiar desde aquí.', fix: 'forge' })
  expect(alert.textContent).toContain('Este archivo no se puede cambiar desde aquí.')
  await s.user.click(within(alert).getByRole('button', { name: 'Abrir en GitHub ↗' }))
  expect(s.api.open).toHaveBeenCalledWith(URL_)
  expect(within(s.view).queryByRole('alert')).toBeNull()
  alert = await no({ error: 'Ese cambio ya no encaja con el código: actualiza y vuelve a mirarlo.', fix: 'retry' })
  const before = counts()
  await s.user.click(within(alert).getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(counts()).toEqual(before.map((n) => n + 1)))
  // What fails to come back leaves what was there.
  vi.mocked(s.api.page).mockRejectedValueOnce(new Error('x'))
  vi.mocked(s.api.threads).mockRejectedValueOnce(new Error('x'))
  alert = await no({ error: 'x', fix: 'retry' })
  await s.user.click(within(alert).getByRole('button', { name: 'Volver a comprobar' }))
  await waitFor(() => expect(counts()).toEqual(before.map((n) => n + 2)))
  expect(s.changes()).toHaveLength(2)
  await no({ error: 'GitHub ha rechazado tu token.', fix: 'settings' })

  // With the yes, once: which comment, which of its changes, and the head on screen.
  let answer!: (r: MrActResult) => void
  vi.mocked(s.api.applyChange).mockReset().mockReturnValueOnce(new Promise((r) => (answer = r)))
  dialog = await ask()
  const yes = within(dialog).getByRole('button', { name: 'Aplicar' }) as HTMLButtonElement
  await s.user.dblClick(yes)
  expect(yes.disabled).toBe(true)
  expect(vi.mocked(s.api.applyChange).mock.calls).toEqual([[URL_, { thread: 't1', comment: 'c2', nth: 1, head: 'h1', change: { lines: ['B'] } }, true]])
  expect(within(s.view).queryByRole('alert')).toBeNull()
  const now = counts()
  vi.mocked(s.api.threads).mockResolvedValue({ threads: [th(two, { outdated: true })], more: false })
  answer({ done: true })
  expect((await within(s.view).findByText('Aplicado en feat/iva. Si tienes el trabajo abierto, tráete el commit.')).getAttribute('role')).toBe('status')
  expect(screen.queryByRole('dialog')).toBeNull()
  await waitFor(() => expect(counts()).toEqual(now.map((n) => n + 1)))
  await waitFor(() => expect(s.changes()).toEqual([]))
  expect(within(s.view).getByText(/^Aplicado en feat\/iva/)).toBeTruthy()
})

it('a proposed change is offered only where it can be applied', async () => {
  expect((await open([th(fence('A\n'))])).apply()).toBeTruthy()
  expect((await open([th(fence('A\n'))], { list: 'review' })).apply()).toBeNull()
  expect((await open([th(fence('A\n'))], { page: { files: [FILE], reviewers: [] } })).apply()).toBeNull()
  // GitLab says which are still open; when it counts them otherwise, none is.
  const lab = async (changes?: Array<'open' | 'applied' | 'closed'>) => {
    const s = await open([th('', { forge: 'gitlab', comments: [{ ...said(`${fence('A\n')}\n${fence('B\n')}`), ...(changes && { changes }) }] })])
    return s.changes().map((c) => (within(c).queryByRole('button') ? 'button' : (c.querySelector('.tag')?.textContent ?? 'none')))
  }
  expect(await lab(['open', 'applied'])).toEqual(['button', 'Aplicado'])
  // What an applied one took out is no longer in the code: the line there now is not it.
  const s = await open([th(fence('A\n'), { forge: 'gitlab', comments: [{ ...said(fence('A\n')), changes: ['applied'] }] })])
  expect(s.rows(s.changes()[0]!)).toEqual(['+A'])
  expect(await lab(['closed', 'open'])).toEqual(['none', 'button'])
  // Nor is it known what a closed one would take out: the code may have moved under it.
  expect((await open([th(fence('A\n'), { forge: 'gitlab', comments: [{ ...said(fence('A\n')), changes: ['closed'] }] })])).changes()[0]!.querySelectorAll('.removed')).toHaveLength(0)
  expect(await lab(['open'])).toEqual(['none', 'none'])
  expect(await lab()).toEqual(['none', 'none'])
})
