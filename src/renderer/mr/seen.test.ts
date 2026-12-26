// @vitest-environment jsdom
import { createElement } from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrItem, MrLists, MrPageFile, MrThread, UiState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const URL_ = 'https://git.example.com/acme/web/-/merge_requests/7'
const mr: MrItem = { forge: 'gitlab', url: URL_, title: 'Envío con IVA', project: 'acme/web', author: 'pau', branch: 'feat/x', target: 'main', updatedAt: new Date().toISOString() }
const lists = (o: Partial<MrLists>): MrLists => ({ connected: ['gitlab'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...o })
const file = (path: string, text: string): MrPageFile => ({ path, oldPath: path, added: 1, removed: 0, lines: [{ kind: 'added', new: 1, text }] })
const FILES = (b = 'dos') => [file('a.ts', 'uno'), file('b.ts', b), { ...file('big.json', ''), lines: [], added: 900, removed: 3, cut: true as const }]
const th = (id: string, o: Partial<MrThread>): MrThread => ({ id, forge: 'gitlab', file: 'a.ts', line: 1, comments: [{ id, author: 'eva', at: new Date().toISOString(), body: `hilo ${id}` }], yourTurn: false, ...o })

beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  cleanup()
})

async function code(stored: UiState, files: MrPageFile[]) {
  cleanup()
  mockApi({ mrs: lists({ review: [mr] }), pages: { [URL_]: { files, reviewers: [], head: 'h1' } }, threads: { [URL_]: { threads: [th('1', { resolved: false }), th('2', { resolved: true }), th('3', { line: undefined }), th('4', { file: 'big.json', resolved: false }), th('5', { line: 90, resolved: false })], more: false } }, drafts: { [URL_]: { head: 'h1', stale: false, canSend: false, drafts: [{ id: 'd1', lens: 'tests', severity: 'nit', file: 'a.ts', line: 1, text: 'borrador de la línea', state: 'open' }] } } }, stored)
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await user.click(await screen.findByRole('button', { name: /^Envío con IVA/ }))
  await user.click(await screen.findByRole('tab', { name: /^Código/ }))
  const region = (name: string) => screen.getByRole('region', { name })
  await screen.findByRole('region', { name: 'a.ts' })
  const seen = (name: string) => within(region(name)).getByRole('checkbox', { name: 'Visto' }) as HTMLInputElement
  const list = screen.getByRole('navigation', { name: 'Archivos' })
  const fold = (name: string) => within(region(name)).getByRole('button', { name })
  const state = (name: string) => [seen(name).checked, fold(name).getAttribute('aria-expanded'), !!region(name).querySelector('.mr-ln')]
  return { user, region, seen, list, fold, state }
}

it('a file is marked as seen', async () => {
  const stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }
  const s = await code(stored, FILES())
  // The list comes first; the file without lines has no box and is not counted.
  expect(within(s.list).getAllByRole('button').map((b) => b.textContent)).toEqual(['a.ts1 sin resolver+1 −0', 'b.ts+1 −0', 'big.json1 sin resolver+900 −3'])
  expect(within(s.list).getByText('0 de 2 vistos')).toBeTruthy()
  expect(within(s.region('big.json')).queryByRole('checkbox')).toBeNull()
  const big = s.region('big.json')
  expect([within(big).queryByRole('button', { name: 'big.json' }), big.querySelector('.mr-lines'), big.querySelector('h3 > span')!.getAttribute('tabindex'), big.querySelector('.mr-file-n')!.textContent]).toEqual([null, null, '-1', '+900 −3'])
  const threads = () => s.region('a.ts').querySelectorAll('.mr-thread').length
  expect([threads(), within(s.list).getAllByRole('button').map((b) => b.className)]).toEqual([3, ['', '', '']])

  await s.user.click(within(s.region('a.ts')).getByRole('button', { name: 'Comentar la línea 1' }))
  await s.user.keyboard('a medias')
  await s.user.click(s.seen('a.ts'))
  expect(s.state('a.ts')).toEqual([true, 'false', false])
  expect(within(s.list).getByText('1 de 2 vistos')).toBeTruthy()
  expect([threads(), within(s.list).getAllByRole('button').map((b) => b.className)]).toEqual([2, ['seen', '', '']])
  // Folded, what is not resolved still shows, and so do its drafts and what is being written.
  expect([within(s.region('a.ts')).getByText('borrador de la línea').tagName, (within(s.region('a.ts')).getByRole('textbox', { name: 'Comentar a.ts:1' }) as HTMLTextAreaElement).value]).toEqual(['P', 'a medias'])
  expect(['hilo 1', 'hilo 3', 'hilo 2'].map((x) => !!within(s.region('a.ts')).queryByText(x))).toEqual([true, true, false])
  // Its name folds and unfolds without touching «Visto».
  await s.user.click(s.fold('a.ts'))
  expect(s.state('a.ts')).toEqual([true, 'true', true])
  await s.user.click(s.fold('b.ts'))
  expect(s.state('b.ts')).toEqual([false, 'false', false])
  // The list takes the focus there, unfolded.
  await s.user.click(within(s.list).getByRole('button', { name: /^b\.ts/ }))
  expect([document.activeElement === s.fold('b.ts'), s.state('b.ts')]).toEqual([true, [false, 'true', true]])
  // «Visto» folds what had been unfolded by hand.
  await s.user.click(s.seen('b.ts'))
  expect(s.state('b.ts')).toEqual([true, 'false', false])

  // It lasts, and is gone for the file that changed.
  const again = await code(stored, FILES('otro'))
  expect([again.state('a.ts'), again.state('b.ts')]).toEqual([[true, 'false', false], [false, 'true', true]])
  await again.user.click(again.seen('a.ts'))
  expect(again.state('a.ts')).toEqual([false, 'true', true])
  expect((await code(stored, FILES())).state('a.ts')).toEqual([false, 'true', true])
})
