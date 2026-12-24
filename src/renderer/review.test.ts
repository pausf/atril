// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkReview } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', () => ({ Terminal: ({ id }: { id: string }) => createElement('div', { 'data-testid': 'term' }, id) }))

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const A = 'aaaaaaa1'
const B = 'aaaaaaa2'
const HEAD = 'a'.repeat(40)
const works = [workspace(A, 'PF-1', true), workspace(B, 'PF-2', true)]
const DOC = `# add-x

- Q: where? → A: the list (assumed)

## Review findings
- fixed: the date was off by one
- accepted: a slow first load
`
const review = (over: Partial<WorkReview> = {}): WorkReview => ({
  change: 'add-x',
  landed: false,
  head: HEAD,
  dirty: 0,
  points: [
    { text: 'the list shows holidays', closed: true, proof: { evidence: 'a.test.ts red then green', mutation: '90% (9/10)' }, criteria: [{ id: 'W1', text: 'It shall show holidays.', tests: ['src/a.test.ts holidays'] }] },
    { text: 'it is sorted', closed: true, criteria: [] },
    { text: 'the last part', closed: false, criteria: [] }
  ],
  loose: [],
  doc: DOC,
  ...over
})
type Options = NonNullable<Parameters<typeof mockApi>[0]>
type User = ReturnType<typeof userEvent.setup>
const pick = async (user: User, branch: string): Promise<void> => {
  await waitFor(() => expect([...document.querySelectorAll('.ws-branch')].some((b) => b.textContent === branch)).toBe(true))
  await user.click([...document.querySelectorAll('.ws-branch')].find((b) => b.textContent === branch)!.closest('button')!)
}
const card = (): HTMLElement | null => document.querySelector('main.center .review')
const settle = (): Promise<void> => act(async () => void (await new Promise((r) => setTimeout(r, 20))))
const boot = async (o: Options = {}) => {
  const user = userEvent.setup()
  const api = mockApi({ workspaces: works, states: { [A]: 'done', [B]: 'working' }, reviews: { [A]: review() }, ...o })
  render(createElement(App))
  await pick(user, 'PF-1')
  return { user, api }
}
const shown = async (): Promise<HTMLElement> => {
  await waitFor(() => expect(card()).not.toBeNull())
  return card()!
}

describe('finished work to review', () => {
  it('a finished work shows each part with its proof', async () => {
    const { user } = await boot({ reviews: { [A]: review({ dirty: 2, loose: [{ id: 'W3', text: 'Nobody closes it.', tests: [] }, { id: 'W4', text: 'Nor this.', tests: [] }] }) } })
    const c = await shown()
    expect(c.getAttribute('aria-label')).toBe('Por revisar')
    expect(c.previousElementSibling?.className).toContain('wnotes')
    expect(within(c).getByText('1 de 3 partes con prueba')).toBeTruthy()
    expect(within(c).getByText('2 archivos sin commit')).toBeTruthy()
    const rows = [...c.querySelectorAll<HTMLDetailsElement>('.review-points > li > details')]
    expect(rows.map((r) => r.querySelector('summary')!.textContent)).toEqual([
      'the list shows holidaysPrueba: a.test.ts red then green',
      'it is sortedHecha, sin prueba',
      'the last partSin terminar',
      'Sin casilla que lo cierreW3, W4'
    ])
    expect(rows.map((r) => r.parentElement!.className)).toEqual(['', 'bare', 'bare', 'bare'])
    expect(c.querySelector('b')!.textContent).toBe('Por revisar')
    expect(rows[0]!.open).toBe(false)
    await user.click(rows[0]!.querySelector('summary')!)
    expect(rows[0]!.open).toBe(true)
    expect(within(rows[0]!).getByText('Mutación: 90% (9/10)')).toBeTruthy()
    expect(within(rows[0]!).getByText('W1')).toBeTruthy()
    expect(within(rows[0]!).getByText('It shall show holidays.')).toBeTruthy()
    expect(within(rows[0]!).getByText('src/a.test.ts holidays')).toBeTruthy()
    expect(within(rows[3]!).getByText('Nobody closes it.')).toBeTruthy()
  })

  it('one file is said in the singular, none is not said', async () => {
    await boot({ reviews: { [A]: review({ dirty: 1 }) } })
    expect(within(await shown()).getByText('1 archivo sin commit')).toBeTruthy()
    cleanup()
    await boot()
    expect((await shown()).textContent).not.toContain('sin commit')
  })

  it('a landed work also shows the findings and the assumed decisions', async () => {
    await boot({ reviews: { [A]: review({ landed: true }) } })
    const c = await shown()
    const extra = [...c.querySelectorAll<HTMLDetailsElement>('.review-more')]
    expect(extra.map((d) => [d.querySelector('summary')!.textContent, d.open])).toEqual([
      ['Lo que vio el revisor (2)', false],
      ['Decisiones que tomó solo (1)', false]
    ])
    expect([...extra[0]!.querySelectorAll('li')].map((l) => l.textContent)).toEqual(['arreglado the date was off by one', 'aceptado a slow first load'])
    expect(extra[0]!.querySelector('li span')!.className).toBe('ff-state ff-fixed')
    expect(extra[1]!.querySelector('li')!.textContent).toBe('where? → the list')
    cleanup()
    await boot()
    expect((await shown()).querySelector('.review-more')).toBeNull()
    cleanup()
    await boot({ reviews: { [A]: review({ landed: true, doc: '# x' }) } })
    expect((await shown()).querySelector('.review-more')).toBeNull()
  })

  it('a waiting work keeps it folded and other states have no card', async () => {
    // Halfway through the build a question is not finished work.
    await boot({ states: { [A]: 'needs-you' } })
    await settle()
    expect(card()).toBeNull()
    cleanup()
    const closed = review({ dirty: 2, points: review().points.map((p) => ({ ...p, closed: true })) })
    const { user, api } = await boot({ states: { [A]: 'needs-you', [B]: 'working' }, reviews: { [A]: closed, [B]: closed } })
    const c = await shown()
    expect(within(c).getByText('1 de 3 partes con prueba')).toBeTruthy()
    expect(c.querySelector('.review-points')).toBeNull()
    expect(c.textContent).not.toContain('sin commit')
    const more = within(c).getByRole('button', { name: 'Ver las partes' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    await user.click(more)
    expect(c.querySelectorAll('.review-points > li')).toHaveLength(3)
    expect(c.textContent).toContain('2 archivos sin commit')
    expect(within(c).queryByRole('button', { name: 'Aceptar' })).toBeNull()
    expect(within(c).queryByRole('button', { name: 'Devolver…' })).toBeNull()
    act(() => api.pushState(A, 'working'))
    await waitFor(() => expect(card()).toBeNull())
    act(() => api.pushState(A, 'done'))
    await shown()
    await pick(user, 'PF-2')
    await settle()
    expect(card()).toBeNull()
    cleanup()
    await boot({ workspaces: [{ ...works[0]!, merged: true }, works[1]!] })
    await settle()
    expect(card()).toBeNull()
    cleanup()
    await boot({ reviews: {} })
    await settle()
    expect(card()).toBeNull()
  })

  it('accepting puts the card away until another commit', async () => {
    const stored = { tutorialSeen: true, theme: 'auto' as const, folded: {} }
    const { user, api } = await boot({ ui: stored })
    await user.click(within(await shown()).getByRole('button', { name: 'Aceptar' }))
    expect(card()).toBeNull()
    expect(api.ui.set).toHaveBeenLastCalledWith({ reviewed: { [A]: HEAD } })
    // Same commit: still away. Another one: back.
    act(() => api.pushState(A, 'working'))
    act(() => api.pushState(A, 'done'))
    await settle()
    expect(card()).toBeNull()
    vi.mocked(api.flowApi.review).mockResolvedValue(review({ head: 'b'.repeat(40) }))
    act(() => api.pushState(A, 'working'))
    act(() => api.pushState(A, 'done'))
    await shown()
    cleanup()
    // After a restart the stored commit counts.
    await boot({ ui: { reviewed: { [A]: HEAD } } })
    await settle()
    expect(card()).toBeNull()
  })

  it('accepting a second work leaves the first accepted', async () => {
    const landed = { stage: 'aterrizado' as const, change: 'x', others: [] }
    const { user } = await boot({ states: { [A]: 'done', [B]: 'done' }, reviews: { [A]: review(), [B]: review() }, flows: { [A]: landed, [B]: landed } })
    const accept = async (): Promise<void> => user.click(within(await shown()).getByRole('button', { name: 'Aceptar' }))
    await waitFor(() => expect(document.querySelectorAll('.ws-row .mark.unseen')).toHaveLength(2))
    await accept()
    await pick(user, 'PF-2')
    await accept()
    expect(document.querySelectorAll('.ws-row .mark.unseen')).toHaveLength(0)
    await pick(user, 'PF-1')
    await settle()
    expect(card()).toBeNull()
  })

  it('sending it back tells the agent what is missing', async () => {
    const { user, api } = await boot()
    const c = await shown()
    const back = (): HTMLElement => within(c).getByRole('button', { name: 'Devolver…' })
    await user.click(back())
    const box = (): HTMLTextAreaElement => within(c).getByRole('textbox', { name: 'Qué falta' })
    expect(box().value).toBe('Falta la prueba de: «it is sorted», «the last part».')
    expect(fireEvent.keyDown(box(), { key: 'a' })).toBe(true)
    expect(within(c).queryByRole('status')).toBeNull()
    expect(fireEvent.keyDown(box(), { key: 'Escape' })).toBe(false)
    expect(within(c).queryByRole('textbox')).toBeNull()
    expect(document.activeElement).toBe(back())
    await user.click(back())
    await user.click(within(c).getByRole('button', { name: 'Cancelar' }))
    expect(within(c).queryByRole('textbox')).toBeNull()
    expect(vi.mocked(api.statusApi.compose)).not.toHaveBeenCalled()

    await user.click(back())
    const send = (): HTMLButtonElement => within(c).getByRole('button', { name: 'Enviar' })
    await user.clear(box())
    expect(send().disabled).toBe(true)
    await user.type(box(), '  ')
    expect(send().disabled).toBe(true)
    await user.clear(box())
    await user.type(box(), 'Ordena por fecha. ')
    vi.mocked(api.statusApi.compose).mockResolvedValueOnce({ error: 'No he podido escribir.' })
    await user.click(send())
    await waitFor(() => expect(within(c).getByRole('alert').textContent).toContain('El trabajo sigue como estaba.'))
    expect(box().value).toBe('Ordena por fecha. ')
    vi.mocked(api.statusApi.compose).mockRejectedValueOnce(new Error("Error invoking remote method 'x': Error: roto"))
    await user.click(within(c).getByRole('button', { name: 'Volver a intentar' }))
    await waitFor(() => expect(within(c).getByRole('alert').textContent).toContain('roto'))

    // A retry with the box emptied, or while one is out, sends nothing more.
    const said = box().value
    await user.clear(box())
    vi.mocked(api.statusApi.compose).mockClear()
    await user.click(within(c).getByRole('button', { name: 'Volver a intentar' }))
    expect(api.statusApi.compose).not.toHaveBeenCalled()
    await user.type(box(), said)

    let answer: (r: { ok: true }) => void = () => undefined
    vi.mocked(api.statusApi.compose).mockClear()
    vi.mocked(api.statusApi.compose).mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await user.click(send())
    expect(send().disabled).toBe(true)
    await user.click(send())
    expect(fireEvent.submit(c.querySelector('form')!)).toBe(false)
    await act(async () => answer({ ok: true }))
    expect(vi.mocked(api.statusApi.compose).mock.calls).toEqual([[A, 'Te devuelvo el trabajo. Ordena por fecha.']])
    expect(within(c).queryByRole('textbox')).toBeNull()
    expect(within(c).getByRole('status').textContent).toBe('Enviado al agente')
    cleanup()
    // Every part proved: nothing to start from.
    const full = review()
    const second = await boot({ reviews: { [A]: { ...full, points: [full.points[0]!] } } })
    await second.user.click(within(await shown()).getByRole('button', { name: 'Devolver…' }))
    expect((within(card()!).getByRole('textbox', { name: 'Qué falta' }) as HTMLTextAreaElement).value).toBe('')
  })

  it('a stopped agent is reopened from the card, and a send that ends after it left does no harm', async () => {
    const { user, api } = await boot()
    const c = await shown()
    await user.click(within(c).getByRole('button', { name: 'Devolver…' }))
    vi.mocked(api.statusApi.compose).mockResolvedValueOnce({ error: 'El agente está parado.', fix: 'reopen' })
    await user.click(within(c).getByRole('button', { name: 'Enviar' }))
    await user.click(await within(c).findByRole('button', { name: 'Volver a abrir' }))
    await waitFor(() => expect(within(c).queryByRole('alert')).toBeNull())
    let answer: (r: { ok: true }) => void = () => undefined
    vi.mocked(api.statusApi.compose).mockImplementationOnce(() => new Promise((r) => (answer = r)))
    await user.click(within(c).getByRole('button', { name: 'Enviar' }))
    act(() => api.pushState(A, 'working'))
    await waitFor(() => expect(card()).toBeNull())
    await act(async () => answer({ ok: true }))
  })

  it('an older answer never replaces a newer one', async () => {
    const answers: ((r: WorkReview) => void)[] = []
    const { api } = await boot({ reviews: {} })
    await settle()
    vi.mocked(api.flowApi.review).mockImplementation(() => new Promise((r) => answers.push(r)))
    act(() => api.pushFlow(A, { stage: 'aterrizado', others: [] }))
    act(() => api.pushFlow(A, { stage: 'aterrizado', others: ['x'] }))
    await waitFor(() => expect(answers).toHaveLength(2))
    await act(async () => answers[1]!(review()))
    await act(async () => answers[0]!(review({ points: [] })))
    expect(within(card()!).getByText('1 de 3 partes con prueba')).toBeTruthy()
  })

  it('a change of the flow reads the work again', async () => {
    const { api } = await boot()
    await shown()
    vi.mocked(api.flowApi.review).mockResolvedValue(review({ points: [review().points[0]!] }))
    act(() => api.pushFlow(A, { stage: 'aterrizado', others: [] }))
    await waitFor(() => expect(within(card()!).getByText('1 de 1 partes con prueba')).toBeTruthy())
  })

  it('a late answer for another work is dropped', async () => {
    let late: (r: WorkReview) => void = () => undefined
    const { user, api } = await boot({ states: { [A]: 'done', [B]: 'done' }, reviews: {} })
    await settle()
    vi.mocked(api.flowApi.review).mockImplementation((id: string) => (id === A ? new Promise((r) => (late = r)) : Promise.resolve(null)))
    act(() => api.pushState(A, 'working'))
    act(() => api.pushState(A, 'done'))
    await pick(user, 'PF-2')
    await act(async () => late(review()))
    expect(card()).toBeNull()
  })

  it('the card leaves the terminal its room', () => {
    const css = readFileSync(join(process.cwd(), 'src/renderer/styles.css'), 'utf8')
    const rules = [...css.matchAll(/^(\.review[^{]*)\{([^}]*)\}/gm)]
    const own = rules.find((r) => r[1]!.trim() === '.review')![2]!
    for (const d of ['max-height: 45vh', 'overflow-y: auto', 'flex-shrink: 1', 'min-height: 64px']) expect(own).toContain(d)
    // The terminal's 180 px and its header come first; the «away» card gives way while both show.
    expect(css).toMatch(/^\.review ~ \.panes \{\s*min-height: 216px;\s*\}/m)
    expect(css).toMatch(/^\.away:has\(~ \.review\) \{\s*max-height: 15vh;\s*\}/m)
    expect(css).toMatch(/@media \(max-height: 760px\) \{\s*\.away:has\(~ \.review\),\s*\.review\.waiting \{\s*display: none;/)
    expect(css).toMatch(/^\.review\.waiting ~ \.panes \{\s*min-height: 286px;\s*\}/m)
    expect(css).toMatch(/^\.away:has\(~ \.review\.waiting\) \{\s*display: none;\s*\}/m)
    expect(rules.find((r) => r[1]!.trim() === '.review-proof')![2]).toMatch(/-webkit-line-clamp: 2;\s*overflow: hidden/)
    for (const [, sel, body] of rules) expect(body, sel).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
  })
})
