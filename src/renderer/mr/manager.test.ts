// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrItem, MrLists, MrScoreState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const day = (n: number): string => new Date(Date.now() - n * 86_400_000).toISOString()
const mr = (title: string, days: number, o: Partial<MrItem> = {}): MrItem => ({ forge: 'gitlab', url: `https://git.example.com/a/b/-/merge_requests/${title}`, title, project: 'a/b', author: 'pau', updatedAt: day(days), ...o })
const url = (title: string): string => mr(title, 0).url
const score = (risk: number): MrScoreState => ({ state: 'done', score: { metrics: { added: 1, removed: 1, files: 1, tests: true, size: 'S' }, ai: { difficulty: 1, risk, what: 'q', why: `Porque ${risk} **x**`, where: [] }, lang: 'es', at: day(0) } })
const lists = (o: Partial<MrLists>): MrLists => ({ connected: ['gitlab'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...o })

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

async function open(o: Partial<MrLists>, scores: Record<string, MrScoreState> = {}, before: (api: ReturnType<typeof mockApi>) => void = () => undefined) {
  const api = mockApi({ mrs: lists(o), scores: Object.fromEntries(Object.entries(scores).map(([k, v]) => [url(k), v])) })
  before(api)
  const user = userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^MR/ }))
  await screen.findByRole('button', { name: /^Te toca a ti/ })
  const heads = (): (string | null)[] => [...document.querySelectorAll('.mr-screen .fold-h')].map((h) => h.textContent!.replace('▾', '').trim())
  const section = (name: string): HTMLElement => screen.getByRole('button', { name: new RegExp(`^${name}`) }).closest('section')!
  const rows = (name: string): (string | null)[] => [...section(name).querySelectorAll('.mr-row .s')].map((e) => e.textContent)
  return { api, user, heads, section, rows }
}

it('the mrs are grouped by whose turn it is', async () => {
  const { heads, rows, section } = await open({
    review: [mr('revisar', 1, { author: 'marta', mergeable: true, ci: 'pass' })],
    mine: [
      mr('conflicto', 2, { conflict: true, ci: 'pass' }),
      mr('falla', 3, { ci: 'fail', mergeable: true }),
      mr('hilos', 4, { waiting: 2, mergeable: true, ci: 'pass' }),
      mr('lista', 5, { mergeable: true, ci: 'pass', waiting: 0 }),
      mr('sinci', 6, { mergeable: true, ci: 'none' }),
      mr('probando', 7, { mergeable: true, ci: 'running' }),
      mr('nose', 8, { mergeable: true }),
      mr('nofusiona', 9, { ci: 'pass' })
    ],
    following: [mr('vieja', 9, { author: 'eva' }), mr('nueva', 1, { author: 'eva', conflict: true })]
  })
  expect(heads()).toEqual(['Te toca a ti 4', 'Esperando a otros 3', 'Listas para fusionar 2', 'Sigo 2'])
  expect(['Te toca a ti', 'Esperando a otros', 'Listas para fusionar', 'Sigo'].map(rows)).toEqual([['revisar', 'conflicto', 'falla', 'hilos'], ['probando', 'nose', 'nofusiona'], ['lista', 'sinci'], ['nueva', 'vieja']])
  // Only who has somebody waiting says how many.
  expect(screen.getAllByText(/sin contestar$/).map((e) => [e.textContent, e.closest('.mr-row')!.querySelector('.s')!.textContent])).toEqual([['2 sin contestar', 'hilos']])
  expect([...section('Te toca a ti').querySelectorAll('.mr-what small')].slice(0, 2).map((e) => e.textContent)).toEqual(['marta te pide revisión · a/b', 'Tuya · a/b'])
  cleanup()
  // Nothing at all: the three that matter say so, and «Sigo» goes.
  const none = await open({})
  expect(none.heads()).toEqual(['Te toca a ti 0', 'Esperando a otros 0', 'Listas para fusionar 0'])
  expect(screen.getAllByText('Nada por aquí.')).toHaveLength(3)
})

const LEVELS = { cinco: score(5), cuatro: score(4), tres: score(3), dos: score(2), uno: score(1) }
const six = (): MrItem[] => [mr('uno', 1), mr('dos', 2), mr('tres', 3), mr('nada', 4), mr('otra', 3.5), mr('cuatro', 5), mr('cinco', 6)]

it('the most critical goes first', async () => {
  const { api, user, rows, section } = await open({ mine: six(), following: [mr('ajena', 1, { author: 'eva' })] }, LEVELS)
  await vi.waitFor(() => expect(rows('Esperando a otros')).toEqual(['cinco', 'cuatro', 'otra', 'nada', 'tres', 'uno', 'dos']))
  expect([...section('Esperando a otros').querySelectorAll('.crit')].map((e) => [e.textContent, e.className])).toEqual([
    ['Crítica', 'tag crit critical'],
    ['Alta', 'tag crit high'],
    ['Sin puntuar', 'tag crit unknown'],
    ['Sin puntuar', 'tag crit unknown'],
    ['Media', 'tag crit medium'],
    ['Baja', 'tag crit low'],
    ['Baja', 'tag crit low']
  ])
  expect(section('Sigo').querySelector('.crit')).toBeNull()
  // Scored again, or badly, it stays where it was.
  for (const s of [{ state: 'running' }, { state: 'error', text: 'no' }] as MrScoreState[]) {
    act(() => api.pushScore(url('cinco'), s))
    expect(rows('Esperando a otros')[0]).toBe('cinco')
  }
  act(() => api.pushScore(url('nada'), score(5)))
  expect(rows('Esperando a otros').slice(0, 2)).toEqual(['nada', 'cinco'])

  // J and K walk that same order, a folded section included.
  await user.click(screen.getByRole('button', { name: /^Sigo/ }))
  await user.click(screen.getByRole('button', { name: /^cinco/ }))
  expect(await screen.findByText('2 de 8 · J/K')).toBeTruthy()
  await user.keyboard('j')
  expect(await screen.findByRole('region', { name: 'cuatro' })).toBeTruthy()
  await user.keyboard('jjjjj')
  expect(await screen.findByRole('region', { name: 'ajena' })).toBeTruthy()
})

it('only the high and critical ones', async () => {
  const { api, user, rows, heads, section } = await open({ mine: six(), review: [mr('suave', 1, { author: 'eva' })], following: [mr('ajena', 1, { author: 'eva' })] }, { ...LEVELS, suave: score(1) })
  await vi.waitFor(() => expect(rows('Esperando a otros')[0]).toBe('cinco'))
  const filter = (): HTMLElement => screen.getByRole('button', { name: 'Solo altas y críticas' })
  expect([filter().getAttribute('aria-pressed'), screen.queryByText(/menos críticas$/)]).toEqual(['false', null])
  await user.click(filter())
  expect(filter().getAttribute('aria-pressed')).toBe('true')
  expect(['Te toca a ti', 'Esperando a otros', 'Sigo'].map(rows)).toEqual([[], ['cinco', 'cuatro', 'otra', 'nada'], ['ajena']])
  expect(heads()).toEqual(['Te toca a ti 1', 'Esperando a otros 7', 'Listas para fusionar 0', 'Sigo 1'])
  expect(['Te toca a ti', 'Esperando a otros', 'Listas para fusionar'].map((s) => [...section(s).querySelectorAll('.f-note')].filter((e) => !e.closest('.mr-line')).map((e) => e.textContent))).toEqual([['1 más, menos críticas'], ['3 más, menos críticas'], ['Nada por aquí.']])
  await user.click(screen.getByRole('button', { name: /^nada/ }))
  expect(await screen.findByText('4 de 5 · J/K')).toBeTruthy()
  // Scored low while it is open: it keeps its place though the filter would hide it now.
  act(() => api.pushScore(url('nada'), score(1)))
  expect(screen.getByText('4 de 5 · J/K')).toBeTruthy()
  // «Sigo» keeps what it has, even one that was scored when it was yours to review.
  act(() => api.pushScore(url('ajena'), score(1)))
  await user.keyboard('j')
  expect(await screen.findByRole('region', { name: 'ajena' })).toBeTruthy()
  // It lasts while Atril is open, on another screen too.
  await user.click(screen.getByRole('button', { name: /^Tareas/ }))
  await user.click(screen.getByRole('button', { name: /^MR/ }))
  expect((await screen.findByRole('button', { name: 'Solo altas y críticas' })).getAttribute('aria-pressed')).toBe('true')
  await user.click(filter())
  expect(rows('Esperando a otros')).toHaveLength(7)
})

it('the ones with no score are scored at once', async () => {
  const { api, user } = await open({ mine: six(), review: [mr('suave', 1, { author: 'eva' })], following: [mr('ajena', 1, { author: 'eva' })] }, { ...LEVELS, otra: { state: 'queued' } })
  const button = await screen.findByRole('button', { name: 'Puntuar las 2 que faltan' })
  expect(screen.getByText('Usa tu plan de Claude')).toBeTruthy()
  // Opening the screen spends nothing.
  expect(api.mrApi.score).not.toHaveBeenCalled()
  vi.mocked(api.mrApi.score).mockImplementation(async (u) => (u === url('suave') ? { state: 'running' } : { state: 'error', text: 'no' }))
  await user.click(button)
  expect(vi.mocked(api.mrApi.score).mock.calls).toEqual([[url('suave')], [url('nada')]])
  // The one that failed still lacks its score.
  await user.click(await screen.findByRole('button', { name: 'Puntuar la que falta' }))
  expect(vi.mocked(api.mrApi.score).mock.calls.slice(2)).toEqual([[url('nada')]])
  act(() => api.pushScore(url('nada'), { state: 'queued' }))
  expect(screen.queryByRole('button', { name: /que faltan?$/ })).toBeNull()
  expect(screen.queryByText('Usa tu plan de Claude')).toBeNull()
  cleanup()
  // Nothing known of its score yet: it lacks one, on its page too.
  const none = await open({ mine: [mr('sola', 1)] }, undefined, (api) => vi.mocked(api.mrApi.scoreOf).mockReturnValue(new Promise(() => undefined)))
  expect(await screen.findByRole('button', { name: 'Puntuar la que falta' })).toBeTruthy()
  await none.user.click(screen.getByRole('button', { name: /^sola/ }))
  expect(await screen.findByRole('region', { name: 'sola' })).toBeTruthy()
  expect([...document.querySelector('.mr-side')!.querySelectorAll('button')].map((b) => b.textContent)).toContain('Puntuar')
})

it('the page says how critical it is and why', async () => {
  const { user, rows } = await open({ mine: six() }, LEVELS)
  await vi.waitFor(() => expect(rows('Esperando a otros')[0]).toBe('cinco'))
  await user.click(screen.getByRole('button', { name: /^cuatro/ }))
  const page = await screen.findByRole('region', { name: 'cuatro' })
  expect(page.querySelector('.mr-page-title .crit')!.textContent).toBe('Alta')
  // As text: what Claude wrote makes no markup.
  expect(page.querySelector('.mr-why')!.textContent).toBe('Por qué es alta: Porque 4 **x**')
  await user.keyboard('j')
  const bare = await screen.findByRole('region', { name: 'otra' })
  expect([bare.querySelector('.mr-page-title .crit'), bare.querySelector('.mr-why')]).toEqual([null, null])
})
