// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowBox, FlowBoxes, FlowStage } from '../../preload/api'
import { menuTemplate } from '../../main/menu'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

// jsdom cannot run xterm: a stand-in with the one thing the window relies on, xterm's own textarea.
vi.mock('../components/Terminal', async () => {
  const { createElement } = await import('react')
  return { Terminal: () => createElement('div', { className: 'xterm-host' }, createElement('textarea', { className: 'xterm-helper-textarea', 'aria-label': 'Terminal' })) }
})

const file = (path: string, added: number, removed: number) => ({ path, status: 'M' as const, added, removed })
const pending = (index: number, text: string): FlowBox => ({ index, text, state: 'pending' })
const boxes: FlowBoxes = {
  total: 40,
  boxes: [
    { index: 0, text: 'ranges in main', state: 'closed', commit: 'a1b2c3d', files: [file('src/a.ts', 3, 1)] },
    { index: 1, text: 'the steps', state: 'closed', commit: 'e4f5a6b', files: [file('src/b.ts', 2, 0), file('src/c.ts', 1, 1)] },
    { index: 2, text: 'the timeline', state: 'current', files: [file('src/d.ts', 5, 0), file('src/e.ts', 7, 2)] },
    pending(3, 'ampliar'),
    pending(4, 'menu'),
    pending(5, 'photo'),
    pending(6, 'novedades'),
    pending(7, 'tidy')
  ]
}
const building: FlowStage = { stage: 'build', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 2, total: 8, firstOpen: 'the timeline' } }
const DIFF = 'diff --git a/x b/x\n--- a/x\n+++ b/x\n@@ -1,2 +1,2 @@\n uno\n-dos\n+DOS <script>alert(1)</script>\n'

async function boot(flow: FlowStage, data: FlowBoxes = boxes, alive = false) {
  const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', alive)], states: { aaaaaaa1: 'working' }, flow, boxes: data, boxDiff: DIFF })
  const user = vi.isFakeTimers() ? userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) }) : userEvent.setup()
  render(createElement(App))
  await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
  return { api, user }
}
const timeline = (): HTMLElement => screen.getByRole('list', { name: 'Casillas del checklist' })

beforeEach(() => mockSystemTheme(false))
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
  cleanup()
})

describe('boxes timeline', () => {
  it('the checklist shows each box with its code', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api, user } = await boot(building)
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    await user.click(within(timeline()).getByRole('button', { name: '✓ 2 casillas hechas' }))

    // Closed boxes folded (buttons), the current one open, the first 3 pending greyed and «+2 más» for the rest.
    const rows = Array.from(timeline().children).slice(1)
    expect(rows.map((r) => r.className.split(' ').filter((c) => ['d', 'c', 'p'].includes(c)).join(''))).toEqual(['d', 'd', 'c', 'p', 'p', 'p', ''])
    expect(rows.at(-1)!.textContent).toBe('+2 más')
    expect(within(timeline()).queryByText('photo')).not.toBeNull()
    expect(within(timeline()).queryByText('novedades')).toBeNull()
    const closed = within(timeline()).getByRole('button', { name: /ranges in main/ })
    expect(closed.getAttribute('aria-expanded')).toBe('false')
    expect(within(timeline()).queryByRole('button', { name: /src\/a\.ts/ })).toBeNull()

    // The current box shows its files and the diff of its first file, as text.
    const now = rows[2] as HTMLElement
    await vi.waitFor(() => expect(now.querySelector('.dadd')?.textContent).toBe('+DOS <script>alert(1)</script>'))
    expect(now.querySelector('script')).toBeNull()
    expect(api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 2, 'src/d.ts')
    expect(within(now).getByRole('button', { name: /e\.ts.*\+7.*−2/ })).toBeTruthy()
    await user.click(within(now).getByRole('button', { name: /e\.ts/ }))
    expect(api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 2, 'src/e.ts')

    // A closed box opens on press with its files and diff, and folds again.
    await user.click(closed)
    expect(closed.getAttribute('aria-expanded')).toBe('true')
    expect(api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 0, 'src/a.ts')
    expect(within(rows[0] as HTMLElement).getByRole('button', { name: /a\.ts.*\+3.*−1/ })).toBeTruthy()
    await user.click(closed)
    expect(closed.getAttribute('aria-expanded')).toBe('false')

    // Asked again every 3 s while it shows, and the live box's diff follows; a request that does not answer holds the ticks back.
    const asked = vi.mocked(api.flowApi.boxes)
    const before = asked.mock.calls.length
    const diffs = vi.mocked(api.flowApi.boxDiff).mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(3000))
    expect(asked.mock.calls.length).toBe(before + 1)
    await vi.waitFor(() => expect(vi.mocked(api.flowApi.boxDiff).mock.calls.length).toBeGreaterThan(diffs))
    asked.mockReturnValue(new Promise(() => undefined))
    await act(() => vi.advanceTimersByTimeAsync(3000))
    const stuck = asked.mock.calls.length
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(asked.mock.calls.length).toBe(stuck)
    cleanup()

    // Before Construir, or with no checklist, there is no timeline and nothing is asked.
    vi.useRealTimers()
    const early = await boot({ stage: 'plan', change: 'add-x', others: [] }, { boxes: [], total: 0 })
    await screen.findByRole('group', { name: 'Pasos de Libretto' })
    expect(screen.queryByRole('list', { name: 'Casillas del checklist' })).toBeNull()
    expect(early.api.flowApi.boxes).not.toHaveBeenCalled()
  })

  it('done boxes fold into one line', async () => {
    await (async () => {
      const { user } = await boot(building)
      const list = await screen.findByRole('list', { name: 'Casillas del checklist' })
      // Folded by default: one line first, the current box right under it.
      const fold = within(list).getByRole('button', { name: '✓ 2 casillas hechas' })
      expect(fold.getAttribute('aria-expanded')).toBe('false')
      expect(fold.closest('li')).toBe(list.firstElementChild)
      expect(fold.closest('li')!.className).toBe('fx-done')
      expect((list.children[1] as HTMLElement).className).toContain('c')
      expect(within(list).queryByRole('button', { name: /ranges in main/ })).toBeNull()
      expect(within(list).queryByRole('button', { name: /the steps/ })).toBeNull()

      // Pressed: the closed boxes, each its own folded button, between the line and the current box.
      await user.click(fold)
      expect(fold.getAttribute('aria-expanded')).toBe('true')
      const shown = Array.from(list.children).slice(1, 3) as HTMLElement[]
      expect(shown.map((li) => li.className)).toEqual(['fx-bx d', 'fx-bx d'])
      expect(within(shown[0]!).getByRole('button', { name: /ranges in main/ }).getAttribute('aria-expanded')).toBe('false')
      expect(within(shown[1]!).getByRole('button', { name: /the steps/ })).toBeTruthy()

      // Pressed again: hidden.
      await user.click(fold)
      expect(fold.getAttribute('aria-expanded')).toBe('false')
      expect(within(list).queryByRole('button', { name: /ranges in main/ })).toBeNull()
    })()
    cleanup()

    // One closed box reads singular.
    await boot(building, { total: 2, boxes: [boxes.boxes[0]!, boxes.boxes[2]!] })
    expect(within(await screen.findByRole('list', { name: 'Casillas del checklist' })).getByRole('button', { name: '✓ 1 casilla hecha' })).toBeTruthy()
    cleanup()

    // No closed box: no line.
    await boot(building, { total: 2, boxes: [boxes.boxes[2]!, pending(3, 'ampliar')] })
    const list = await screen.findByRole('list', { name: 'Casillas del checklist' })
    expect(list.querySelector('.fx-done')).toBeNull()
    expect(within(list).queryByRole('button', { name: /casilla/ })).toBeNull()
  })

  it('a done box says what proved it', async () => {
    const [one, two, now] = boxes.boxes
    const evidence = 'gates green; <b>unit</b> 645/645'
    const { user } = await boot(building, { total: 3, boxes: [{ ...one!, proof: { evidence, mutation: '91% (11/12, floor 80)' } }, { ...two!, proof: { evidence: 'seen in the app' } }, now!, { ...pending(3, 'later') }] })
    const list = await screen.findByRole('list', { name: 'Casillas del checklist' })
    expect(list.querySelector('.fx-ev')).toBeNull()
    await user.click(within(list).getByRole('button', { name: '✓ 2 casillas hechas' }))
    const lines = (li: Element) => Array.from(li.querySelectorAll<HTMLElement>('p.fx-ev')).map((p) => [p.textContent, p.title, p.classList.contains('cut')])
    const rows = Array.from(list.querySelectorAll('li.fx-bx'))
    expect(lines(rows[0]!)).toEqual([[`Prueba: ${evidence}`, `Prueba: ${evidence}`, true], ['Mutación: 91% (11/12, floor 80)', 'Mutación: 91% (11/12, floor 80)', true]])
    expect(lines(rows[1]!)).toEqual([['Prueba: seen in the app', 'Prueba: seen in the app', true]])
    expect(lines(rows[2]!)).toEqual([])

    // Open, it is read whole.
    await user.click(within(rows[0] as HTMLElement).getByRole('button', { name: /ranges in main/ }))
    expect(lines(rows[0]!)).toEqual([[`Prueba: ${evidence}`, '', false], ['Mutación: 91% (11/12, floor 80)', '', false]])
    cleanup()

    // A box with no such line has none.
    const plain = await boot(building)
    await plain.user.click(await screen.findByRole('button', { name: '✓ 2 casillas hechas' }))
    expect(timeline().querySelector('.fx-ev')).toBeNull()

    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8')
    const rule = (sel: string): string => css.split(`\n${sel} {`)[1]?.split('}')[0] ?? ''
    for (const decl of ['display: -webkit-box', '-webkit-box-orient: vertical', '-webkit-line-clamp: 2', 'overflow: hidden']) expect(rule('.fx-ev.cut')).toContain(decl)
    expect(rule('.fx-ev')).toContain('overflow-wrap: anywhere')
  })

  it('the live diff shows even when it answers slower than the 3 s poll', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api, user } = await boot(building)
    const slow = vi.mocked(api.flowApi.boxDiff)
    slow.mockImplementation(() => new Promise((ok) => setTimeout(() => ok(DIFF), 8000)))
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    const now = Array.from(timeline().children)[1] as HTMLElement
    await user.click(within(now).getByRole('button', { name: /e\.ts/ }))
    // One second at a time: each poll lands before the diff answers.
    for (let i = 0; i < 20; i++) await act(() => vi.advanceTimersByTimeAsync(1000))
    expect(now.querySelector('.dadd')?.textContent).toBe('+DOS <script>alert(1)</script>')
  })

  it('hidden, nobody asks for the boxes', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const look = (hidden: boolean): Promise<void> => {
      vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden)
      return act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    }
    // Hidden from the start: not even once.
    await look(true)
    const { api } = await boot(building)
    const asked = vi.mocked(api.flowApi.boxes)
    const calls = async (ms: number): Promise<number> => {
      asked.mockClear()
      await act(() => vi.advanceTimersByTimeAsync(ms))
      return asked.mock.calls.length
    }
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(asked).not.toHaveBeenCalled()
    await look(false)
    expect(asked).toHaveBeenCalledTimes(1)
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    expect(await calls(9000)).toBeGreaterThanOrEqual(3)
    await look(true)
    expect(await calls(30_000)).toBe(0)
    // What was shown stays, and what is new is there at once.
    timeline()
    asked.mockResolvedValue({ total: 1, boxes: [{ index: 0, text: 'a new one', state: 'current', files: [] }] })
    await look(false)
    expect(asked).toHaveBeenCalledTimes(1)
    await screen.findByText('a new one')
    // One that has not answered holds the coming back too.
    asked.mockReturnValue(new Promise(() => undefined))
    await act(() => vi.advanceTimersByTimeAsync(3000))
    asked.mockClear()
    await look(true)
    await look(false)
    expect(asked).not.toHaveBeenCalled()
    cleanup()

    const again = await boot(building)
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    cleanup()
    vi.mocked(again.api.flowApi.boxes).mockClear()
    await look(false)
    await act(() => vi.advanceTimersByTimeAsync(9000))
    expect(again.api.flowApi.boxes).not.toHaveBeenCalled()
  })

  it('a diff that could not be read says so and is asked again on a press', async () => {
    const { api, user } = await boot(building, boxes, true)
    await user.click(within(await screen.findByRole('list', { name: 'Casillas del checklist' })).getByRole('button', { name: '✓ 2 casillas hechas' }))
    const rows = Array.from(timeline().children).slice(1) as HTMLElement[]
    const diffs = vi.mocked(api.flowApi.boxDiff)
    // A closed box asks once: nothing else would ask again.
    diffs.mockRejectedValueOnce(new Error('git'))
    await user.click(within(rows[0]!).getByRole('button', { name: /ranges in main/ }))
    await within(rows[0]!).findByText('No he podido leer este diff.')
    within(rows[0]!).getByText('Aquí no puedes ver lo que cambió esta casilla.')
    expect(rows[0]!.querySelector('.diffview')).toBeNull()
    await user.click(within(rows[0]!).getByRole('button', { name: 'Volver a intentar' }))
    await vi.waitFor(() => expect(rows[0]!.querySelector('.dadd')).not.toBeNull())

    // The same in the large view.
    diffs.mockRejectedValueOnce(new Error('git'))
    await user.click(within(rows[0]!).getByRole('button', { name: 'Ampliar' }))
    const big = await screen.findByRole('region', { name: 'Código ampliado' })
    await within(big).findByText('No he podido leer este diff.')
    within(big).getByText('Aquí no puedes ver lo que cambió esta casilla.')
    expect(big.querySelector('.diffview')).toBeNull()
    await user.click(within(big).getByRole('button', { name: 'Volver a intentar' }))
    await vi.waitFor(() => expect(big.querySelector('.dadd')).not.toBeNull())
  })

  it('a diff shows only the answer for the chosen file, asked once more on a press', async () => {
    const { api, user } = await boot(building)
    const diffs = vi.mocked(api.flowApi.boxDiff)
    const held: Array<{ ok: (text: string) => void; fail: (e: Error) => void }> = []
    diffs.mockImplementation((_, index) => (index === 1 ? new Promise((ok, fail) => held.push({ ok, fail })) : Promise.resolve(DIFF)))
    await user.click(within(await screen.findByRole('list', { name: 'Casillas del checklist' })).getByRole('button', { name: '✓ 2 casillas hechas' }))
    const row = timeline().children[2] as HTMLElement
    await user.click(within(row).getByRole('button', { name: /the steps/ }))
    const pre = (): string => row.querySelector('.diffview')!.textContent!.trimEnd()
    const pick = (name: RegExp) => user.click(within(row).getByRole('button', { name }))
    expect([pre(), row.querySelector('.diffview')!.getAttribute('aria-label')]).toEqual(['Cargando…', 'Diff de src/b.ts'])

    // The file left behind answers late: neither its diff nor its failure is drawn.
    await pick(/c\.ts/)
    await act(async () => held[1]!.ok('+C'))
    await act(async () => held[0]!.ok('+B'))
    expect(pre()).toBe('+C')
    await pick(/b\.ts/)
    expect(pre()).toBe('Cargando…')
    await pick(/c\.ts/)
    await act(async () => held[3]!.ok('+C'))
    await act(async () => held[2]!.fail(new Error('late')))
    expect(pre()).toBe('+C')
    expect(within(row).queryByRole('alert')).toBeNull()

    await pick(/b\.ts/)
    await act(async () => held[4]!.ok(''))
    expect(pre()).toBe('Este archivo ya no tiene cambios.')

    // «Volver a intentar» takes the problem away and asks again.
    await pick(/c\.ts/)
    await act(async () => held[5]!.fail(new Error('git')))
    await user.click(within(row).getByRole('button', { name: 'Volver a intentar' }))
    expect(pre()).toBe('Cargando…')
    expect(held).toHaveLength(7)
    // As many times as it takes.
    await act(async () => held[6]!.fail(new Error('git')))
    await user.click(within(row).getByRole('button', { name: 'Volver a intentar' }))
    expect(held).toHaveLength(8)
    await act(async () => held[7]!.ok('+again'))
    expect(pre()).toBe('+again')
  })

  it('the live box keeps its diff through failed polls, and says the last failure when it has none', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { api, user } = await boot(building)
    const diffs = vi.mocked(api.flowApi.boxDiff)
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    const now = timeline().children[1] as HTMLElement
    await vi.waitFor(() => expect(now.querySelector('.dadd')).not.toBeNull())
    const poll = () => act(() => vi.advanceTimersByTimeAsync(3000))

    // The boxes read fails too: the diff is still asked again.
    vi.mocked(api.flowApi.boxes).mockRejectedValue(new Error('git'))
    diffs.mockRejectedValue(new Error('first'))
    const before = diffs.mock.calls.length
    await poll()
    await poll()
    expect(diffs.mock.calls.length).toBeGreaterThanOrEqual(before + 2)
    expect(now.querySelector('.dadd')).not.toBeNull()
    expect(within(now).queryByRole('alert')).toBeNull()

    await user.click(within(now).getByRole('button', { name: /e\.ts/ }))
    expect((await within(now).findByRole('alert')).querySelector('code')!.textContent).toBe('first')
    diffs.mockRejectedValue(new Error('second'))
    await poll()
    await vi.waitFor(() => expect(within(now).getByRole('alert').querySelector('code')!.textContent).toBe('second'))
  })

  it('the large code numbers its lines, and says when there is nothing to show', async () => {
    const { api } = await boot(building, boxes, true)
    let answer!: (text: string) => void
    vi.mocked(api.flowApi.boxDiff).mockImplementation(() => new Promise((ok) => (answer = ok)))
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    act(() => api.menu({ kind: 'bigCode' }))
    const big = await screen.findByRole('region', { name: 'Código ampliado' })
    const pre = () => big.querySelector('.diffview')!
    const gutter = () => big.querySelector('.gutter')!.textContent
    expect([pre().textContent, pre().getAttribute('aria-label')]).toEqual(['Cargando…', 'Diff de src/d.ts'])
    await act(async () => answer(DIFF))
    expect(gutter()).toBe('1\n2\n3\n4\n5\n6\n7')
    expect(within(big).queryByRole('alert')).toBeNull()
    act(() => api.menu({ kind: 'bigCode' }))
    act(() => api.menu({ kind: 'bigCode' }))
    await act(async () => answer(''))
    expect(screen.getByRole('region', { name: 'Código ampliado' }).querySelector('.diffview')!.textContent).toBe('Este archivo ya no tiene cambios.')
    cleanup()

    // A box with no files asks for no diff, small or large.
    const none = await boot(building, { total: 1, boxes: [{ index: 0, text: 'docs only', state: 'current', files: [] }] }, true)
    await screen.findByText('Sin cambios de código.')
    act(() => none.api.menu({ kind: 'bigCode' }))
    const empty = (await screen.findByRole('region', { name: 'Código ampliado' })).querySelector('.diffview')!
    expect([empty.textContent, empty.getAttribute('aria-label')]).toEqual(['Sin cambios de código.', 'Diff de '])
    expect(none.api.flowApi.boxDiff).not.toHaveBeenCalled()
  })

  it('the code can be seen large in the centre', async () => {
    const { api, user } = await boot(building, boxes, true)
    // The checklist arrives after the first flow read: wait for it instead of racing it.
    await user.click(within(await screen.findByRole('list', { name: 'Casillas del checklist' })).getByRole('button', { name: '✓ 2 casillas hechas' }))
    const rows = Array.from(timeline().children).slice(1) as HTMLElement[]
    const host = document.querySelector('.xterm-host')!
    expect(host.closest('[hidden]')).toBeNull()

    // «⤢ Ampliar» above the live box's code puts it in the centre, in place of the terminal.
    await user.click(within(rows[2]!).getByRole('button', { name: 'Ampliar' }))
    const big = await screen.findByRole('region', { name: 'Código ampliado' })
    expect(big.closest('main')).toBe(document.querySelector('.col.center'))
    // The terminal stays mounted (the same node), only hidden.
    expect(document.querySelector('.xterm-host')).toBe(host)
    expect(host.closest('[hidden]')).not.toBeNull()
    // The box's files and the chosen file's diff, as text; the panel keeps its timeline.
    expect(within(big).getByRole('button', { name: /d\.ts/ })).toBeTruthy()
    await vi.waitFor(() => expect(big.querySelector('.dadd')?.textContent).toBe('+DOS <script>alert(1)</script>'))
    expect(big.querySelector('script')).toBeNull()
    expect(api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 2, 'src/d.ts')
    await user.click(within(big).getByRole('button', { name: /e\.ts/ }))
    expect(api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 2, 'src/e.ts')
    expect(timeline()).toBeTruthy()

    // «Volver a la terminal ⌘⇧E» brings it back, with its focus.
    await user.click(within(big).getByRole('button', { name: 'Volver a la terminal ⌘⇧E' }))
    expect(screen.queryByRole('region', { name: 'Código ampliado' })).toBeNull()
    expect(host.closest('[hidden]')).toBeNull()
    expect(document.activeElement).toBe(host.querySelector('textarea'))

    // A closed box too, on the file that was chosen in the panel.
    await user.click(within(rows[1]!).getByRole('button', { name: /the steps/ }))
    await user.click(within(rows[1]!).getByRole('button', { name: /c\.ts/ }))
    await user.click(within(rows[1]!).getByRole('button', { name: 'Ampliar' }))
    const again = await screen.findByRole('region', { name: 'Código ampliado' })
    expect(within(again).getByRole('heading', { name: 'the steps' })).toBeTruthy()
    await vi.waitFor(() => expect(api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 1, 'src/c.ts'))
  })

  it('the large code opens and closes from the menu and the keyboard', async () => {
    // Trabajo → Ampliar código, ⌘⇧E, enabled only where the window says so; ⌘D and ⌘⇧D do nothing (W196).
    const sent: unknown[] = []
    const work = (bigAvailable?: boolean) =>
      menuTemplate({ selected: 'aaaaaaa1', count: 1, nextEnabled: false, focusOn: false, focusAvailable: true, overviewAvailable: true, bigAvailable, send: (a) => sent.push(a) }).find((m) => m.label === 'Trabajo')!
        .submenu as Array<{ label?: string; accelerator?: string; enabled?: boolean; click?: () => void }>
    const item = (on?: boolean) => work(on).find((i) => i.label === 'Ampliar código')!
    expect(item(true).accelerator).toBe('CmdOrCtrl+Shift+E')
    expect([item(true).enabled, item(false).enabled, item().enabled]).toEqual([true, false, false])
    item(true).click!()
    expect(sent).toEqual([{ kind: 'bigCode' }])
    expect(work().filter((i) => i.accelerator === 'CmdOrCtrl+D' || i.accelerator === 'CmdOrCtrl+Shift+D')).toEqual([])

    const api = mockApi({ workspaces: [workspace('aaaaaaa1', 'PF-1', true)], states: { aaaaaaa1: 'working' }, flow: building, boxes, boxDiff: DIFF })
    const user = userEvent.setup()
    render(createElement(App))
    // Nothing selected: unavailable, and the shortcut does nothing.
    await vi.waitFor(() => expect(api.menuApi.setBig).toHaveBeenLastCalledWith(false))
    act(() => api.menu({ kind: 'bigCode' }))
    expect(screen.queryByRole('region', { name: 'Código ampliado' })).toBeNull()
    await user.click(await screen.findByRole('button', { name: /^PF-1/ }))
    await vi.waitFor(() => expect(api.menuApi.setBig).toHaveBeenLastCalledWith(true))
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    const host = document.querySelector('.xterm-host')!
    const large = () => screen.queryByRole('region', { name: 'Código ampliado' })

    // The shortcut opens the current box's code, and pressed again closes it.
    act(() => api.menu({ kind: 'bigCode' }))
    expect(await screen.findByRole('region', { name: 'Código ampliado' })).toBeTruthy()
    await vi.waitFor(() => expect(api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 2, 'src/d.ts'))
    act(() => api.menu({ kind: 'bigCode' }))
    expect(large()).toBeNull()
    expect(document.activeElement).toBe(host.querySelector('textarea'))

    // Escape closes it and never reaches the terminal's side of the page; with it closed, Escape passes as usual.
    const seen = vi.fn()
    document.addEventListener('keydown', seen)
    act(() => api.menu({ kind: 'bigCode' }))
    await screen.findByRole('region', { name: 'Código ampliado' })
    await user.keyboard('{Escape}')
    expect(large()).toBeNull()
    expect(seen).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(host.querySelector('textarea'))
    await user.keyboard('{Escape}')
    expect(seen).toHaveBeenCalled()
    document.removeEventListener('keydown', seen)

    // «Todos» and other screens make it unavailable and close it.
    act(() => api.menu({ kind: 'bigCode' }))
    await screen.findByRole('region', { name: 'Código ampliado' })
    await user.click(screen.getByRole('button', { name: 'Todos' }))
    expect(large()).toBeNull()
    await vi.waitFor(() => expect(api.menuApi.setBig).toHaveBeenLastCalledWith(false))
    await user.click(screen.getByRole('button', { name: 'Uno' }))
    await vi.waitFor(() => expect(api.menuApi.setBig).toHaveBeenLastCalledWith(true))
    await user.click(within(screen.getByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: /Ajustes/ }))
    await vi.waitFor(() => expect(api.menuApi.setBig).toHaveBeenLastCalledWith(false))
    cleanup()

    // No boxes, nothing to enlarge.
    const none = await boot({ stage: 'plan', change: 'add-x', others: [] }, { boxes: [], total: 0 }, true)
    act(() => none.api.menu({ kind: 'bigCode' }))
    expect(screen.queryByRole('region', { name: 'Código ampliado' })).toBeNull()
    cleanup()

    // No current box: the last closed one, neither the first nor a pending one after it.
    const third = { index: 2, text: 'third', state: 'closed' as const, commit: 'c7d8e9f', files: [file('src/y.ts', 1, 0)] }
    const pending = { index: 3, text: 'later', state: 'pending' as const, files: [file('src/z.ts', 1, 0)] }
    const closed = await boot(building, { boxes: [...boxes.boxes.slice(0, 2), third, pending], total: 8 }, true)
    await vi.waitFor(() => expect(closed.api.menuApi.setBig).toHaveBeenLastCalledWith(true))
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    act(() => closed.api.menu({ kind: 'bigCode' }))
    await screen.findByRole('region', { name: 'Código ampliado' })
    await vi.waitFor(() => expect(closed.api.flowApi.boxDiff).toHaveBeenLastCalledWith('aaaaaaa1', 2, 'src/y.ts'))
  })
})

describe('what the current box closes', () => {
  const withCloses = (closes?: FlowBox['closes']): FlowBoxes => ({
    total: 1,
    boxes: [
      { index: 0, text: 'done', state: 'closed', commit: 'a1b2c3d' },
      { index: 1, text: 'the line', state: 'current', ...(closes ? { closes } : {}) },
      pending(2, 'later')
    ]
  })

  it('the current box says what it closes', async () => {
    const { user } = await boot(building, withCloses([{ id: 'W640', text: 'When x, the app shall y.' }, { id: 'W641', text: 'Second one.' }, { id: 'W9' }]))
    const line = await screen.findByText(/^Cierra/)
    expect(line.textContent).toBe('Cierra W640, W641, W9')
    const first = within(line).getByRole('button', { name: 'W640' })
    expect(first.getAttribute('title')).toBe('When x, the app shall y.')
    // An id nothing defines is plain text.
    expect(within(line).queryByRole('button', { name: 'W9' })).toBeNull()
    expect(screen.queryByText('When x, the app shall y.', { selector: 'p' })).toBeNull()
    await user.click(first)
    expect(screen.getByText('When x, the app shall y.', { selector: 'p' })).toBeTruthy()
    // Another id replaces the note; the same id hides it.
    await user.click(within(line).getByRole('button', { name: 'W641' }))
    expect(screen.queryByText('When x, the app shall y.', { selector: 'p' })).toBeNull()
    expect(screen.getByText('Second one.', { selector: 'p' })).toBeTruthy()
    await user.click(within(line).getByRole('button', { name: 'W641' }))
    expect(screen.queryByText('Second one.', { selector: 'p' })).toBeNull()
  })

  it('a box without Closes draws nothing extra', async () => {
    await boot(building, withCloses())
    await screen.findByRole('list', { name: 'Casillas del checklist' })
    expect(screen.queryByText(/^Cierra/)).toBeNull()
    cleanup()
    // Closed and pending boxes never draw it, even if main sent ids.
    const odd = withCloses([{ id: 'W1', text: 't' }])
    odd.boxes[0] = { ...odd.boxes[0]!, closes: [{ id: 'W2', text: 'x' }] }
    odd.boxes[2] = { ...odd.boxes[2]!, closes: [{ id: 'W3', text: 'y' }] }
    await boot(building, odd)
    await screen.findByText(/^Cierra/)
    expect(screen.getAllByText(/^Cierra/)).toHaveLength(1)
  })
})
