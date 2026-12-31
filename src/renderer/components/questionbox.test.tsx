// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentWait, QuickAnswer, WaitQuestion } from '../../preload/api'
import { AgentCard, composerId } from './AgentCard'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

const ask = (question: string, options: WaitQuestion['options'], multiSelect = false): WaitQuestion => ({ question, header: 'Tema', options, multiSelect })
const opts = (...labels: string[]): WaitQuestion['options'] => labels.map((label) => ({ label, description: `sobre ${label}` }))
const asking = (next: number, ...questions: WaitQuestion[]): AgentWait => ({ kind: 'question', questions, next, idle: false })
const WRITE = 'Escribe al agente…  ⌘↩ envía'
const ANSWER = 'O escribe tu respuesta…  ⌘↩ envía'

let wait: AgentWait | null
let answer: ReturnType<typeof vi.fn<(id: string, choice: unknown) => Promise<QuickAnswer>>>
let compose: ReturnType<typeof vi.fn<(id: string, text: string) => Promise<QuickAnswer>>>
beforeEach(() => {
  mockSystemTheme(false)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  answer = vi.fn(async () => ({ ok: true as const }))
  compose = vi.fn(async () => ({ ok: true as const }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const card = (): HTMLElement => document.querySelector<HTMLElement>('.term-ask .ask')!
const box = (): HTMLTextAreaElement => screen.getByRole('textbox', { name: 'Escribe al agente' })
const open = async (w: AgentWait): Promise<void> => {
  cleanup()
  wait = w
  mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1')], states: { aaaaaaa1: 'needs-you' } }, undefined, { status: { wait: vi.fn(async () => wait), answer, compose } })
  render(createElement(App))
  const row = await waitFor(() => document.querySelector<HTMLElement>('.ws-row') ?? Promise.reject(new Error('no row')))
  await userEvent.setup().click(row)
  await waitFor(() => expect(card()).toBeTruthy())
}

describe('question box', () => {
  it('the question sits on the message box', async () => {
    const user = userEvent.setup()
    await open(asking(0, ask('¿Cómo?', opts('A', 'B'))))
    // W1567: next to the box, out of the terminal's or the conversation's place.
    const place = document.querySelector('.term-ask')!
    expect(place.previousElementSibling?.classList.contains('panes')).toBe(true)
    expect(place.nextElementSibling?.classList.contains('composer')).toBe(true)
    await waitFor(() => expect(box().placeholder).toBe(ANSWER))
    // W644: nothing to open, and its number goes to the box.
    expect(within(card()).queryByRole('button', { name: 'Otra…' })).toBeNull()
    card().focus()
    await user.keyboard('3')
    expect(document.activeElement).toBe(box())
    expect(answer).not.toHaveBeenCalled()

    // What takes no free text leaves the box as it is.
    for (const w of [
      asking(0, ask('¿Cuáles?', opts('A', 'B'), true)),
      asking(0, ask('¿Push?', [])),
      { ...asking(0, ask('¿Cómo?', opts('A', 'B'))), kind: 'turn-end' } satisfies AgentWait
    ]) {
      await open(w)
      expect(box().placeholder).toBe(WRITE)
      expect(box().disabled).toBe(false)
    }
    await open({ kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'ls' }, idle: false })
    await waitFor(() => expect(box().placeholder).toBe('O dile qué hacer en su lugar…  ⌘↩ envía'))
    expect([document.activeElement === box(), card().querySelector('.ask-acts') !== null]).toEqual([false, true])
    await user.type(box(), 'con otra orden{Meta>}{Enter}{/Meta}')
    expect(compose).toHaveBeenLastCalledWith('aaaaaaa1', 'con otra orden')
    expect(answer).not.toHaveBeenCalled()
    // Only an option will do: nothing to write that would be refused.
    await open(asking(0, ask('¿Cuál?', [{ label: 'A', description: '', preview: 'a' }, ...opts('B')])))
    await waitFor(() => expect(box().placeholder).toBe('Elige una de las opciones de arriba'))
    expect(box().disabled).toBe(true)
  })

  it('what is written answers the question', async () => {
    const user = userEvent.setup()
    const two = (next: number): AgentWait => asking(next, ask('¿Primera?', opts('A', 'B')), ask('¿Segunda?', opts('C', 'D')))
    await open(two(0))
    await waitFor(() => expect(box().placeholder).toBe(ANSWER))
    wait = two(1)
    await user.type(box(), ' ni una ni otra ')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(answer).toHaveBeenLastCalledWith('aaaaaaa1', { question: 0, other: 'ni una ni otra' })
    // The box is empty, the card is on the next one, and no message was sent or shown.
    await within(card()).findByText('¿Segunda?')
    expect(box().value).toBe('')
    expect(compose).not.toHaveBeenCalled()
    expect(document.querySelector('.ch-in')?.textContent ?? '').not.toContain('ni una ni otra')

    // It did not land: the words stay and can go again, for the question due now.
    answer.mockResolvedValueOnce({ error: 'La respuesta no llegó.' })
    await user.type(box(), 'la tercera')
    await user.keyboard('{Meta>}{Enter}{/Meta}')
    expect(answer).toHaveBeenLastCalledWith('aaaaaaa1', { question: 1, other: 'la tercera' })
    const alert = await screen.findByRole('alert')
    expect(box().value).toBe('la tercera')
    answer.mockClear()
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(answer).toHaveBeenCalledWith('aaaaaaa1', { question: 1, other: 'la tercera' })
    await waitFor(() => expect(box().value).toBe(''))

    // What is typed while it goes stays for later.
    let done!: (r: QuickAnswer) => void
    answer.mockImplementationOnce(() => new Promise<QuickAnswer>((res) => (done = res)))
    await user.type(box(), 'ahora{Meta>}{Enter}{/Meta}')
    await user.type(box(), ' y luego')
    await act(async () => done({ ok: true }))
    expect(box().value).toBe('y luego')
    await user.clear(box())

    // An answer that failed is never offered for the question after it.
    await open(two(0))
    await waitFor(() => expect(box().placeholder).toBe(ANSWER))
    answer.mockResolvedValueOnce({ error: 'La respuesta no llegó.' })
    await user.type(box(), 'para la primera{Meta>}{Enter}{/Meta}')
    const failed = await screen.findByRole('alert')
    // Under the box, so the question still touches it.
    expect(failed.closest('.composer')?.firstElementChild?.className).toBe('composer-row')
    wait = two(1)
    await user.click(within(card()).getByRole('button', { name: 'A' }))
    await within(card()).findByText('¿Segunda?')
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    expect(box().value).toBe('para la primera')

    // Another kind of wait is a message, as always.
    answer.mockClear()
    await open({ kind: 'turn-end', questions: [], next: 0, idle: false })
    // What was written is still there (W1609).
    await user.clear(box())
    await user.type(box(), 'hola')
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    expect(compose).toHaveBeenLastCalledWith('aaaaaaa1', 'hola')
    expect(answer).not.toHaveBeenCalled()
  })

  it('options with something to see are compared', async () => {
    const user = userEvent.setup()
    const shown = ask('¿Cuál?', [
      { label: 'Uno', description: 'el corto', preview: '```\n┌───────────┐\n│    <b>    │\n│ ░ [Ir]  a │\n└───────────┘\n```' },
      { label: 'Dos (Recommended)', description: '', preview: '┌┐\n└┘' },
      { label: 'Tres', description: 'sin nada' },
      { label: 'Cuatro', description: '' }
    ])
    await open(asking(0, shown))
    const option = (name: string): HTMLElement => within(card()).getByRole('button', { name })
    const laid = (): HTMLElement => card().querySelector<HTMLElement>('.ask-list')!.parentElement!
    // Every one in sight, its drawing as a sketch: words where they were, a button as a button.
    const svg = option('Uno').querySelector('svg.ask-look')!
    expect([svg.getAttribute('viewBox'), (svg as SVGElement).style.maxWidth]).toEqual(['0 0 91 60', '104.65px'])
    expect(svg.querySelector('path')!.getAttribute('d')).toMatch(/^M3\.5 15V10\.5Q/)
    const put = (q: string, ...of: string[]): (string | null)[][] => [...svg.querySelectorAll(q)].map((e) => [...of.map((a) => e.getAttribute(a)), e.textContent])
    expect(put('text', 'x', 'y', 'text-anchor', 'class')).toEqual([['45.5', '26.4', 'middle', null, '<b>'], ['42', '41.4', 'middle', 'sk-on', 'Ir'], ['70', '41.4', 'start', null, 'a']])
    expect(put('rect', 'x', 'y', 'width', 'height', 'class')).toEqual([['14', '30', '7', '15', 'sk-shade', ''], ['28', '30.5', '28', '14', 'sk-btn', '']])
    expect(svg.querySelector('.sk-shade')!.getAttribute('opacity')).toBe('0.25')
    expect([laid().className, laid().style.getPropertyValue('--w')]).toEqual(['ask-cmp', '13'])
    // What it shows and what is said of it are read out with its name.
    const said = (name: string): (string | null)[] | undefined => option(name).getAttribute('aria-describedby')?.split(' ').map((x) => document.getElementById(x)!.textContent)
    expect(['Uno', 'Dos', 'Tres', 'Cuatro'].map(said)).toEqual([['el corto', '<b>Ira'], ['Recomendada', ''], ['sin nada'], undefined])

    // A drawing too wide, or something that is no drawing: the plain list, each with its own below.
    const wide = (n: number): string => `┌${'─'.repeat(n - 2)}┐\n└${'─'.repeat(n - 2)}┘`
    for (const [preview, cls, tag] of [[wide(40), 'ask-cmp', 'svg'], [wide(41), 'ask-opts', 'svg'], ['```ts\nconst a = 1\n```', 'ask-opts', 'PRE']] as const) {
      await open(asking(0, ask('¿Cuál?', [{ label: 'X', description: '', preview }, { label: 'Y', description: '', preview: '┌┐\n└┘' }])))
      expect([laid().className, option('X').lastElementChild!.tagName]).toEqual([cls, tag])
    }
    expect(option('X').querySelector('pre')!.textContent).toBe('const a = 1')
    await open(asking(0, shown))
    expect(option('Dos').textContent).toContain('Recomendada')
    // One press sends, by mouse or by its number.
    await user.click(option('Uno'))
    expect(answer).toHaveBeenLastCalledWith('aaaaaaa1', { option: 0, question: 0 })
    await open(asking(0, shown))
    card().focus()
    await user.keyboard('2')
    expect(answer).toHaveBeenLastCalledWith('aaaaaaa1', { option: 1, question: 0 })

    // With nothing to see, or nothing to press, it is the plain list.
    for (const q of [ask('¿Cómo?', opts('A', 'B')), { ...shown, multiSelect: true }]) {
      await open(asking(0, q))
      expect(card().querySelector('.ask-cmp, .ask-look')).toBeNull()
      expect(card().querySelector('.ask-opts')).not.toBeNull()
    }
    // Where several can be chosen, the recommended one is marked as well.
    expect([...card().querySelectorAll('.ask-multi li')].map((li) => [li.querySelector('.ask-label')!.textContent, li.querySelector('.ask-rec')?.textContent])[1]).toEqual(['Dos', 'Recomendada'])
  })

  it('a card that goes leaves the message box as it was', async () => {
    wait = { kind: 'turn-end', questions: [], next: 0, idle: false }
    mockApi({}, undefined, { status: { wait: vi.fn(async () => wait), answer } })
    const field = document.body.appendChild(Object.assign(document.createElement('textarea'), { id: composerId('w1') }))
    const onAsks = vi.fn()
    // On its own, in «Todos», it takes the focus from nobody.
    const alone = render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByRole('button', { name: 'Sigue' })
    expect(document.activeElement).not.toBe(field)
    alone.unmount()
    // Neither does a permission or a question, that are answered in their card.
    wait = { kind: 'permission', questions: [], next: 0, idle: false }
    const allows = render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1, onAsks }))
    await waitFor(() => expect(onAsks).toHaveBeenLastCalledWith('instead', true))
    expect(document.activeElement).not.toBe(field)
    allows.unmount()
    wait = asking(0, ask('¿Cómo?', opts('A', 'B')))
    const over = render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1, onAsks }))
    await waitFor(() => expect(onAsks).toHaveBeenLastCalledWith(0, true))
    expect(document.activeElement).not.toBe(field)
    over.unmount()
    expect(onAsks).toHaveBeenLastCalledWith(null, true)
    field.remove()
  })

  it('the option pressed is marked until it lands', async () => {
    const user = userEvent.setup()
    wait = asking(0, ask('¿Cómo?', opts('A', 'B')))
    mockApi({}, undefined, { status: { wait: vi.fn(async () => wait), answer } })
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    const row = async (name: string): Promise<HTMLElement> => screen.findByRole('button', { name })
    const marks = async (): Promise<[string, boolean][]> => Promise.all(['A', 'B'].map(async (n): Promise<[string, boolean]> => [(await row(n)).className, (await row(n)).querySelector('kbd svg') !== null]))
    const none = [['ask-opt', false], ['ask-opt', false]]
    expect(await marks()).toEqual(none)
    let done!: (r: QuickAnswer) => void
    answer.mockImplementation(() => new Promise<QuickAnswer>((res) => (done = res)))
    await user.click(await row('B'))
    const picked = [['ask-opt faded', false], ['ask-opt picked', true]]
    expect(await marks()).toEqual(picked)
    await act(async () => done({ error: 'No llegó.' }))
    expect(await marks()).toEqual(none)
    await user.click(await row('B'))
    await act(async () => done({ ok: true }))
    await screen.findByText('Enviado')
    expect(await marks()).toEqual(picked)
  })

  it('a call with several questions says which one this is', async () => {
    const three = ['¿Una?', '¿Dos?', '¿Tres?'].map((x) => ask(x, opts('A', 'B')))
    await open(asking(1, ...three))
    const step = card().querySelector('.ask-step')!
    expect(step.textContent).toBe('2 de 3')
    expect([...step.querySelectorAll('i')].map((i) => i.className)).toEqual(['on', 'on', ''])
    await open(asking(0, three[0]!))
    expect(card().querySelector('.ask-step')).toBeNull()
    expect(card().querySelector('.ask-head')?.textContent).toBe('Tema')
    // With no header there is still the count, and with neither no empty line.
    await open(asking(0, ...three.map((x) => ({ ...x, header: '' }))))
    expect(card().querySelector('.ask-top')?.textContent).toBe('1 de 3')
    await open(asking(0, { ...three[0]!, header: '' }))
    expect(card().querySelector('.ask-top')).toBeNull()
  })
})
