// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Tune, UiState, WorkspaceView } from '../preload/api'
import { App } from './App'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

vi.mock('./components/Terminal', async () => {
  const { createElement: h } = await import('react')
  return { Terminal: () => h('div') }
})

beforeEach(() => mockSystemTheme(false, true))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

type Answer = { ok: true } | { error: string }
async function open(more: Partial<WorkspaceView> = {}, tune?: (id: string, c: Tune) => Answer, others: WorkspaceView[] = []) {
  cleanup()
  const user = userEvent.setup(vi.isFakeTimers() ? { advanceTimers: vi.advanceTimersByTime.bind(vi) } : {})
  const works = [{ ...workspace('aaaaaaa1', 'PF-1'), ...more }, ...others]
  mockApi({ workspaces: works, repos: [{ id: 'web', path: '/r', mode: 'worktree', reason: '', health: 'ok' }], states: { aaaaaaa1: 'done' }, ...(tune && { tune }) })
  render(createElement(App))
  await user.click(await screen.findByText('PF-1', { selector: '.ws-branch' }))
  return { user, works, asked: vi.mocked(window.atril.workspaces.tune) }
}
const chip = (): HTMLElement => screen.getByRole('button', { name: /^Modelo y esfuerzo/ })
const card = (): HTMLElement | null => screen.queryByRole('dialog', { name: 'Modelo y esfuerzo' })
const bar = (): HTMLInputElement => screen.getByRole('slider', { name: 'Esfuerzo' })
const lit = (): number => card()!.querySelectorAll('.eff-bars .on').length
const move = (to: number): void => void fireEvent.change(bar(), { target: { value: String(to) } })

describe('the effort', () => {
  it('the box names the model and the effort and opens the card', async () => {
    const { user } = await open()
    expect(chip().getAttribute('aria-label')).toBe('Modelo y esfuerzo: Modelo por defecto, Por defecto')
    expect(chip().textContent).toBe('Por defecto')
    expect(chip().querySelectorAll('.on').length).toBe(0)
    await user.click(chip())
    expect(chip().getAttribute('aria-expanded')).toBe('true')
    expect(chip().title).toBe('Modelo y esfuerzo')
    expect(document.activeElement).toBe(bar())
    // One stop of the keyboard per control: the bar has its own keys, and a press on the card's text lands in the card.
    expect(card()!.tabIndex).toBe(-1)
    expect(within(card()!).getAllByRole('button').map((b) => b.tabIndex)).toEqual([-1, -1, -1, -1, -1, -1])
    expect(within(card()!).queryByRole('combobox')).toBeNull()
    expect(chip().querySelectorAll('i').length).toBe(6)
    const model = within(screen.getByRole('radiogroup', { name: 'Modelo' }))
    expect(model.getAllByRole('radio').map((r) => r.closest('label')!.textContent)).toEqual(['Modelo por defecto', 'Haiku', 'Sonnet', 'Opus'])
    expect((model.getByRole('radio', { checked: true }) as HTMLInputElement).closest('label')!.textContent).toBe('Modelo por defecto')
    const keep = within(screen.getByRole('radiogroup', { name: 'Dejarlo así en' }))
    expect(keep.getAllByRole('radio').map((r) => [r.closest('label')!.textContent, (r as HTMLInputElement).checked])).toEqual([['Esta tarea', true], ['Todas', false]])
    expect(card()!.querySelector('.eff-keep span')!.textContent).toBe('Dejarlo así en')
    // Words, never figures; the share only where it counts.
    expect(card()!.textContent).not.toMatch(/\d/)
    move(5)
    expect(within(card()!).getAllByRole('option').map((o) => o.textContent)).toEqual(['10 % de tu semana', '20 % de tu semana', '40 % de tu semana', '100 % de tu semana'])
    expect((within(card()!).getByRole('combobox') as HTMLSelectElement).value).toBe('20')
    expect(card()!.querySelector('.eff-share')!.textContent).toMatch(/^Para si te necesita o al gastar el 10 %/)

    // Three ways out; the two of the keyboard leave the focus on the button.
    await user.keyboard('{Escape}')
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(chip())
    await user.click(chip())
    await user.click(chip())
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(chip())
    await user.click(chip())
    await user.click(screen.getByRole('textbox', { name: 'Escribe al agente' }))
    expect(card()).toBeNull()

    await open({ model: 'opus', effort: 'xhigh', tuning: true })
    expect(chip().getAttribute('aria-label')).toBe('Modelo y esfuerzo: Opus, Extra, desde su próximo turno')
    expect(chip().textContent).toBe('Opus · Extradesde su próximo turno')
    expect(chip().querySelectorAll('.on').length).toBe(4)
    await open({ model: 'opus' })
    expect(chip().textContent).toBe('Opus')
    await open({ effort: 'default' })
    expect(chip().getAttribute('aria-label')).toBe('Modelo y esfuerzo: Modelo por defecto, Por defecto')
    const p = await open({ effort: 'max', permanent: 40 })
    expect(chip().textContent).toBe('Permanente')
    await p.user.click(chip())
    expect((within(card()!).getByRole('combobox') as HTMLSelectElement).value).toBe('40')
    await open({ mode: 'review' })
    expect(screen.queryByRole('button', { name: /^Modelo y esfuerzo/ })).toBeNull()
  })

  it('the bar moves by its labels and its keys', async () => {
    const { user } = await open()
    await user.click(chip())
    expect([bar().min, bar().max, bar().step, bar().value]).toEqual(['0', '5', '1', '1'])
    expect(bar().getAttribute('aria-valuetext')).toBe('Por defecto')
    expect(lit()).toBe(0)
    expect(card()!.querySelectorAll('.eff-stops .on').length).toBe(0)
    expect(card()!.querySelector('p')!.textContent).toBe('El que tenga tu Claude Code. Mueve la barra para elegir otro.')
    const about: (string | null)[] = []
    expect(card()!.querySelectorAll('.eff-bars i').length).toBe(49)
    const said: (string | null)[] = []
    for (const n of ['Bajo', 'Medio', 'Alto', 'Extra', 'Máximo', 'Permanente']) {
      await user.click(within(card()!).getByRole('button', { name: n }))
      said.push(bar().getAttribute('aria-valuetext'))
      about.push(card()!.querySelector('p')!.textContent)
      expect([...card()!.querySelectorAll('.eff-stops .on')].map((b) => b.textContent)).toEqual([n])
      expect(!!within(card()!).queryByRole('combobox')).toBe(n === 'Permanente')
      expect(card()!.querySelector('.eff-head b')!.textContent).toBe(n)
    }
    expect(about).toEqual(['Va directo. Para cambios pequeños y claros.', 'Piensa lo justo. Para el día a día.', 'Lo piensa antes de tocar. Para lo que tiene miga.', 'Le da varias vueltas y se revisa. Para lo difícil.', 'Piensa todo lo que haga falta. Para lo que se resiste.', 'Sigue hacia adelante y no para hasta terminarlo todo.'])
    expect(said).toEqual(['Bajo. Gasta poco', 'Medio. Gasta lo normal', 'Alto. Gasta algo más', 'Extra. Gasta bastante', 'Máximo. Gasta mucho y tarda más', 'Permanente. Gasta lo que haga falta'])
    expect(card()!.className).toBe('eff-card set most forever')
    expect(lit()).toBe(49)
    move(4)
    expect(card()!.className).toBe('eff-card set most')
    move(2)
    expect(card()!.className).toBe('eff-card set')
    expect(lit()).toBe(20)
    expect(card()!.style.getPropertyValue('--x')).toBe('0.4')
    expect(card()!.querySelector('p')!.textContent).toBe('Lo piensa antes de tocar. Para lo que tiene miga.')
  })

  it('the bars stay still under reduce motion', () => {
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    const calm = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '')
    expect(css).toMatch(/\.eff-bars i\.on \{\s*animation: eff-sing/)
    expect(calm).not.toMatch(/animation: eff-sing/)
    expect(calm.match(/\.eff[^{]*\{[^}]*transition/g)).toBeNull()
  })

  it('the choice is asked once, when the card closes', async () => {
    let answer: Answer = { ok: true }
    const { user, works, asked } = await open({ model: 'opus', effort: 'high' }, () => answer)
    const list = vi.spyOn(window.atril.workspaces, 'list')
    await user.click(chip())
    move(4)
    move(2)
    await user.keyboard('{Escape}')
    expect(asked).not.toHaveBeenCalled()

    await user.click(chip())
    move(0)
    await user.click(screen.getByRole('radio', { name: 'Haiku' }))
    expect(asked).not.toHaveBeenCalled()
    list.mockClear()
    works[0] = { ...works[0]!, model: 'haiku', effort: 'low', tuning: true }
    await user.click(screen.getByRole('textbox', { name: 'Escribe al agente' }))
    expect(asked.mock.calls).toEqual([['aaaaaaa1', { model: 'haiku', effort: 'low' }]])
    await waitFor(() => expect(list).toHaveBeenCalled())

    // Only how far it goes, and only for how many.
    const p = await open({ effort: 'max', permanent: 20 }, () => answer)
    await p.user.click(chip())
    await p.user.selectOptions(within(card()!).getByRole('combobox'), '40')
    await p.user.keyboard('{Escape}')
    await p.user.click(chip())
    await p.user.click(screen.getByRole('radio', { name: 'Todas' }))
    await p.user.click(chip())
    expect(p.asked.mock.calls.map((c) => c[1])).toEqual([{ model: 'default', effort: 'max', permanent: 40 }, { model: 'default', effort: 'max', permanent: 20, all: true }])

    // Refused, and once more; Enter in the card never sends the message.
    answer = { error: 'Ese trabajo ya no existe' }
    const bad = await open({}, () => answer)
    await bad.user.click(chip())
    move(3)
    await bad.user.keyboard('{Enter}')
    expect(card()).toBeNull()
    expect(document.activeElement).toBe(chip())
    expect(window.atril.status.compose).not.toHaveBeenCalled()
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Ese trabajo ya no existe')
    expect(alert.textContent).toContain('Sigue con el modelo y el esfuerzo que tenía.')
    expect(alert.querySelector('details')).toBeNull()
    answer = { ok: true }
    await bad.user.click(within(alert).getByRole('button', { name: 'Volver a intentar' }))
    expect(bad.asked).toHaveBeenCalledTimes(2)
    expect(bad.asked.mock.calls[1]).toEqual(['aaaaaaa1', { model: 'default', effort: 'xhigh' }])
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull())
    bad.asked.mockRejectedValue(new Error('gone'))
    await bad.user.click(chip())
    move(0)
    await bad.user.keyboard('{Escape}')
    expect((await screen.findByRole('alert')).textContent).toContain('No he podido cambiar el modelo y el esfuerzo.')
    expect(screen.getByRole('alert').querySelector('code')!.textContent).toBe('gone')
    await bad.user.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Cerrar aviso' }))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('an exact version is chosen under its family', async () => {
    const { user, asked } = await open({ model: 'claude-opus-5-5' }, () => ({ ok: true }))
    expect(chip().textContent).toBe('Opus 5.5')
    await user.click(chip())
    const of = (name: string): (string | boolean)[][] => within(screen.getByRole('radiogroup', { name })).getAllByRole('radio').map((r) => [r.closest('label')!.textContent!, (r as HTMLInputElement).checked])
    expect(of('Modelo')).toEqual([['Modelo por defecto', false], ['Haiku', false], ['Sonnet', false], ['Opus', true]])
    expect(of('Versión')).toEqual([['La última', false], ['Opus 5.6', false], ['Opus 5.5', true], ['Opus 5', false], ['Opus 4.8', false]])
    // Another family starts at its latest, and with none there is nothing to choose.
    await user.click(screen.getByRole('radio', { name: 'Modelo por defecto' }))
    expect(screen.queryByRole('radiogroup', { name: 'Versión' })).toBeNull()
    await user.click(screen.getByRole('radio', { name: 'Sonnet' }))
    expect(of('Versión')).toEqual([['La última', true], ['Sonnet 5.6', false], ['Sonnet 5.5', false], ['Sonnet 5', false]])
    await user.click(screen.getByRole('radio', { name: 'Sonnet 5.6' }))
    await user.keyboard('{Escape}')
    expect(asked.mock.calls).toEqual([['aaaaaaa1', { model: 'claude-sonnet-5-6', effort: 'default' }]])
  })

  it('the card stays while it is used, and takes only its own keys', async () => {
    const { user, asked } = await open()
    const heard = vi.fn()
    document.addEventListener('keydown', heard)
    // Closed, its keys are for whoever else wants them.
    act(() => chip().focus())
    expect(fireEvent.keyDown(chip(), { key: 'Escape' })).toBe(true)
    expect(heard).toHaveBeenCalledTimes(1)
    await user.click(chip())
    expect(fireEvent.keyDown(bar(), { key: 'a' })).toBe(true)
    expect(fireEvent.keyDown(within(card()!).getByRole('button', { name: 'Alto' }), { key: 'Enter' })).toBe(true)
    expect(heard).toHaveBeenCalledTimes(3)
    // The whole window loses the focus; a press on its text; the focus goes from one of its fields to another.
    fireEvent.blur(bar())
    await user.click(card()!.querySelector('p')!)
    act(() => within(card()!).getByRole('radio', { name: 'Opus' }).focus())
    expect(card()).not.toBeNull()
    expect(fireEvent.keyDown(bar(), { key: 'Escape' })).toBe(false)
    expect(heard).toHaveBeenCalledTimes(3)
    expect(card()).toBeNull()
    document.removeEventListener('keydown', heard)
    // A press where nothing takes the focus.
    await user.click(chip())
    fireEvent.mouseDown(document.body)
    expect(card()).toBeNull()
    expect(asked).not.toHaveBeenCalled()
    // Only the model; and «Todas» may be taken back.
    await user.click(chip())
    await user.click(screen.getByRole('radio', { name: 'Opus' }))
    await user.click(screen.getByRole('radio', { name: 'Todas' }))
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Todas' }).checked).toBe(true)
    await user.click(screen.getByRole('radio', { name: 'Esta tarea' }))
    await user.keyboard('{Escape}')
    expect(asked.mock.calls).toEqual([['aaaaaaa1', { model: 'opus', effort: 'default' }]])
  })

  it('every way out asks once, and looking asks nothing', async () => {
    const works = [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')].map((w) => ({ ...w, effort: 'max' as const, permanent: 20 }))
    mockApi({ workspaces: works, states: { aaaaaaa1: 'done', aaaaaaa2: 'done' } })
    const user = userEvent.setup()
    render(createElement(App))
    const pick = async (name: string): Promise<void> => user.click(await screen.findByText(name, { selector: '.ws-branch' }))
    await pick('PF-1')
    const asked = vi.mocked(window.atril.workspaces.tune)
    // Only looked at, while main took the mark away.
    await user.click(chip())
    delete (works[0] as Partial<WorkspaceView>).permanent
    await act(async () => void (await window.atril.workspaces.list()))
    await user.keyboard('{Escape}')
    expect(asked).not.toHaveBeenCalled()
    // Escape after pressing on its text, where nothing takes the focus.
    await user.click(chip())
    await user.click(card()!.querySelector('p')!)
    await user.keyboard('{Escape}')
    expect(card()).toBeNull()
    // The focus leaves by Tab.
    await user.click(chip())
    move(0)
    act(() => screen.getByRole('textbox', { name: 'Escribe al agente' }).focus())
    expect(card()).toBeNull()
    expect(asked).toHaveBeenCalledTimes(1)
    // Another work takes its place without a press.
    await user.click(chip())
    move(3)
    fireEvent.click(screen.getByText('PF-2', { selector: '.ws-branch' }))
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(2))
    expect(asked.mock.calls.map((c) => [c[0], c[1].effort])).toEqual([['aaaaaaa1', 'low'], ['aaaaaaa1', 'xhigh']])
  })

  it('the list is read again while main has something to drop', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const reads = async (more: Partial<WorkspaceView>, ms: number): Promise<number> => {
      await open(more, undefined, [workspace('aaaaaaa2', 'PF-2')])
      const list = vi.spyOn(window.atril.workspaces, 'list')
      list.mockClear()
      await act(() => vi.advanceTimersByTimeAsync(ms))
      return list.mock.calls.length
    }
    expect(await reads({}, 130_000)).toBe(0)
    expect(await reads({ tuning: true, permanent: 20 }, 4_100)).toBe(2)
    expect(await reads({ permanent: 20 }, 121_000)).toBe(2)
  })

  it('new works start with what was kept for every task', async () => {
    const { user } = await open()
    vi.spyOn(window.atril.ui, 'get').mockResolvedValue({ tutorialSeen: true, theme: 'light', folded: {}, startWith: { model: 'opus', effort: 'max' } } as UiState)
    await user.click(screen.getByRole('button', { name: 'Nueva tarea en web' }))
    const effort = await screen.findByLabelText<HTMLSelectElement>('Esfuerzo')
    await waitFor(() => expect(effort.value).toBe('max'))
    expect(screen.getByLabelText<HTMLSelectElement>('Modelo').value).toBe('opus')
    expect([...effort.options].at(-1)!.textContent).toBe('Máximo')
  })
})
