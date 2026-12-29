// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AgentWait, QuickAnswer } from '../../preload/api'
import { judgeTool } from '../../../resources/permission.mjs'
import { AgentCard } from './AgentCard'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { Icon, type IconName } from './Icon'
import { NavigationContext } from '../settings/navigation'

// The terminal under the strip: jsdom cannot run xterm.
vi.mock('@xterm/xterm', () => ({
  Terminal: class {
    cols = 80
    rows = 24
    open(): void {}
    loadAddon(): void {}
    write(): void {}
    dispose(): void {}
  }
}))
vi.mock('@xterm/addon-fit', () => ({ FitAddon: class { fit(): void {} } }))
vi.mock('@xterm/xterm/css/xterm.css', () => ({}))

const q = (question: string, options: [string, string?][], multiSelect = false) => ({
  question,
  header: question.slice(1, 6),
  multiSelect,
  options: options.map(([label, description = '']) => ({ label, description }))
})
let wait: AgentWait | null
let answer: ReturnType<typeof vi.fn<(id: string, choice: unknown) => Promise<QuickAnswer>>>

beforeEach(() => {
  wait = null
  answer = vi.fn(async () => ({ ok: true as const }))
  mockApi({}, undefined, { status: { wait: vi.fn(async () => wait), answer } })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** Which of these is drawn there. */
const sign = (at: Element): string | undefined => {
  const has = at.querySelector('svg')?.innerHTML
  return (['check', 'warning', 'shield', 'a-edit'] as IconName[]).find((name) => {
    const { container, unmount } = render(createElement(Icon, { name }))
    const same = container.querySelector('svg')!.innerHTML === has
    unmount()
    return same
  })
}
const card = (): HTMLElement => screen.getByRole('group')
const buttons = (): string[] => within(card()).queryAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent ?? '')

describe('agent card', () => {
  it('a card answers by mouse and by number keys', async () => {
    const user = userEvent.setup()
    wait = { kind: 'question', questions: [q('¿Cómo seguimos?', [['Corto'], ['Largo']])], next: 0, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('¿Cómo seguimos?')

    // A mouse press sends its choice, says «Enviado» and disables the card.
    await user.click(within(card()).getByRole('button', { name: /Largo/ }))
    expect(answer).toHaveBeenLastCalledWith('w1', { option: 1, question: 0 })
    expect(await screen.findByText('Enviado')).toBeTruthy()
    expect(within(card()).getAllByRole('button').every((b) => (b as HTMLButtonElement).disabled)).toBe(true)
    cleanup()

    // With the card focused, a number key presses that button; an error keeps the card live.
    answer.mockResolvedValueOnce({ error: 'Esa opción ya no existe.' })
    render(createElement(AgentCard, { workspaceId: 'w2', activityAt: 1 }))
    await screen.findByText('¿Cómo seguimos?')
    card().focus()
    await user.keyboard('1')
    expect(answer).toHaveBeenLastCalledWith('w2', { option: 0, question: 0 })
    expect(await screen.findByText('Esa opción ya no existe.')).toBeTruthy()
    expect(within(card()).getAllByRole('button').some((b) => (b as HTMLButtonElement).disabled)).toBe(false)
    // A number with no button sends nothing.
    answer.mockClear()
    await user.keyboard('4')
    expect(answer).not.toHaveBeenCalled()
    // The error says the agent still waits and tries the same answer again.
    const alert = within(card()).getByRole('alert')
    expect(alert.textContent).toContain('El agente sigue esperando tu respuesta.')
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(answer).toHaveBeenLastCalledWith('w2', { option: 0, question: 0 })

    // A permission card: 2 sends nothing (Claude Code's 2 allows for ever), Escape denies, 1 allows.
    cleanup()
    wait = { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'ls' }, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w3', activityAt: 1 }))
    await screen.findByText('Quiere ejecutar un comando')
    card().focus()
    answer.mockClear()
    await user.keyboard('2')
    expect(answer).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(answer).toHaveBeenLastCalledWith('w3', { deny: true })
    cleanup()
    render(createElement(AgentCard, { workspaceId: 'w4', activityAt: 1 }))
    await screen.findByText('Quiere ejecutar un comando')
    card().focus()
    await user.keyboard('1')
    expect(answer).toHaveBeenLastCalledWith('w4', { allow: true })
    cleanup()

    // In the app: the strip above the terminal carries the card (the row carries one line, W800).
    mockSystemTheme(false)
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    const api = mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1')],
      states: { aaaaaaa1: 'needs-you' },
      waits: { aaaaaaa1: { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'ls' }, idle: false } }
    })
    render(createElement(App))
    await user.click(await waitFor(() => document.querySelector<HTMLElement>('.ws-row') ?? Promise.reject(new Error('no row'))))
    const strip = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.term-ask')
      if (!el) throw new Error('no strip')
      return el
    })
    await within(strip).findByText('Quiere ejecutar un comando')
    await user.click(within(strip).getByRole('button', { name: 'Permitir' }))
    expect(api.statusApi.answer).toHaveBeenLastCalledWith('aaaaaaa1', { allow: true })
  })

  it('a needs-you row is one line that opens the work', async () => {
    // W800, W801: the sidebar row says what it waits for in one line; the strip is where it is answered.
    const user = userEvent.setup()
    mockSystemTheme(false)
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    const ask = (question: string): AgentWait => ({ kind: 'question', questions: [q(question, [['Corto', 'uno'], ['Largo']])], next: 0, idle: false })
    const api = mockApi({
      workspaces: [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2'), workspace('aaaaaaa3', 'PF-3'), workspace('aaaaaaa4', 'PF-4'), workspace('aaaaaaa5', 'PF-5'), workspace('aaaaaaa6', 'PF-6'), workspace('aaaaaaa7', 'PF-7')],
      states: { aaaaaaa1: 'working', aaaaaaa2: 'needs-you', aaaaaaa3: 'needs-you', aaaaaaa4: 'needs-you', aaaaaaa5: 'needs-you', aaaaaaa6: 'needs-you', aaaaaaa7: 'needs-you' },
      activity: {
        aaaaaaa1: [{ at: 5, kind: 'read', text: 'Leyendo a.ts' }],
        aaaaaaa2: [{ at: 5, kind: 'asks', text: 'Te pregunta: ¿Cómo seguimos?' }]
      },
      waits: {
        aaaaaaa2: ask('¿Cómo seguimos?'),
        aaaaaaa3: { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'ls' }, idle: false },
        // The questions of before may still be in its file: it has sent nothing.
        aaaaaaa4: { kind: 'turn-end', questions: ask('¿Antes?').questions, next: 0, idle: false },
        aaaaaaa5: { ...ask('¿Ya?'), next: 1 },
        aaaaaaa6: { kind: 'question', questions: [q('¿Cuáles?', [['A'], ['B']], true)], next: 0, idle: false },
        aaaaaaa7: { kind: 'question', questions: [], next: 0, idle: false }
      }
    })
    render(createElement(App))
    const item = (branch: string): HTMLElement =>
      Array.from(document.querySelectorAll<HTMLElement>('.ws-list .ws-item')).find((i) => i.querySelector('.ws-branch')?.textContent === branch)!
    const line = (branch: string): HTMLElement | null => item(branch).querySelector('.ws-row .ws-ask')
    await waitFor(() => expect(line('PF-6')).not.toBeNull())

    // One line per kind, inside the row's button, the question itself as the row's fact.
    expect(line('PF-2')!.textContent).toBe('¿Cómo seguimos?')
    expect(line('PF-2')!.title).toBe('¿Cómo seguimos?')
    expect(line('PF-3')!.textContent).toBe('Te pide permiso')
    expect(line('PF-4')!.textContent).toBe('Ha terminado su turno')
    expect(line('PF-5')!.textContent).toBe('Enviado')
    expect(line('PF-6')!.textContent).toBe('¿Cuáles?')
    // A question that could not be read is still one, not an answer sent.
    expect(line('PF-7')!.textContent).toBe('Te pregunta algo')
    expect(line('PF-1')).toBeNull()
    // Under a question, its state in words; any other thing is said once.
    const says = (n: number): string | undefined => item(`PF-${n}`).querySelector('.ws-says')?.textContent
    expect([2, 3, 4, 5, 6].map(says)).toEqual(['Te pregunta', undefined, undefined, undefined, 'Te pregunta'])
    expect([2, 3, 4, 5, 6].map((n) => line(`PF-${n}`)!.className)).toEqual(['ws-ask', 'ws-ask only', 'ws-ask only', 'ws-ask only', 'ws-ask'])
    // In place of the row's fact.
    await waitFor(() => expect(item('PF-2').querySelector('.ws-fact')).toBeNull())
    expect(item('PF-1').querySelector('.ws-fact')?.textContent).toBe('trabajando')
    // No card in the sidebar: no question, option, Other, field or answer button.
    const list = document.querySelector<HTMLElement>('.ws-list')!
    expect(list.querySelector('.ask, .ask-q, .ask-opt, .ask-other, input')).toBeNull()
    expect(list.textContent).not.toContain('Corto')
    expect(list.textContent).not.toContain('Otra…')
    expect(within(item('PF-2')).getAllByRole('button').map((b) => b.className)).toEqual(['ws-row', 'ws-close'])

    // A click on the line selects the work and sends nothing; its strip holds the full card, answered by a digit key.
    await user.click(line('PF-2')!)
    expect(api.statusApi.answer).not.toHaveBeenCalled()
    expect(item('PF-2').querySelector('.ws-row')?.getAttribute('aria-pressed')).toBe('true')
    const strip = await waitFor(() => {
      const el = document.querySelector<HTMLElement>('.term-ask .ask')
      if (!el?.textContent?.includes('¿Cómo seguimos?')) throw new Error('no strip card')
      return el
    })
    // W644: the message box is right under it.
    expect(within(strip).queryByRole('button', { name: 'Otra…' })).toBeNull()
    strip.focus()
    await user.keyboard('2')
    expect(api.statusApi.answer).toHaveBeenLastCalledWith('aaaaaaa2', { option: 1, question: 0 })

    // From «Todos», the row's line goes to «Uno» with that work.
    await user.click(screen.getByRole('button', { name: 'Todos' }))
    const uno = document.querySelector<HTMLElement>('.one-work')!
    await waitFor(() => expect(uno.hidden).toBe(true))
    await user.click(line('PF-3')!)
    await waitFor(() => expect(uno.hidden).toBe(false))
    await waitFor(() => expect(document.querySelector('.term-ask')?.textContent).toContain('Quiere ejecutar un comando'))
    expect(item('PF-3').querySelector('.ws-row')?.getAttribute('aria-pressed')).toBe('true')
  })

  it('what needs you is amber and one line', () => {
    // W802: jsdom has no layout, so the rules are read from the stylesheet.
    const css = readFileSync(join(__dirname, '..', 'styles.css'), 'utf8')
    const rule = (selector: string): Record<string, string> =>
      Object.assign(
        {},
        ...[...css.matchAll(new RegExp(`^${selector.replaceAll('.', '\\.')} \\{([^}]*)\\}`, 'gm'))].map((m) =>
          Object.fromEntries([...m[1]!.matchAll(/([a-z-]+):\s*([^;]+);/g)].map((d) => [d[1]!, d[2]!.trim()]))
        )
      )
    expect(rule('.ws-says,\n.ws-ask.only')).toMatchObject({ color: 'var(--you-text)' })
    expect(rule('.ws-fact,\n.ws-says,\n.ws-ask.only')).toMatchObject({ 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis' })
  })

  it('a question in prose shows without buttons', async () => {
    wait = { kind: 'question', text: 'Te pregunta: ¿Hago push?', questions: [{ question: '¿Hago push?', header: '', options: [], multiSelect: false }], next: 0, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('¿Hago push?')
    expect(card().querySelector('.ask-q')?.textContent).toBe('¿Hago push?')
    expect(card().querySelector('.ask-head')).toBeNull()
    expect(within(card()).queryAllByRole('button')).toEqual([])
    cleanup()
  })

  it('a question card answers with its options', async () => {
    const user = userEvent.setup()
    wait = {
      kind: 'question',
      text: 'Te pregunta: ¿Cómo?',
      questions: [
        q('¿Cómo?', [['Ya']]),
        q('¿Qué hacemos con <b>esto</b>?', [['Partirla (Recomendada)', 'Dos MRs, más fáciles de revisar'], ['Dejarla', 'Una sola MR'], ['Otra (Recomendado)']])
      ],
      next: 1,
      idle: false
    }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    // The next unanswered question, with its header; text is text, never HTML.
    await screen.findByText('¿Qué hacemos con <b>esto</b>?')
    expect(card().querySelector('b')).toBeNull()
    expect(screen.queryByText('¿Cómo?')).toBeNull()
    expect(within(card()).getByText('Qué h')).toBeTruthy()
    // Each option a numbered button with its label and description; the recommended one marked, without the suffix.
    const opts = within(card()).getAllByRole('button')
    // W200 (amended): and, after the options, a last entry «Otra…» that is not an option and carries no description.
    expect(opts.map((b) => b.querySelector('kbd')?.textContent)).toEqual(['1', '2', '3', '4'])
    expect(opts[3]!.querySelector('.ask-label')?.textContent).toBe('Otra…')
    expect(opts[3]!.querySelector('.ask-desc, .ask-rec')).toBeNull()
    expect(opts[0]!.querySelector('.ask-label')?.textContent).toBe('Partirla')
    expect(opts[0]!.querySelector('.ask-rec')?.textContent).toBe('Recomendada')
    expect(opts[0]!.querySelector('.ask-desc')?.textContent).toBe('Dos MRs, más fáciles de revisar')
    expect(opts[1]!.querySelector('.ask-rec')).toBeNull()
    expect(opts.map((b) => b.classList.contains('rec'))).toEqual([true, false, true, false])
    // A screen reader hears it too, before what the option is.
    expect(within(card()).getByRole('button', { name: 'Partirla', description: 'Recomendada Dos MRs, más fáciles de revisar' })).toBe(opts[0])
    expect(opts[2]!.querySelector('.ask-label')?.textContent).toBe('Otra')
    expect(opts[2]!.querySelector('.ask-rec')).toBeTruthy()
    await user.click(opts[1]!)
    expect(answer).toHaveBeenLastCalledWith('w1', { option: 1, question: 1 })
    cleanup()

    // The row and the strip show the same wait: answering in one moves both to the next question, and the last says «Enviado».
    const two = (next: number): AgentWait => ({ kind: 'question', questions: [q('¿Primera?', [['A'], ['B']]), q('¿Segunda?', [['C'], ['D']])], next, idle: false })
    wait = two(0)
    const { container } = render(createElement('div', null, createElement(AgentCard, { workspaceId: 'w9', activityAt: 1 }), createElement(AgentCard, { workspaceId: 'w9', activityAt: 1 })))
    await waitFor(() => expect(screen.getAllByText('¿Primera?')).toHaveLength(2))
    wait = two(1)
    await user.click(within(container.querySelectorAll<HTMLElement>('.ask')[0]!).getByRole('button', { name: 'B' }))
    await waitFor(() => expect(screen.getAllByText('¿Segunda?')).toHaveLength(2))
    wait = two(2)
    await user.click(within(container.querySelectorAll<HTMLElement>('.ask')[1]!).getByRole('button', { name: 'C' }))
    await waitFor(() => expect(screen.getAllByText('Enviado')).toHaveLength(2))
    expect(screen.queryAllByRole('button')).toEqual([])
    cleanup()

    // multiSelect: the options without buttons, and where to answer.
    wait = { kind: 'question', questions: [q('¿Cuáles?', [['A', 'la a'], ['B']], true)], next: 0, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('¿Cuáles?')
    expect(within(card()).queryAllByRole('button')).toEqual([])
    expect(within(card()).getByText('A')).toBeTruthy()
    expect(within(card()).getByText('Contesta por escrito abajo')).toBeTruthy()
  })

  it('a permission card allows or denies', async () => {
    const user = userEvent.setup()
    const perm = (permission?: AgentWait['permission']): AgentWait => ({ kind: 'permission', questions: [], next: 0, ...(permission && { permission }), idle: false })
    wait = perm({ tool: 'Bash', summary: 'git push origin <b>main</b>' })
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('Quiere ejecutar un comando')
    expect(screen.getByText('git push origin <b>main</b>')).toBeTruthy()
    expect(buttons()).toEqual(['Copiar', 'Denegar', 'Permitir'])
    // W201: the keys shown are Claude Code's own: 1 allows, Esc denies.
    expect([...card().querySelectorAll('.ask-opt kbd')].map((k) => k.textContent)).toEqual(['Esc', '1'])
    await user.click(screen.getByRole('button', { name: 'Permitir' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { allow: true })
    cleanup()
    wait = perm({ tool: 'WebFetch' })
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('Quiere usar WebFetch')
    await user.click(screen.getByRole('button', { name: 'Denegar' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { deny: true })
    cleanup()
    wait = perm()
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    expect(await screen.findByText('Quiere permiso para seguir')).toBeTruthy()
    expect(buttons()).toEqual(['Denegar', 'Permitir'])
  })

  it('a permission says what it does and how safe it looks', async () => {
    const user = userEvent.setup()
    const show = async (tool: string, summary: string, idle = false): Promise<void> => {
      cleanup()
      const judged = judgeTool(tool, summary)
      wait = { kind: 'permission', questions: [], next: 0, permission: { tool, summary }, ...(judged && { judged }), idle }
      render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
      await screen.findByRole('button', { name: 'Denegar' })
    }
    const title = (): (string | null)[] => {
      const p = card().querySelector('.perm-title')!
      return [p.textContent, p.className, String(sign(p))]
    }
    const facts = (): string[] => [...card().querySelectorAll('.perm-facts li')].map((li) => `${sign(li)} ${li.className}: ${li.textContent}`)
    const notes = (): (string | null)[] => [...card().querySelectorAll('.ask-note')].map((p) => p.textContent)
    const acts = (): string[] => [...card().querySelectorAll('.ask-opt')].map((b) => `${b.querySelector('kbd')?.textContent ?? '-'} ${b.getAttribute('aria-label')}${b.classList.contains('main') ? ' in colour' : ''}`)

    await show('Bash', 'pnpm test --run --coverage')
    expect(title()).toEqual(['Parece seguro', 'perm-title safe', 'shield'])
    expect(facts()).toEqual(['check good: No debería cambiar tu código', 'check good: No debería salir a internet', 'a-edit neutral: Escribe en la carpeta de cobertura'])
    expect(acts()).toEqual(['Esc Denegar', '- Permitir siempre', '1 Permitir in colour'])
    expect(notes()).toEqual(['«Siempre» vale para «pnpm test» y solo en este trabajo.'])
    // No key gives it: 2 and 3 do nothing, 1 allows and Escape denies.
    card().focus()
    await user.keyboard('23')
    expect(answer).not.toHaveBeenCalled()
    await user.keyboard('1')
    expect(answer).toHaveBeenLastCalledWith('w1', { allow: true })
    await show('Bash', 'pnpm test --run --coverage')
    card().focus()
    await user.keyboard('{Escape}')
    expect(answer).toHaveBeenLastCalledWith('w1', { deny: true })
    // Always, with which command; one that was not kept says why.
    await show('Bash', 'pnpm test --run --coverage')
    answer.mockResolvedValueOnce({ error: 'No he podido guardarlo' })
    await user.click(screen.getByRole('button', { name: 'Permitir siempre' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { always: 'pnpm test --run --coverage' })
    expect((await screen.findByRole('alert')).textContent).toContain('No he podido guardarlo')

    // What cannot be undone: this time, never in colour, and never always.
    await show('Bash', 'git push --force origin main')
    expect(title()).toEqual(['Cuidado', 'perm-title careful', 'warning'])
    expect(facts()).toEqual(['warning bad: Sale a internet: sube tus commits', 'warning bad: Sobrescribe lo que hay allí, y no se puede deshacer'])
    expect(acts()).toEqual(['Esc Denegar', '1 Permitir esta vez'])
    expect(notes()).toEqual(['Este se pregunta siempre.'])
    await user.click(screen.getByRole('button', { name: 'Permitir esta vez' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { allow: true })

    // What Atril does not know, it says.
    await show('Bash', 'make all')
    expect([title(), facts(), notes()]).toEqual([['Quiere ejecutar un comando', 'perm-title', 'undefined'], [], []])
    expect(screen.getByText('Atril no conoce este comando')).toBeTruthy()
    expect(card().querySelector('.perm-facts')).toBeNull()
    expect(card().querySelector('.ask-list')!.parentElement!.className).toBe('ask-acts perm-acts')
    expect(acts()).toEqual(['Esc Denegar', '1 Permitir in colour'])
    await show('Bash', 'npm i')
    expect(facts()).toEqual(['a-edit neutral: Sale a internet'])
    expect(screen.queryByText('Atril no conoce este comando')).toBeNull()
    await show('Edit', '/r/src/cart.ts')
    expect([title()[0], facts()]).toEqual(['Quiere usar Edit', ['a-edit neutral: Cambia cart.ts']])
    expect(screen.queryByText('Atril no conoce este comando')).toBeNull()

    // The whole command, line by line, and copied as it is.
    const long = 'cat a \\\n  | sort # both\nls'
    await show('Bash', long, true)
    expect(card().querySelector('.perm-cmd pre')!.textContent).toBe(long)
    const write = vi.spyOn(navigator.clipboard, 'writeText')
    await user.click(screen.getByRole('button', { name: 'Copiar' }))
    expect(write).toHaveBeenLastCalledWith(long)
    expect(await screen.findByRole('button', { name: 'Copiado' })).toBeTruthy()
    write.mockRejectedValueOnce(new Error('no'))
    await user.click(screen.getByRole('button', { name: 'Copiado' }))
    expect(await screen.findByRole('button', { name: 'No se ha copiado' })).toBeTruthy()
    expect(notes()).toEqual(['Lleva un rato esperándote'])
  })

  it('the card looks again only when there is news of its work', async () => {
    const user = userEvent.setup()
    const asked = vi.fn<(id: string) => Promise<AgentWait | null>>(async () => wait)
    const api = mockApi({}, undefined, { status: { wait: asked, answer } })
    wait = { kind: 'turn-end', questions: [], next: 0, idle: false }
    const el = (workspaceId: string, activityAt = 1) => createElement(AgentCard, { workspaceId, activityAt })
    const { rerender } = render(el('w1'))
    await screen.findByRole('button', { name: 'Sigue' })
    expect(card().querySelector('.ask-list')!.parentElement!.className).toBe('ask-acts')
    const looks = async (does: () => void): Promise<string[]> => {
      asked.mockClear()
      await act(async () => does())
      return asked.mock.calls.map(([id]) => id)
    }
    for (const [mine, other] of [['w1', 'w2'], ['w2', 'w1']] as const) {
      await act(async () => rerender(el(mine)))
      for (const tell of [(id: string) => api.pushActivity(id, []), (id: string) => api.pushState(id, 'needs-you')]) {
        expect(await looks(() => tell(other))).toEqual([])
        // Each time, and not only the first.
        for (let i = 0; i < 3; i++) expect(await looks(() => tell(mine))).toEqual([mine])
      }
    }

    // A new line, or the next question of the call, is asked anew.
    await user.click(screen.getByRole('button', { name: 'Sigue' }))
    expect(await screen.findByText('Enviado')).toBeTruthy()
    await act(async () => rerender(el('w2', 2)))
    expect(screen.queryByText('Enviado')).toBeNull()
    const questions = [q('¿Uno?', [['A']]), q('¿Dos?', [['B']])]
    wait = { kind: 'question', questions, next: 0, idle: false }
    await act(async () => api.pushState('w2', 'needs-you'))
    answer.mockImplementationOnce(async () => {
      wait = { kind: 'question', questions, next: 1, idle: false }
      return { ok: true }
    })
    await user.click(screen.getByRole('button', { name: 'A' }))
    expect((await screen.findByRole<HTMLButtonElement>('button', { name: 'B' })).disabled).toBe(false)
    expect(screen.queryByText('Enviado')).toBeNull()
  })

  it('several permissions at once do not show the wrong one', async () => {
    const user = userEvent.setup()
    const one: AgentWait = { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'pnpm test' }, judged: judgeTool('Bash', 'pnpm test')!, idle: false }
    const several: AgentWait = { kind: 'permission', questions: [], next: 0, several: true, idle: false }
    const api = mockApi({}, undefined, { status: { wait: vi.fn(async () => wait), answer } })
    wait = one
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('pnpm test')
    // The second one comes in the same second, so its line has the same time.
    wait = several
    act(() => api.pushActivity('w2', []))
    act(() => api.pushActivity('w1', []))
    expect(await screen.findByText('Pide varios permisos a la vez: en el terminal se ve cuál va primero')).toBeTruthy()
    expect(screen.queryByText('pnpm test')).toBeNull()
    expect(card().querySelector('.perm-facts, .perm-cmd, .ask-note')).toBeNull()
    expect(buttons()).toEqual(['Denegar', 'Permitir'])
    await user.click(screen.getByRole('button', { name: 'Permitir' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { allow: true })
    expect(await screen.findByText('Enviado')).toBeTruthy()
    // The other one ends, and it has no line for it: only the state says it.
    wait = { ...one, since: 9 }
    act(() => api.pushState('w2', 'needs-you'))
    expect(screen.queryByText('pnpm test')).toBeNull()
    act(() => api.pushState('w1', 'needs-you'))
    expect(await screen.findByText('pnpm test')).toBeTruthy()
    // It is asked anew: what was given to the one before is not given to it.
    expect(screen.queryByText('Enviado')).toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Permitir' }).disabled).toBe(false)
  })

  it('the card says sending until the answer lands and offers to send again', async () => {
    // W340, W76: «Enviado» only once main says the answer landed (W339); until then the card cannot send twice (issue #6).
    const user = userEvent.setup()
    const replies: Array<(r: QuickAnswer) => void> = []
    answer.mockImplementation(() => new Promise<QuickAnswer>((done) => replies.push(done)))
    wait = { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'gh pr create' }, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('gh pr create')

    await user.click(screen.getByRole('button', { name: 'Permitir' }))
    expect(await screen.findByText('Enviando…')).toBeTruthy()
    expect(screen.queryByText('Enviado')).toBeNull()
    expect([...card().querySelectorAll<HTMLButtonElement>('.ask-opt')].every((b) => b.disabled)).toBe(true)
    card().focus()
    await user.keyboard('1')
    expect(answer).toHaveBeenCalledTimes(1)

    // The prompt stayed: the card says so, brings it into view in its scrolling strip, and «Volver a intentar» sends the same choice again.
    const seen: Element[] = []
    Element.prototype.scrollIntoView = function (this: Element) {
      seen.push(this)
    }
    await act(async () => replies[0]!({ error: 'La respuesta no llegó al agente: su pregunta sigue en pantalla.' }))
    const alert = within(card()).getByRole('alert')
    expect(seen.some((e) => e.contains(alert))).toBe(true)
    expect(alert.textContent).toContain('La respuesta no llegó al agente: su pregunta sigue en pantalla.')
    expect(screen.queryByText('Enviando…')).toBeNull()
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(answer).toHaveBeenCalledTimes(2)
    expect(answer).toHaveBeenLastCalledWith('w1', { allow: true })
    expect(await screen.findByText('Enviando…')).toBeTruthy()
    await act(async () => replies[1]!({ ok: true }))
    expect(await screen.findByText('Enviado')).toBeTruthy()
    expect(screen.queryByText('Enviando…')).toBeNull()
  })

  it('a limit offers to go on only once the plan refills', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 29, 10, 0), shouldAdvanceTime: true })
    wait = { kind: 'turn-end', questions: [], next: 0, idle: false, why: 'limit', text: 'Se ha parado: has llegado al límite de Claude', until: new Date(2026, 11, 29, 11, 0).toISOString() }
    // The card is drawn before it is read, as in the app.
    let read!: (w: AgentWait | null) => void
    mockApi({}, undefined, { status: { wait: () => new Promise<AgentWait | null>((yes) => (read = yes)), answer } })
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await act(() => vi.advanceTimersByTimeAsync(20))
    await act(async () => read(wait))
    await screen.findByText(wait.text!)
    expect([buttons(), within(card()).getByText(/^No puede seguir/).textContent]).toEqual([[], 'No puede seguir hasta que se recargue el plan: hoy 11:00.'])
    // A digit presses nothing either.
    fireEvent.keyDown(card(), { key: '1' })
    expect(answer).not.toHaveBeenCalled()
    // The time passes with nothing new read.
    await act(() => vi.advanceTimersByTimeAsync(3_600_000))
    expect([buttons(), within(card()).queryByText(/^No puede seguir/)]).toEqual([['Sigue'], null])
    vi.useRealTimers()
  })

  it('a card says that Claude failed and what to do', async () => {
    const user = userEvent.setup()
    const install = vi.fn<(tool: string) => Promise<{ ok: true } | { error: string }>>().mockResolvedValueOnce({ error: 'No se abre' }).mockResolvedValue({ ok: true })
    mockApi({}, undefined, { status: { wait: vi.fn(async () => wait), answer }, installTool: install })
    const base = { kind: 'turn-end' as const, questions: [], next: 0, idle: false }
    const show = (more: object = {}) => render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1, ...more }))
    const words = { limit: 'Se ha parado: has llegado al límite de Claude', login: 'Se ha parado: Claude necesita que vuelvas a iniciar sesión', failed: 'Se ha parado por un error: API Error' }
    for (const why of ['limit', 'failed', 'login'] as const) {
      wait = { ...base, why, text: words[why] }
      show()
      await screen.findByText(words[why])
      expect(buttons()).toEqual([why === 'login' ? 'Iniciar sesión' : 'Sigue'])
      if (why !== 'login') cleanup()
    }
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    await screen.findByText('No se abre')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))
    await waitFor(() => expect(screen.queryByText('No se abre')).toBeNull())
    expect(install.mock.calls).toEqual([['claude-login'], ['claude-login']])
    expect((screen.getByRole('button', { name: 'Iniciar sesión' }) as HTMLButtonElement).disabled).toBe(false)
    cleanup()
    // One line in the sidebar; nothing where the conversation says it.
    for (const [why, short] of [['limit', 'Has llegado al límite de Claude'], ['login', 'Vuelve a iniciar sesión en Claude'], ['failed', 'Claude ha fallado']] as const) {
      wait = { ...base, why, text: words[why] }
      show({ compact: true })
      expect((await screen.findByText(short)).className).toBe('ws-ask only')
      cleanup()
    }
    const { container } = show({ told: true })
    await act(async () => undefined)
    expect(container.textContent).toBe('')
  })

  it('a go-on card says why the agent stopped', async () => {
    const user = userEvent.setup()
    const pause = vi.fn(async () => ({ ok: true as const }))
    mockApi({}, undefined, { status: { wait: vi.fn(async () => wait), answer, pause } })
    const base = { kind: 'turn-end' as const, text: 'Claude dice: Espero la suite.', questions: [], next: 0, idle: false }
    const head = (): string | null | undefined => card().querySelector('.ask-q')?.textContent
    // A loop: says so and offers to pause next to «Sigue».
    wait = { ...base, why: 'loop', said: 'Espero la suite.' }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('Se repite: parece un bucle')
    expect(buttons()).toEqual(['Sigue', 'Pausar'])
    await user.click(screen.getByRole('button', { name: 'Pausar' }))
    expect(pause).toHaveBeenCalledWith('w1')
    cleanup()
    // The cap, with the box it is on.
    wait = { ...base, why: 'cap', box: 'Apply the coupon', said: 'Sigo.' }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('Ha parado 5 veces con casillas abiertas: puede estar atascado')
    expect(screen.getByText('Va por: Apply the coupon')).toBeTruthy()
    expect(buttons()).toEqual(['Sigue'])
    cleanup()
    // Permanent, going round.
    wait = { ...base, why: 'stuck', box: 'Apply the coupon', said: 'Sigo.' }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('Da vueltas sin avanzar: puede estar atascado')
    expect(screen.getByText('Va por: Apply the coupon')).toBeTruthy()
    cleanup()
    // Otherwise its own last sentence, quoted.
    wait = { ...base, said: 'Espero la suite.' }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await waitFor(() => expect(head()).toBe('Para porque: “Espero la suite.”'))
    expect(buttons()).toEqual(['Sigue'])
    cleanup()
  })

  it('a turn end offers to continue', async () => {
    const user = userEvent.setup()
    const composer = document.createElement('textarea')
    composer.id = 'composer-w1'
    document.body.append(composer)
    wait = { kind: 'turn-end', text: 'Claude dice: He terminado la casilla 2.', questions: [], next: 0, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1, onAsks: () => undefined }))
    expect(await screen.findByText('Ha terminado: He terminado la casilla 2.')).toBeTruthy()
    // The composer takes the focus, so the person can write at once.
    await waitFor(() => expect(document.activeElement).toBe(composer))
    expect(screen.queryByText('Lleva un rato esperándote')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Sigue' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { continue: true })
    cleanup()
    composer.remove()

    // While idle, it says it has been waiting a while.
    wait = { kind: 'turn-end', text: 'Claude ha terminado', questions: [], next: 0, idle: true }
    const { rerender } = render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    expect(await screen.findByText('Lleva un rato esperándote')).toBeTruthy()
    // A new activity line asks main again.
    wait = { kind: 'turn-end', text: 'Claude dice: Otra cosa.', questions: [], next: 0, idle: false }
    await act(async () => rerender(createElement(AgentCard, { workspaceId: 'w1', activityAt: 2 })))
    expect(await screen.findByText('Ha terminado: Otra cosa.')).toBeTruthy()
  })

  it('a question card ends with Other and opens a field', async () => {
    const user = userEvent.setup()
    const two = (next: number): AgentWait => ({ kind: 'question', questions: [q('¿Primera?', [['A'], ['B']]), q('¿Segunda?', [['C'], ['D'], ['E']])], next, idle: false })
    const other = (): HTMLElement => within(card()).getByRole('button', { name: 'Otra…' })
    wait = two(0)
    const { rerender } = render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('¿Primera?')
    // W200: Other… is the last entry, numbered one past the options, and nothing is open until it is pressed.
    const entries = within(card()).getAllByRole('button')
    expect(entries.map((b) => b.querySelector('kbd')?.textContent)).toEqual(['1', '2', '3'])
    expect(entries[2]!.querySelector('.ask-label')?.textContent).toBe('Otra…')
    expect(screen.queryByRole('textbox')).toBeNull()

    // W644: pressing it sends nothing; it opens a field with the focus and a visible label, and Enviar is off while blank.
    await user.click(other())
    const field = await screen.findByRole('textbox', { name: 'Tu respuesta' })
    expect(document.activeElement).toBe(field)
    expect(card().querySelector('label')?.textContent).toBe('Tu respuesta')
    expect(answer).not.toHaveBeenCalled()
    expect((screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled).toBe(true)
    // Escape and «Cancelar» close it without sending.
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('textbox')).toBeNull()
    await user.click(other())
    await user.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('textbox')).toBeNull()
    // Its number key opens it too.
    card().focus()
    await user.keyboard('3')
    expect(await screen.findByRole('textbox', { name: 'Tu respuesta' })).toBeTruthy()
    expect(answer).not.toHaveBeenCalled()

    // A move to the next question closes it and empties it; so does the end of the wait.
    await user.type(screen.getByRole('textbox'), 'hola')
    wait = two(1)
    await act(async () => rerender(createElement(AgentCard, { workspaceId: 'w1', activityAt: 2 })))
    await screen.findByText('¿Segunda?')
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(within(card()).getAllByRole('button').map((b) => b.querySelector('kbd')?.textContent)).toEqual(['1', '2', '3', '4'])
    await user.click(other())
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('')
    await user.type(screen.getByRole('textbox'), 'otra vez')
    wait = null
    await act(async () => rerender(createElement(AgentCard, { workspaceId: 'w1', activityAt: 3 })))
    expect(screen.queryByRole('group')).toBeNull()
    wait = two(1)
    await act(async () => rerender(createElement(AgentCard, { workspaceId: 'w1', activityAt: 4 })))
    await screen.findByText('¿Segunda?')
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('typing in the field never presses an option', async () => {
    const user = userEvent.setup()
    wait = { kind: 'question', questions: [q('¿Cómo?', [['Corto'], ['Largo']])], next: 0, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('¿Cómo?')
    card().focus()
    await user.keyboard('3')
    const field = await screen.findByRole('textbox', { name: 'Tu respuesta' })
    // W649: digits typed as words are text, not option keys.
    await user.type(field, '1 y 2')
    expect(answer).not.toHaveBeenCalled()
    expect((field as HTMLInputElement).value).toBe('1 y 2')
    // Enter on a blank text sends nothing.
    await user.clear(field)
    await user.keyboard('{Enter}')
    expect(answer).not.toHaveBeenCalled()

    // While «Enviando…» is shown nothing can be pressed or closed.
    let done!: (r: QuickAnswer) => void
    answer.mockImplementationOnce(() => new Promise<QuickAnswer>((res) => (done = res)))
    await user.type(field, 'Corto pero sin riesgo{Enter}')
    expect(answer).toHaveBeenLastCalledWith('w1', { question: 0, other: 'Corto pero sin riesgo' })
    expect(await screen.findByText('Enviando…')).toBeTruthy()
    expect((field as HTMLInputElement).disabled).toBe(true)
    for (const name of ['Enviar', 'Cancelar', 'Corto', 'Largo', 'Otra…']) expect((screen.getByRole('button', { name }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.keyDown(field.closest('form')!, { key: 'Escape' })
    expect(screen.getByRole('textbox')).toBe(field)
    await act(async () => done({ ok: true }))
    expect(await screen.findByText('Enviado')).toBeTruthy()
  })

  it('an Other answer sends the words and keeps them on failure', async () => {
    const user = userEvent.setup()
    wait = { kind: 'question', questions: [q('¿Primera?', [['A'], ['B']]), q('¿Segunda?', [['C'], ['D']])], next: 1, idle: false }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('¿Segunda?')
    await user.click(within(card()).getByRole('button', { name: 'Otra…' }))
    const words = 'Aplica los arreglos pero no aceptes ese riesgo'
    await user.type(screen.getByRole('textbox'), words)
    answer.mockResolvedValueOnce({ error: 'La respuesta no llegó al agente: su pregunta sigue en pantalla.' })
    await user.click(screen.getByRole('button', { name: 'Enviar' }))
    // W645: the question that is next, the words as typed.
    expect(answer).toHaveBeenLastCalledWith('w1', { question: 1, other: words })
    const alert = await within(card()).findByRole('alert')
    expect(alert.textContent).toContain('El agente sigue esperando tu respuesta.')
    // An error neither closes the field nor empties it.
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(words)
    expect((screen.getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled).toBe(false)
    // «Volver a intentar» sends the same text again.
    answer.mockClear()
    await user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(answer).toHaveBeenCalledTimes(1)
    expect(answer).toHaveBeenLastCalledWith('w1', { question: 1, other: words })
    expect(await screen.findByText('Enviado')).toBeTruthy()
  })

  it('only a question that can take it shows Other', async () => {
    const user = userEvent.setup()
    // W646: a multiSelect, a permission, a turn end and a question in prose have no Other…, and the keys are as before.
    const cases: [string, AgentWait, string[]][] = [
      ['¿Cuáles?', { kind: 'question', questions: [q('¿Cuáles?', [['A'], ['B']], true)], next: 0, idle: false }, []],
      ['Quiere ejecutar un comando', { kind: 'permission', questions: [], next: 0, permission: { tool: 'Bash', summary: 'ls' }, idle: false }, ['Copiar', 'Denegar', 'Permitir']],
      ['Ha terminado: listo.', { kind: 'turn-end', text: 'Claude dice: listo.', questions: [], next: 0, idle: false }, ['Sigue']],
      ['¿Hago push?', { kind: 'question', text: 'Te pregunta: ¿Hago push?', questions: [{ question: '¿Hago push?', header: '', options: [], multiSelect: false }], next: 0, idle: false }, []]
    ]
    for (const [text, w, names] of cases) {
      wait = w
      render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
      await screen.findByText(text)
      expect(buttons()).toEqual(names)
      expect(within(card()).queryByRole('button', { name: 'Otra…' })).toBeNull()
      // The key after the last button opens nothing and sends nothing.
      card().focus()
      await user.keyboard(String(names.length + 1))
      expect(screen.queryByRole('textbox')).toBeNull()
      expect(answer).not.toHaveBeenCalled()
      cleanup()
    }
    // On a permission 1 still allows, 2 sends nothing and Escape denies (W76).
    wait = cases[1]![1]
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('Quiere ejecutar un comando')
    card().focus()
    await user.keyboard('2')
    expect(answer).not.toHaveBeenCalled()
    await user.keyboard('1')
    expect(answer).toHaveBeenLastCalledWith('w1', { allow: true })
  })

  it('a gone answer offers to reopen', async () => {
    const user = userEvent.setup()
    const openWorkspace = vi.fn()
    const reopen = vi.mocked(window.atril.workspaces.reopen)
    wait = { kind: 'question', questions: [q('¿Cómo seguimos?', [['Corto'], ['Largo']])], next: 0, idle: false }
    answer.mockResolvedValueOnce({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' })
    render(createElement(NavigationContext.Provider, { value: { openSettings: () => undefined, openWorkspace } }, createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 })))
    await user.click(await within(await screen.findByRole('group')).findByRole('button', { name: /Largo/ }))
    const alert = await screen.findByRole('alert')
    expect(within(alert).queryByRole('button', { name: 'Volver a intentar' })).toBeNull()
    reopen.mockResolvedValueOnce({ workspace: workspace('w1', 'feat/x') })
    await user.click(within(alert).getByRole('button', { name: 'Volver a abrir' }))
    expect(reopen).toHaveBeenLastCalledWith('w1', false)
    await waitFor(() => expect(openWorkspace).toHaveBeenCalledWith('w1'))
    // A W142 refusal takes the problem's place, with its own fix.
    answer.mockResolvedValueOnce({ error: 'No se pudo enviar: ese trabajo ya no está', fix: 'reopen' })
    await user.click(within(screen.getByRole('group')).getByRole('button', { name: /Largo/ }))
    reopen.mockResolvedValueOnce({ error: 'Ese trabajo ya no existe' })
    await user.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Volver a abrir' }))
    await waitFor(() => expect(screen.getByRole('alert').querySelector('b')!.textContent).toBe('Ese trabajo ya no existe'))
  })
})

describe('approval stop', () => {
  const STOP = q('¿Seguimos con la casilla 1?', [['Seguir con la fase 6 (Recomendado)'], ['Cambiar el documento antes'], ['Parar aquí']])
  const PROPOSAL = [
    '# c',
    '',
    '## Decision log',
    '- secret log',
    '',
    '## Outcomes',
    '- the outcome',
    '```',
    '## Checklist inside a fence',
    '```',
    '',
    '## Scope boundaries',
    '- out of view',
    '',
    '## Verification criteria',
    '- **W1** a criterion',
    '',
    '## Approach',
    '### Summary',
    'the approach',
    '',
    '## Checklist',
    '- [ ] 1. first box',
    ''
  ].join('\n')
  const stopWait = (): AgentWait => ({ kind: 'question', questions: [STOP], next: 0, idle: false, stop: { question: 0, approve: 0, halt: 2 } })
  const withDocs = (text: string | null): void => {
    mockApi({ docs: text === null ? undefined : { change: 'c', files: [{ name: 'proposal.md', text, mtimeMs: 1 }] }, states: { w1: 'needs-you' } }, undefined, { status: { wait: vi.fn(async () => wait), answer } })
  }
  const modal = (): HTMLElement => screen.getByRole('dialog', { name: 'Revisar y aprobar' })

  it('a stop card offers to review and approve', async () => {
    wait = stopWait()
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('Lista para aprobar')
    // The line and the button come before the question's own options, which stay.
    expect(buttons()).toEqual(['Revisar y aprobar', 'Seguir con la fase 6', 'Cambiar el documento antes', 'Parar aquí', 'Otra…'])
    expect(card().textContent!.indexOf('Lista para aprobar')).toBeLessThan(card().textContent!.indexOf('¿Seguimos con la casilla 1?'))
    cleanup()

    // Without `stop` the same question is a plain card.
    wait = { ...stopWait(), stop: undefined }
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await screen.findByText('¿Seguimos con la casilla 1?')
    expect(screen.queryByText('Lista para aprobar')).toBeNull()
    expect(buttons()).not.toContain('Revisar y aprobar')
  })

  it('the approval modal shows the proposal sections', async () => {
    const user = userEvent.setup()
    withDocs(PROPOSAL)
    wait = stopWait()
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Revisar y aprobar' }))
    const text = await waitFor(() => {
      const area = within(modal()).getByRole('textbox') as HTMLTextAreaElement
      expect(area.value).not.toBe('')
      return area
    })
    expect(within(modal()).getByText('¿Seguimos con la casilla 1?')).toBeTruthy()
    // Outcomes, criteria, approach and checklist, in file order; the log and the scope stay out; a fenced heading is not a section.
    expect(text.value).toBe(['## Outcomes', '- the outcome', '```', '## Checklist inside a fence', '```', '', '## Verification criteria', '- **W1** a criterion', '', '## Approach', '### Summary', 'the approach', '', '## Checklist', '- [ ] 1. first box', ''].join('\n'))
    expect(text.readOnly).toBe(true)
    expect(within(modal()).getAllByRole('button').map((b) => b.textContent)).toEqual(expect.arrayContaining(['Seguir', 'Cambiar el documento', 'Parar', 'Cerrar']))

    // Escape closes it without answering; so does «Cerrar».
    fireEvent.keyDown(modal(), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Revisar y aprobar' }))
    await user.click(within(modal()).getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(answer).not.toHaveBeenCalled()
    cleanup()

    // None of those sections: the whole proposal.
    withDocs('# c\n\n## Ask\n- only this\n')
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Revisar y aprobar' }))
    await waitFor(() => expect((within(modal()).getByRole('textbox') as HTMLTextAreaElement).value).toBe('# c\n\n## Ask\n- only this\n'))
    cleanup()

    // The old layout: no proposal.md, its documents whole.
    mockApi({ docs: { change: 'c', files: [{ name: 'delta.md', text: 'the delta', mtimeMs: 1 }, { name: 'plan.md', text: 'the plan', mtimeMs: 1 }] }, states: { w1: 'needs-you' } }, undefined, { status: { wait: vi.fn(async () => wait), answer } })
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Revisar y aprobar' }))
    await waitFor(() => expect((within(modal()).getByRole('textbox') as HTMLTextAreaElement).value).toBe('the delta\nthe plan'))
    cleanup()

    // No documents.
    withDocs(null)
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Revisar y aprobar' }))
    expect(await within(modal()).findByText('Este trabajo aún no tiene documentos de Libretto.')).toBeTruthy()
    expect(within(modal()).getByRole('button', { name: 'Seguir' })).toBeTruthy()
  })

  it('the approval modal answers the stop or opens the editor', async () => {
    const user = userEvent.setup()
    withDocs(PROPOSAL)
    wait = { ...stopWait(), stop: { question: 0, approve: 0, halt: 2 } }
    let land: (r: QuickAnswer) => void = () => undefined
    answer.mockImplementationOnce(() => new Promise<QuickAnswer>((r) => (land = r)))
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))

    // «Seguir»: the approve option, through the card: «Enviando…», then «Enviado».
    await user.click(await screen.findByRole('button', { name: 'Revisar y aprobar' }))
    await user.click(within(modal()).getByRole('button', { name: 'Seguir' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { option: 0, question: 0 })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText('Enviando…')).toBeTruthy()
    await act(async () => land({ ok: true }))
    expect(await screen.findByText('Enviado')).toBeTruthy()
    cleanup()

    // «Parar»: the stop option; a failure shows the problem with «Volver a intentar».
    answer.mockResolvedValueOnce({ error: 'Ese agente ya no está esperando una respuesta.' })
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Revisar y aprobar' }))
    await user.click(within(modal()).getByRole('button', { name: 'Parar' }))
    expect(answer).toHaveBeenLastCalledWith('w1', { option: 2, question: 0 })
    expect(await screen.findByText('Ese agente ya no está esperando una respuesta.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Volver a intentar' })).toBeTruthy()
    cleanup()

    // «Cambiar el documento»: nothing sent, the editor on Spec.
    answer.mockClear()
    render(createElement(AgentCard, { workspaceId: 'w1', activityAt: 1 }))
    await user.click(await screen.findByRole('button', { name: 'Revisar y aprobar' }))
    await user.click(within(modal()).getByRole('button', { name: 'Cambiar el documento' }))
    expect(answer).not.toHaveBeenCalled()
    expect(screen.queryByRole('dialog', { name: 'Revisar y aprobar' })).toBeNull()
    const editor = await screen.findByRole('dialog', { name: 'Spec' })
    await waitFor(() => expect((within(editor).getByRole('textbox') as HTMLTextAreaElement).value).toBe(PROPOSAL))
  })
})
