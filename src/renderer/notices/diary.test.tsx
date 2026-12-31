// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { AgentState, AgentWait, Notice } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', () => ({ Terminal: () => null }))

let n = 0
const at = (when: string): number => new Date(`2026-12-${when}:00`).getTime()
const notice = (kind: Notice['kind'], when: string, o: Partial<Notice> = {}): Notice => ({ id: `n${n++}`, kind, title: 'MR', at: at(when), read: false, ...o })
const days = (): Record<string, string[]> =>
  Object.fromEntries([...document.querySelectorAll('.notices-day')].map((d) => [d.querySelector('h2')!.textContent, [...d.querySelectorAll('.notice-row')].map((r) => r.textContent ?? '')]))
const heading = (): string => screen.getByRole('heading', { level: 1 }).textContent ?? ''
const lead = (): string => document.querySelector('.notices .lead')?.textContent ?? ''

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.useFakeTimers({ toFake: ['Date'], now: at('31T15:06') })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

async function page(notices: Notice[], o: Partial<Parameters<typeof mockApi>[0]> = {}, dock = true) {
  const api = mockApi({ notices, ...o }, { tutorialSeen: true, theme: 'light', folded: {}, own: { opens: 'notices' }, ...(dock && { look: 'dock' }) })
  render(<App />)
  await waitFor(() => expect(document.querySelectorAll('.notice-row').length + document.querySelectorAll('.blank').length).toBeGreaterThan(0))
  return api
}

it('with the dock the notices are told by day and hour', async () => {
  await page([
    notice('merged', '29T09:00', { title: 'Old' }),
    notice('review', '31T00:00', { title: 'First' }),
    notice('review', '30T23:59', { title: 'Late' }),
    notice('review', '31T15:02', { title: 'Now' })
  ])
  const told = days()
  expect(Object.keys(told)).toEqual(['Hoy', 'Ayer', 'martes, 29 de diciembre'])
  expect(told['Hoy']!.map((r) => r.slice(0, 5))).toEqual(['15:02', '0:00T'])
  expect(told['Ayer']![0]).toContain('23:59')
  expect(told['Ayer']![0]).toContain('Late')
  expect(document.querySelector('.notices .age')).toBeNull()
  expect(document.querySelector('.notices-day time')!.getAttribute('dateTime')).toBe(new Date(at('31T15:02')).toISOString())
  // The filter, and what each one was marked with, go on.
  fireEvent.click(within(screen.getByRole('group', { name: 'Filtrar por tipo' })).getByRole('button', { name: 'MR fusionada' }))
  expect(Object.keys(days())).toEqual(['martes, 29 de diciembre'])
})

it('the usual design keeps its list', async () => {
  await page([notice('review', '31T15:02', { title: 'Now' })], {}, false)
  expect(heading()).toBe('Avisos')
  expect(lead()).toContain('Lo que ha cambiado')
  expect(days()).toEqual({})
  expect(document.querySelector('.notices time, .notices .go, .notices.diary, .notices li[class]')).toBeNull()
  expect(document.querySelector('.notices .age')!.textContent).toBe('hace 4 min')
})

it('a line sums up what is not read', async () => {
  const works = [workspace('aaaaaaa1', 'feat/a', true), workspace('aaaaaaa2', 'feat/b', true)]
  const api = await page(
    [
      notice('ask', '31T15:00', { workspaceId: 'aaaaaaa1' }),
      // Older than the question of its own work: it does not count.
      notice('stuck', '31T14:00', { workspaceId: 'aaaaaaa1' }),
      notice('ci', '31T13:00', { url: 'https://github.com/acme/web/pull/1' }),
      notice('comment', '31T12:00', { url: 'https://github.com/acme/web/pull/1' }),
      notice('auto', '31T11:00', { vars: { run: 'r1' } }),
      notice('done', '31T10:00', { workspaceId: 'aaaaaaa2' }),
      notice('merged', '31T09:00', { url: 'https://github.com/acme/web/pull/2' }),
      notice('ci', '31T08:00', { url: 'https://github.com/acme/web/pull/3', read: true }),
      notice('opened', '31T07:00', { url: 'https://github.com/acme/web/pull/4' })
    ],
    { workspaces: works }
  )
  expect(heading()).toBe('Mientras no estabas')
  expect(lead()).toBe('2 cosas te esperan, 1 ha fallado y 2 han terminado.')
  const say = (items: Notice[]): string => (act(() => api.pushNotices(items)), lead())
  expect(say([notice('ask', '31T15:00', { workspaceId: 'aaaaaaa1' }), notice('ci', '31T13:00'), notice('ci', '31T13:01')])).toBe('1 cosa te espera y 2 han fallado.')
  expect(say([notice('done', '31T15:00')])).toBe('1 ha terminado.')
  expect(say([notice('opened', '31T15:00')])).toBe('Hay 1 novedad.')
  expect(say([notice('opened', '31T15:00'), notice('gone', '31T14:00')])).toBe('Hay 2 novedades.')
  expect(heading()).toBe('Mientras no estabas')
  expect(say([notice('opened', '31T15:00', { read: true })])).toBe('Estás al día.')
  expect(heading()).toBe('Avisos')
  // With none, the page of today.
  expect(say([])).toContain('Lo que ha cambiado')
})

it('each row says its group and what it opens for', async () => {
  const w = { workspaceId: 'aaaaaaa1' }
  const u = { url: 'https://github.com/acme/web/pull/1' }
  const pod = { context: 'c', namespace: 'shop', name: 'cart' }
  const cases: [Notice['kind'], Partial<Notice>, string, string | undefined][] = [
    ['ask', w, 'waits', 'Contestar'],
    ['ask', { ...w, detail: 'Se ha parado: x' }, 'failed', 'Ver por qué'],
    ['agent', w, 'waits', 'Contestar'],
    ['idle', w, 'waits', 'Contestar'],
    ['idle', { ...w, vars: { stuck: 1 } }, 'failed', 'Ver por qué'],
    ['comment', u, 'waits', 'Contestar'],
    ['review', u, 'waits', 'Revisar'],
    ['auto', { vars: { run: 'r1' } }, 'waits', 'Abrir'],
    ['bot', { vars: { bot: 'b1' } }, 'waits', 'Abrir'],
    ['quota', {}, 'waits', undefined],
    ['leave', {}, 'waits', undefined],
    ['ci', u, 'failed', 'Ver por qué'],
    ['stuck', w, 'failed', 'Ver por qué'],
    ['stopped', w, 'failed', 'Ver por qué'],
    ['radar', w, 'failed', 'Ver por qué'],
    ['pod', { vars: { ...pod, looks: 'No memory' } }, 'failed', 'Ver por qué'],
    ['pod', { vars: { ...pod, ahead: 1 } }, 'waits', 'Abrir'],
    ['qa', { ...w, vars: { f: 2, p: 1 } }, 'failed', 'Ver por qué'],
    ['qa', { ...w, vars: { f: 0, p: 1 } }, 'finished', 'Revisar'],
    ['done', w, 'finished', 'Revisar'],
    ['cipass', u, 'finished', 'Abrir'],
    ['merged', u, 'finished', 'Abrir'],
    ['closed', u, 'news', 'Abrir'],
    ['opened', u, 'news', 'Abrir']
  ]
  const api = await page(cases.map(([kind, o], i) => ({ ...notice(kind, '31T10:00', o), at: at('31T10:00') - i })))
  const rows = [...document.querySelectorAll('.notices-day li')]
  expect(document.querySelector('.notices-day li')!.parentElement!.childNodes.length).toBe(cases.length)
  expect(rows.map((r, i) => [cases[i]![0], r.className, r.querySelector('.go')?.textContent])).toEqual(cases.map(([kind, , group, word]) => [kind, `is-${group}`, word]))
  const details = (i: number): (string | null)[] => [...rows[i]!.querySelectorAll('.detail')].map((d) => d.textContent)
  expect(details(15).at(-1)).toBe('No memory')
  expect(details(21)).toEqual([])
  fireEvent.click(rows[21]!.querySelector('button')!)
  expect(vi.mocked(window.atril.mr.open)).toHaveBeenCalledWith(u.url)
  expect(api).toBeDefined()
})

it('a question is answered in the diary', async () => {
  const wait: AgentWait = { kind: 'question', questions: [{ question: 'Which colour?', header: '', multiSelect: false, options: [{ label: 'Red', description: '' }, { label: 'Blue', description: '' }] }], next: 0, idle: false }
  const works = ['aaaaaaa1', 'aaaaaaa2'].map((id) => workspace(id, `feat/${id}`, true))
  const states: Record<string, AgentState> = { aaaaaaa1: 'needs-you', aaaaaaa2: 'working' }
  const api = await page(
    [
      notice('qa', '31T15:05', { workspaceId: 'aaaaaaa1', vars: { f: 0 } }),
      notice('ask', '31T15:00', { workspaceId: 'aaaaaaa1', detail: 'Te pregunta: Which colour?' }),
      notice('done', '31T14:00', { workspaceId: 'aaaaaaa1', read: true, detail: 'Claude dice: before' }),
      notice('ask', '31T13:00', { workspaceId: 'aaaaaaa2', detail: 'Te pregunta: another' })
    ],
    { workspaces: works, states, waits: { aaaaaaa1: wait } }
  )
  const [qa, ask, done, other] = [...document.querySelectorAll<HTMLElement>('.notices-day li')]
  const red = await within(ask!).findByRole('button', { name: /Red/ })
  for (const li of [qa, done, other]) expect(li!.querySelector('.ask')).toBeNull()
  // The card says the question; the row does not say it again.
  await waitFor(() => expect(ask!.querySelector('.detail')).toBeNull())
  expect(done!.querySelector('.detail')!.textContent).toContain('before')
  expect(other!.querySelector('.detail')!.textContent).toContain('another')
  fireEvent.click(red)
  await waitFor(() => expect(vi.mocked(window.atril.status.answer)).toHaveBeenCalled())
  act(() => api.pushState('aaaaaaa1', 'working'))
  await waitFor(() => expect(document.querySelector('.notices-day .ask')).toBeNull())
  expect(ask!.querySelector('.detail')).not.toBeNull()
  cleanup()
  // One of several choices is answered in its work: there is nowhere to write it here.
  const many = { ...wait, questions: [{ ...wait.questions[0]!, multiSelect: true }] }
  await page([notice('ask', '31T15:00', { workspaceId: 'aaaaaaa1', detail: 'Te pregunta: Which colour?' })], { workspaces: works, states, waits: { aaaaaaa1: many } })
  await act(async () => undefined)
  expect(document.querySelector('.notices-day .ask')).toBeNull()
  expect(document.querySelector('.notices-day .detail')!.textContent).toContain('Which colour?')
})
