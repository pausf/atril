// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, FlowBoxes, SubagentEntry, TeamMember, UiState } from '../../preload/api'
import { App } from '../App'
import { Chat } from './Chat'
import { plain } from './Team'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

vi.mock('../components/Terminal', async () => {
  const { createElement: h } = await import('react')
  return { Terminal: () => h('div') }
})

const NOW = 1_800_000_000
beforeEach(() => {
  mockSystemTheme(false, true)
  vi.useFakeTimers({ shouldAdvanceTime: true, now: NOW * 1000 })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const iso = (ago: number): string => new Date((NOW - ago) * 1000).toISOString()
const said = (id: string, ago: number | null): ChatMessage => ({ id, at: ago === null ? '' : iso(ago), kind: 'agent', text: id })
const step = (name: string, arg = '', failed = false) => ({ name, arg, failed })
const member = (id: string, more: Partial<TeamMember> = {}): TeamMember => ({ id, ask: '', steps: [], said: '', tokens: 0, model: null, ...more })
const E: SubagentEntry[] = [
  { id: 'a1', type: 'Explore', description: 'Buscar la cookie', startedAt: NOW - 80 },
  { id: 'a2', type: 'Plan', startedAt: NOW - 70 },
  { id: 'a3', type: 'tester', description: 'Probar Safari', startedAt: NOW - 60, endedAt: NOW - 15 },
  { id: 'a4', type: 'mute', startedAt: NOW - 50, endedAt: NOW - 45 }
]
const ended = (e: SubagentEntry): SubagentEntry => ({ ...e, endedAt: e.endedAt ?? NOW })
const TEAM = [
  member('a1', { ask: 'Busca dónde se usa', steps: [step('Bash', 'pnpm test', true), step('Grep', 'cookie')], said: 'Miro', tokens: 41_200, model: 'claude-haiku-5-5' }),
  member('a2'),
  member('a3', { ask: 'Prueba', steps: [step('Read', 'a.ts')], said: '\n## **Prueba** `lista`\nFalla', tokens: 900 }),
  member('a4')
]

interface Opts {
  entries?: SubagentEntry[]
  messages?: ChatMessage[]
  more?: boolean
  stopped?: boolean
  team?: TeamMember[]
  ui?: UiState
  boxes?: FlowBoxes
}
async function open({ entries = E, messages = [said('uno', 100), said('dos', 80), said('tres', 20)], more = false, stopped = false, team = TEAM, ui, boxes }: Opts = {}) {
  cleanup()
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
  const api = mockApi(
    {
      workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2', false)],
      states: { aaaaaaa1: stopped ? 'stopped' : 'working' },
      flow: boxes ? { stage: 'build', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 0, total: 1, firstOpen: 'la caja' } } : { stage: 'intake', others: [] },
      ...(boxes && { boxes, boxDiff: '@@ -1 +1 @@\n-uno\n+dos\n' }),
      chat: { aaaaaaa1: { messages, more, cursor: 'c' }, aaaaaaa2: { messages: [said('otro', 1)], more: false, cursor: '' } },
      subagents: { aaaaaaa1: entries },
      team: { aaaaaaa1: team }
    },
    ui
  )
  render(createElement(App))
  await user.click(await screen.findByText('PF-1', { selector: '.ws-branch' }))
  await screen.findByText(messages.at(-1)!.kind === 'agent' ? messages.at(-1)!.id : '')
  await settle()
  return { user, api, asked: vi.mocked(window.atril.subagents.team) }
}
const settle = async (ms = 0): Promise<void> => void (await act(() => vi.advanceTimersByTimeAsync(ms)))
const card = (): HTMLElement | null => document.querySelector('.team')
const title = (): string | null | undefined => card()?.querySelector('header')?.textContent?.replace(/\u00a0/g, ' ')
const order = (): string[] => [...document.querySelectorAll('.ch-in > .md, .ch-in > .team')].map((e) => (e.className === 'team' ? 'TEAM' : (e.textContent ?? '')))
const rows = (): string[][] => [...card()!.querySelectorAll('.tm-row')].map((r) => [...r.querySelectorAll('.tm-name b, .tm-name small, .tm-now, .tm-num')].map((e) => (e.textContent ?? '').replace(/\u00a0/g, ' ')))
const tab = (): HTMLElement | null => screen.queryByRole('tab', { name: 'Subagentes' })
const panel = (): HTMLElement => within(document.querySelector<HTMLElement>('.col.right')!).getByRole('tabpanel')
const lines = (): string[] => [...panel().querySelectorAll('h3, .tm-ask, .tm-steps li, .md, .empty, dt, dd')].map((e) => (e.textContent ?? '').replace(/\u00a0/g, ' '))
const picked = (): (string | null)[] => within(screen.getByRole('group', { name: 'Elegir un subagente' })).getAllByRole('button', { pressed: true }).map((b) => b.getAttribute('title'))

describe('the subagents', () => {
  it('the card sits where they started and says how many work', async () => {
    // One said while the others were still being called.
    const { api } = await open({ messages: [said('uno', 100), said('dos', 80), said('medio', 55), said('tres', 20)] })
    // The message of that very second goes before.
    expect(order()).toEqual(['uno', 'dos', 'TEAM', 'medio', 'tres'])
    expect(title()).toBe('2 subagentes a la vez42,1 mil tokens')
    expect(card()!.getAttribute('aria-label')).toBe('2 subagentes a la vez')
    act(() => api.pushSubagents('aaaaaaa1', [E[0]!, ended(E[1]!)]))
    expect(title()).toBe('1 subagente trabajando41,2 mil tokens')
    act(() => api.pushSubagents('aaaaaaa1', E.map(ended)))
    expect(title()).toBe('Los subagentes han terminado42,1 mil tokens')
    act(() => api.pushSubagents('aaaaaaa1', [ended(E[1]!)]))
    expect(title()).toBe('El subagente ha terminado')
    act(() => api.pushSubagents('aaaaaaa1', []))
    expect(card()).toBeNull()

    await open({ messages: [said('tarde', 10)] })
    expect(order()).toEqual(['TEAM', 'tarde'])
    await open({ messages: [said('tarde', 10)], more: true })
    expect(order()).toEqual(['tarde'])
    await open({ messages: [said('fin', null)] })
    expect(order()).toEqual(['TEAM', 'fin'])
    await open({ stopped: true })
    expect(title()).toBe('Subagentes cortados42,1 mil tokens')
    await open({ stopped: true, entries: E.map(ended) })
    expect(title()).toBe('Los subagentes han terminado42,1 mil tokens')

    // With a run of the tests in the same conversation, each in its place; in the same one, the subagents first.
    const both = async (ago: number): Promise<string[]> => {
      const { api: mock } = await open()
      act(() => mock.setReport('aaaaaaa1', { at: (NOW - ago) * 1000, criteria: [{ id: 'W1', text: 'Entra' }], entries: [{ id: 'W1', status: 'pass', note: '', steps: [] }] } as never))
      await settle(3000)
      return [...document.querySelectorAll('.ch-in > :is(.md, .team, .qrun)')].map((e) => (e.className === 'team' ? 'TEAM' : e.classList.contains('qrun') ? 'QA' : e.textContent!))
    }
    expect(await both(90)).toEqual(['uno', 'QA', 'dos', 'TEAM', 'tres'])
    expect(await both(70)).toEqual(['uno', 'dos', 'TEAM', 'QA', 'tres'])
    expect(await both(10)).toEqual(['uno', 'dos', 'TEAM', 'tres', 'QA'])

    // On its own, with nothing told of a run or of a stop.
    cleanup()
    render(createElement(Chat, { id: 'aaaaaaa1', doing: null, sent: [], onSub: () => undefined, onLanded: () => undefined, onTerminal: () => undefined }))
    await settle()
    expect(title()).toBe('2 subagentes a la vez42,1 mil tokens')
    // They may be known before the conversation is.
    cleanup()
    vi.mocked(window.atril.chat.follow).mockImplementation(() => undefined)
    render(createElement(Chat, { id: 'aaaaaaa1', doing: null, sent: [], onSub: () => undefined, onLanded: () => undefined, onTerminal: () => undefined }))
    await settle()
    expect(card()).toBeNull()
  })

  it('each row says what it does now, and then what it answered', async () => {
    await open()
    expect(rows()).toEqual([
      ['Buscar la cookie', 'Explore', 'Grep cookie', '1 min 20 s'],
      ['Plan', 'Pensando…', '1 min 10 s'],
      ['Probar Safari', 'tester', 'Prueba lista', '45 s'],
      ['mute', 'Ha terminado', '5 s']
    ])
    const looks = (): string[] => [...card()!.querySelectorAll('.tm-row')].map((r) => r.querySelector('.tm-sign')!.className)
    expect(looks()).toEqual(['tm-sign working', 'tm-sign working', 'tm-sign done', 'tm-sign done'])
    // The colour and the tick, in words for a screen reader.
    const heard = (): string[] => [...card()!.querySelectorAll('.tm-name .sr-only')].map((e) => e.textContent ?? '')
    expect(heard()).toEqual([', trabajando', ', trabajando', ', ha terminado', ', ha terminado'])
    expect(['1. Uno', '2) Dos', '+ Tres', '* Cuatro', '> Cinco', '\n## **Seis**', '10 siete', '', '12. Doce', '  suelto ', 'uno - dos', 'uno- dos'].map(plain)).toEqual(['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', '10 siete', undefined, 'Doce', 'suelto', 'uno - dos', 'uno- dos'])
    await settle(1000)
    expect(rows()[0]![3]).toBe('1 min 21 s')
    await open({ stopped: true })
    expect(rows().map((r) => r.slice(-2))).toEqual([['cortado', 'cortado'], ['cortado', 'cortado'], ['Prueba lista', '45 s'], ['Ha terminado', '5 s']])
    expect(looks()).toEqual(['tm-sign stopped', 'tm-sign stopped', 'tm-sign done', 'tm-sign done'])
    // Before anything is known of one that ended, and a step that names nothing.
    await open({ entries: [ended(E[1]!), E[0]!], team: [member('a1', { steps: [step('Grep')] })] })
    expect(rows().map((r) => r[r.length - 2])).toEqual(['Ha terminado', 'Grep'])
  })

  it('each row has its state, its time and its branch', async () => {
    const { user } = await open({ team: [member('a1', { branch: 'feat/cookie', tokens: 900 }), member('a2'), member('a3'), member('a4')] })
    expect(rows().map((r) => r.at(-1))).toEqual(['1 min 20 sRama feat/cookie', '1 min 10 s', '45 s', '5 s'])
    expect(card()!.querySelector('.tm-branch')!.getAttribute('title')).toBe('feat/cookie')
    expect(card()!.querySelectorAll('.tm-branch svg')).toHaveLength(1)
    // Only what works turns.
    expect([...card()!.querySelectorAll('.tm-sign svg')].map((s) => s.classList.contains('spin'))).toEqual([true, true, false, false])
    await user.click(tab()!)
    await user.click(within(screen.getByRole('group', { name: 'Elegir un subagente' })).getByRole('button', { name: /^Buscar la cookie/ }))
    expect(lines().slice(-4)).toEqual(['Tokens', '900', 'Rama', 'feat/cookie'])
  })

  it('the team is asked only while somebody looks', async () => {
    const { user, api, asked } = await open()
    const calls = async (ms: number): Promise<number> => {
      asked.mockClear()
      await settle(ms)
      return asked.mock.calls.length
    }
    // The clock also runs by itself (`shouldAdvanceTime`), more on a busy Mac: calls for the time that did go by.
    const beats = async (mock: { mockClear: () => unknown; mock: { calls: unknown[] } }, ms: number): Promise<number> => {
      mock.mockClear()
      const from = Date.now()
      await settle(ms)
      return (mock.mock.calls.length * 2000) / (Date.now() - from)
    }
    expect(asked.mock.calls.every(([id]) => id === 'aaaaaaa1')).toBe(true)
    expect(await calls(1900)).toBeLessThanOrEqual(1)
    expect(Math.abs((await beats(asked, 20_000)) - 1)).toBeLessThanOrEqual(0.15)
    // Another screen in front: nobody looks.
    await user.click(screen.getByRole('button', { name: 'Skills' }))
    expect(await calls(6000)).toBe(0)
    await user.click(screen.getByRole('button', { name: 'Trabajo' }))
    expect(await calls(6000)).toBeGreaterThanOrEqual(3)
    // One of the two ends: asked right away.
    asked.mockClear()
    act(() => api.pushSubagents('aaaaaaa1', [E[0]!, ended(E[1]!), ...E.slice(2)]))
    await settle()
    expect(asked).toHaveBeenCalledTimes(1)
    // The last one ends: once more, and never again.
    asked.mockClear()
    act(() => api.pushSubagents('aaaaaaa1', E.map(ended)))
    await settle()
    expect(asked).toHaveBeenCalledTimes(1)
    expect(await calls(6000)).toBe(0)

    // The tab asks too, but not with the panel folded.
    const again = await open({ entries: [E[0]!] })
    await again.user.click(tab()!)
    const both = await beats(again.asked, 20_000)
    await again.user.click(document.querySelector<HTMLElement>('.panel-toggle')!)
    const one = await beats(again.asked, 20_000)
    expect([Math.abs(both - 2) <= 0.25, Math.abs(one - 1) <= 0.15]).toEqual([true, true])
    await again.user.click(document.querySelector<HTMLElement>('.panel-toggle')!)
    await again.user.click(screen.getByRole('button', { name: 'Skills' }))
    expect(await (async () => (again.asked.mockClear(), await settle(4000), again.asked.mock.calls.length))()).toBe(0)

    const still = await open({ stopped: true })
    still.asked.mockClear()
    await settle(6000)
    expect(still.asked).not.toHaveBeenCalled()

    // In «Todos» and behind the large code nobody looks either.
    const hid = await open({ entries: [E[0]!] })
    await hid.user.click(tab()!)
    await hid.user.click(screen.getByRole('button', { name: 'Todos' }))
    hid.asked.mockClear()
    await settle(6000)
    expect(hid.asked).not.toHaveBeenCalled()
    await hid.user.click(screen.getByRole('button', { name: 'Uno' }))
    let seen = false
    Element.prototype.checkVisibility = () => seen
    await settle(100)
    hid.asked.mockClear()
    await settle(6000)
    expect(hid.asked).not.toHaveBeenCalled()
    seen = true
    await settle(2000)
    expect(hid.asked).toHaveBeenCalledTimes(2)
    Reflect.deleteProperty(Element.prototype, 'checkVisibility')

    // Nor behind the enlarged code of a box.
    const under = await open({ entries: [E[0]!], boxes: { total: 1, boxes: [{ index: 0, text: 'la caja', state: 'current', files: [{ path: 'a.ts', status: 'M', added: 1, removed: 1 }] }] } })
    await under.user.click(await screen.findByRole('button', { name: 'Ampliar' }))
    await screen.findByRole('region', { name: 'Código ampliado' })
    under.asked.mockClear()
    await settle(6000)
    expect(under.asked).not.toHaveBeenCalled()

    // An answer older than the one on screen says nothing.
    const late = await open({ entries: [E[0]!] })
    let answer: (all: TeamMember[]) => void = () => undefined
    late.asked.mockReturnValue(new Promise((r) => (answer = r)))
    await settle(2000)
    late.asked.mockResolvedValue([member('a1', { steps: [step('Read', 'nuevo.ts')] })])
    act(() => late.api.pushSubagents('aaaaaaa1', E.slice(0, 2)))
    await settle()
    await act(async () => answer(TEAM))
    expect(rows()[0]![2]).toBe('Read nuevo.ts')
    // One that fails leaves what there was.
    const bad = await open({ entries: [E[0]!] })
    bad.asked.mockRejectedValue(new Error('gone'))
    await settle(2000)
    expect(rows()[0]![2]).toBe('Grep cookie')
  })

  it('nobody asks for the team with the window hidden', async () => {
    const { user, api, asked } = await open()
    const calls = async (ms: number): Promise<number> => {
      asked.mockClear()
      await settle(ms)
      return asked.mock.calls.length
    }
    /** How many times it is asked as the window hides or comes back. */
    const look = async (hidden: boolean): Promise<number> => {
      asked.mockClear()
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
      await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
      return asked.mock.calls.length
    }
    expect([await look(true), await calls(10_000)]).toEqual([0, 0])
    expect(await look(false)).toBe(1)
    expect(await calls(6000)).toBeGreaterThanOrEqual(3)
    // One ends, and then the last one, with nobody there: once on coming back, and no more.
    await look(true)
    act(() => api.pushSubagents('aaaaaaa1', [E[0]!, ended(E[1]!), ...E.slice(2)]))
    expect(await calls(6000)).toBe(0)
    act(() => api.pushSubagents('aaaaaaa1', E.map(ended)))
    expect(await calls(6000)).toBe(0)
    asked.mockResolvedValue([member('a1', { said: 'Listo' })])
    expect(await look(false)).toBe(1)
    expect(rows()[0]![2]).toBe('Listo')
    expect(await calls(6000)).toBe(0)
    // With another screen in front nobody looks, back or not.
    await user.click(screen.getByRole('button', { name: 'Skills' }))
    expect([await look(true), await look(false)]).toEqual([0, 0])
    await user.click(screen.getByRole('button', { name: 'Trabajo' }))
    cleanup()
    expect([await look(true), await look(false), await calls(6000)]).toEqual([0, 0, 0])

    // Behind the large code the coming back is asked too: with none running nothing else would ask.
    const under = await open({ entries: E.map(ended) })
    Element.prototype.checkVisibility = () => false
    under.asked.mockClear()
    await look(true)
    expect(under.asked).not.toHaveBeenCalled()
    vi.spyOn(document, 'hidden', 'get').mockReturnValue(false)
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    Reflect.deleteProperty(Element.prototype, 'checkVisibility')
    expect(under.asked).toHaveBeenCalledTimes(1)
  })

  it('the tab tells one subagent whole', async () => {
    const { user, api } = await open()
    await user.click(tab()!)
    await settle()
    // The newest running one, though newer ones have ended.
    expect(picked()).toEqual(['Plan'])
    expect(lines()).toEqual(['Aún no ha hecho nada', 'Detalles', 'Tipo', 'Plan', 'Tiempo', expect.stringMatching(/^1 min 1\d s$/)])
    // It ends without anybody having chosen: it stays, though another still runs.
    act(() => api.pushSubagents('aaaaaaa1', [E[0]!, ended(E[1]!), ...E.slice(2)]))
    expect(picked()).toEqual(['Plan'])
    act(() => api.pushSubagents('aaaaaaa1', E))
    const pick = within(screen.getByRole('group', { name: 'Elegir un subagente' }))
    expect(pick.getAllByRole('button').map((b) => b.textContent)).toEqual(['Buscar la cookie, trabajando', 'Plan, trabajando', 'Probar Safari, ha terminado', 'mute, ha terminado'])
    await user.click(pick.getByRole('button', { name: /^Buscar la cookie/ }))
    expect(lines()).toEqual(['Le ha pedido', 'Busca dónde se usa', 'Lo que hace', 'Bash pnpm test ha fallado', 'Grep cookie', 'Detalles', 'Tipo', 'Explore', 'Modelo', 'claude-haiku-5-5', 'Tiempo', expect.stringMatching(/^1 min 2\d s$/), 'Tokens', '41,2 mil'])
    expect([...panel().querySelectorAll('.tm-steps li')].map((l) => l.className)).toEqual(['bad', 'now'])
    expect(panel().textContent).not.toMatch(/[$≈]/)
    // It ends while it is being read: it stays, with its answer.
    act(() => api.pushSubagents('aaaaaaa1', [ended(E[0]!), ...E.slice(1)]))
    await settle()
    expect(picked()).toEqual(['Buscar la cookie'])
    expect(lines().slice(2, 7)).toEqual(['Lo que ha hecho', 'Bash pnpm test ha fallado', 'Grep cookie', 'Le ha contestado', 'Miro'])
    expect(panel().querySelector('.tm-steps .now')).toBeNull()
    await user.click(pick.getByRole('button', { name: /^mute/ }))
    expect(lines()[0]).toBe('Sin registro de este subagente')
    act(() => api.pushSubagents('aaaaaaa1', E.slice(0, 3).map(ended)))
    expect(picked()).toEqual(['Probar Safari'])
    // The one taken in its place is kept as well.
    act(() => api.pushSubagents('aaaaaaa1', [...E.slice(0, 3).map(ended), { ...E[3]!, id: 'a5', type: 'late', endedAt: undefined } as never]))
    expect(picked()).toEqual(['Probar Safari'])
    act(() => api.pushSubagents('aaaaaaa1', E.slice(0, 3).map(ended)))
    expect(panel().querySelector('h2, h3 + .md strong, .md strong')!.textContent).toBe('Prueba')

    // Four tabs in a narrow panel stay on one line.
    expect(readFileSync(join(__dirname, '../styles.css'), 'utf8')).toMatch(/\.tabs \[role='tab'\] \{[^}]*white-space: nowrap/)
    within(panel()).getAllByRole('button')[0]!.focus()
    act(() => api.pushSubagents('aaaaaaa1', []))
    expect(tab()).toBeNull()
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Libretto' }))
    expect(screen.getByRole('tab', { name: 'Libretto' }).getAttribute('aria-selected')).toBe('true')
    // New ones do not take the person back there, and another tab is left alone.
    act(() => api.pushSubagents('aaaaaaa1', E))
    expect(screen.getByRole('tab', { name: 'Libretto' }).getAttribute('aria-selected')).toBe('true')
    await user.click(screen.getByRole('tab', { name: /Código/ }))
    act(() => api.pushSubagents('aaaaaaa1', []))
    expect(screen.getByRole('tab', { name: /Código/ }).getAttribute('aria-selected')).toBe('true')

    // Whoever writes meanwhile keeps the focus.
    act(() => api.pushSubagents('aaaaaaa1', E))
    await user.click(tab()!)
    const writing = screen.getByRole('textbox', { name: /mensaje|agente/i })
    act(() => writing.focus())
    act(() => api.pushSubagents('aaaaaaa1', []))
    expect(document.activeElement).toBe(writing)

    // Only its last step is the one of now.
    const one = await open({ entries: [E[0]!], team: [member('a1', { steps: [step('Read', 'a.ts'), step('Grep')] })] })
    await one.user.click(tab()!)
    await settle()
    expect([...panel().querySelectorAll('.tm-steps li')].map((l) => l.className)).toEqual(['', 'now'])

    const cut = await open({ stopped: true })
    await cut.user.click(tab()!)
    await cut.user.click(within(screen.getByRole('group', { name: 'Elegir un subagente' })).getByRole('button', { name: 'Buscar la cookie, cortado' }))
    expect(lines()).toContain('Lo que ha hecho')
    expect(lines()).not.toContain('Le ha contestado')
    expect(lines()).toContain('cortado')
  })

  it('a row and a branch open the same place', async () => {
    // With little width the panel is a drawer: its tab asks once it is out.
    mockSystemTheme(false, false)
    const narrow = await open({ entries: [E[0]!] })
    await narrow.user.click(within(card()!).getByRole('button'))
    expect(document.querySelector('.panel-toggle')!.getAttribute('aria-expanded')).toBe('true')
    await settle()
    expect(lines()).toContain('Busca dónde se usa')
    mockSystemTheme(false, true)
    const { user } = await open()
    await user.click(document.querySelector<HTMLElement>('.panel-toggle')!)
    const toggle = document.querySelector('.panel-toggle')!
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    await user.click(within(card()!).getByRole('button', { name: /Probar Safari/ }))
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    await waitFor(() => expect(picked()).toEqual(['Probar Safari']))
    expect(document.activeElement?.getAttribute('title')).toBe('Probar Safari')
    // Another row, with the tab already open.
    await user.click(within(card()!).getByRole('button', { name: /Buscar la cookie/ }))
    expect(picked()).toEqual(['Buscar la cookie'])
    expect(document.activeElement?.getAttribute('title')).toBe('Buscar la cookie')

    await user.click(screen.getByRole('tab', { name: 'Libretto' }))
    await user.click(within(screen.getByRole('list', { name: 'Subagentes' })).getByRole('button', { name: /^Probar Safari/ }))
    expect(picked()).toEqual(['Probar Safari'])
    expect(document.activeElement?.getAttribute('title')).toBe('Probar Safari')

    // Back on the tab by the keyboard: the choice stays and the focus is the tab's.
    await user.click(within(screen.getByRole('group', { name: 'Elegir un subagente' })).getByRole('button', { name: /^mute/ }))
    await user.click(screen.getByRole('tab', { name: /Código/ }))
    await user.keyboard('{ArrowRight}')
    expect(picked()).toEqual(['mute'])
    expect(document.activeElement).toBe(tab())
  })
})
