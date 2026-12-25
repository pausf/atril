// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Spend, UsageResult } from '../preload/api'
import { Footer } from './components/Footer'
import { mockApi, workspace } from './mockApi'

function mount(first: UsageResult, spend?: { today: Spend; week: Spend }, onOpen = vi.fn()) {
  const usage = { get: vi.fn().mockResolvedValue(first), onChange: vi.fn(() => () => undefined), fix: vi.fn().mockResolvedValue({ ok: true }) }
  mockApi({ ...(spend && { spend }) }, undefined, { usage })
  render(createElement(Footer, { works: [{ ...workspace('aaaaaaa1', 'feat/login'), title: 'Login' }, workspace('aaaaaaa2', 'feat/csv')], onOpen }))
  return Object.assign(usage, { onOpen })
}

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('footer', () => {
  it('usage error shows its fix and folds the detail', async () => {
    const user = userEvent.setup()
    const usage = mount({ error: 'Claude no me deja leer tu cuota ahora: demasiadas consultas.', detail: 'HTTP 429', fix: 'retry' })

    const again = await screen.findByRole('button', { name: 'Volver a comprobar' })
    const foot = document.querySelector('footer')!
    expect(foot.textContent).toContain('demasiadas consultas')
    const folded = foot.querySelector('details')!
    expect(folded.open).toBe(false)
    expect(folded.querySelector('summary')!.textContent).toBe('Ver detalle')
    expect(folded.querySelector('code')!.textContent).toBe('HTTP 429')
    // The status code lives only inside the folded detail.
    expect(foot.textContent!.replace(folded.textContent!, '')).not.toMatch(/429/)

    await user.click(again)
    expect(usage.get).toHaveBeenCalledTimes(2)
    expect(usage.fix).not.toHaveBeenCalled()

    cleanup()
    const login = mount({ error: 'Claude Code no tiene la sesión abierta en este Mac.', detail: 'llavero: código 44', fix: 'claude' })
    await user.click(await screen.findByRole('button', { name: 'Abrir Claude Code' }))
    expect(login.fix).toHaveBeenCalledTimes(1)

    // Terminal could not open: its reason replaces the sentence.
    login.fix.mockResolvedValue({ error: 'osascript no tiene permiso' })
    await user.click(screen.getByRole('button', { name: 'Abrir Claude Code' }))
    expect(await screen.findByText(/osascript no tiene permiso/)).toBeTruthy()
  })

  it('the strip says what is left and when it refills', async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 12), toFake: ['Date'] })
    const at = (day: number, h: number, m = 0): string => new Date(2026, 11, day, h, m).toISOString()
    const strip = async (five: number, week: number, resets: [string | null, string | null] = [at(24, 17, 20), at(28, 9)]) => {
      cleanup()
      mount({ fiveHour: { pct: five, resetsAt: resets[0] }, sevenDay: { pct: week, resetsAt: resets[1] } })
      await screen.findByRole('meter', { name: 'Ahora' })
      return screen.getAllByRole('meter').map((m) => {
        const el = m.closest('.quota')!
        return [m.getAttribute('aria-label'), m.getAttribute('aria-valuenow'), el.className, el.querySelector('b')!.textContent, el.querySelector('small')?.textContent, el.getAttribute('title'), m.querySelector('i')!.style.width]
      })
    }
    expect(await strip(62, 29)).toEqual([
      ['Ahora', '38', 'quota', 'Queda 38 %', 'se recarga hoy 17:20', 'se recarga hoy 17:20', '38%'],
      ['Semana', '71', 'quota', 'Queda 71 %', 'se recarga el lunes 09:00', 'se recarga el lunes 09:00', '71%']
    ])
    const said = async (five: number, week: number) => (await strip(five, week)).map((x) => [x[1], x[2], x[3]])
    expect(await said(74, 75)).toEqual([['26', 'quota', 'Queda 26 %'], ['25', 'quota low', 'Solo queda 25 %']])
    expect(await said(89, 90)).toEqual([['11', 'quota low', 'Solo queda 11 %'], ['10', 'quota bad', '¡Queda 10 %!']])
    expect(await said(104, 0)).toEqual([['0', 'quota bad', '¡Queda 0 %!'], ['100', 'quota', 'Queda 100 %']])
    // With little width the refill stays in the title alone.
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    expect(css).toMatch(/@media \(max-width: 1100px\) \{\s*\.quota small \{\s*display: none;/)
    expect((await strip(1, 1, [null, at(25, 9)])).map((x) => x[4])).toEqual([undefined, 'se recarga mañana 09:00'])
  })

  const none: Spend = { reread: 0, fresh: 0, written: 0, usd: null, unpriced: false, works: [] }
  const today: Spend = { reread: 3_300_000, fresh: 720_000, written: 180_000, usd: 11.4, unpriced: false, works: [{ id: 'aaaaaaa1', name: 'Login', tokens: 4_100_000 }, { name: 'add-x', tokens: 100_000 }] }
  const week: Spend = { ...today, usd: null, unpriced: true, works: [7, 6, 5, 4, 3, 2, 1].map((n) => ({ id: `gone000${n}`, name: `t${n}`, tokens: n * 100_000 })) }
  const quota: UsageResult = { error: 'x', detail: 'x', fix: 'retry' }
  const plain = (e: Element | null): string => (e?.textContent ?? '').replace(/\u00a0/g, ' ')

  it('the card tells what the tokens went on', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) })
    // Also with the quota's error in the strip.
    mount(quota, { today, week })
    const button = await screen.findByRole('button', { name: /^Hoy/ })
    expect(plain(button)).toBe('Hoy 4,2 M tokens')
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(button)
    const card = screen.getByRole('dialog', { name: 'En qué se han ido los tokens' })
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(card.tabIndex).toBe(-1)
    const span = within(within(card).getByRole('group', { name: 'Periodo' }))
    const pressed = (): string[] => span.getAllByRole('button', { pressed: true }).map((b) => b.textContent!)
    expect(pressed()).toEqual(['Hoy'])
    expect(within(card).getAllByRole('heading').map((h) => h.textContent)).toEqual(['En qué se han ido los tokens', 'Por tarea'])
    // Each part of the bar has the colour of its line, and its share.
    expect([...card.querySelectorAll<HTMLElement>('.spend-kinds i')].map((i) => [i.className, i.style.flexGrow])).toEqual([['k0', '3300000'], ['k1', '720000'], ['k2', '180000']])
    expect([...card.querySelectorAll('.spend-legend i')].map((i) => i.className)).toEqual(['k0', 'k1', 'k2'])
    expect(plain(card.querySelector('.spend-sum'))).toBe('4,2 M tokens11,40 $ si los pagaras sueltos; con tu plan ya están pagados')
    expect([...card.querySelectorAll('.spend-legend li')].map((li) => [li.querySelector('span')!.firstChild!.textContent, (li.querySelector('small')!.textContent ?? '').length > 20, plain(li.querySelector('b'))])).toEqual([
      ['Repasar la conversación', true, '3,3 M'],
      ['Leer cosas nuevas', true, '720 mil'],
      ['Escribir', true, '180 mil']
    ])
    const works = () => [...card.querySelectorAll('.spend-works li')].map((li) => [li.firstElementChild!.textContent, plain(li.querySelector('b')), li.querySelector<HTMLElement>('.spend-bar i')!.style.width])
    expect(works().map((w) => w.slice(0, 2))).toEqual([['Login', '4,1 M'], ['add-x', '100 mil']])
    expect(works()[0]![2]).toBe('100%')
    expect(card.textContent).toContain('Solo las tareas de Atril')

    await user.click(within(card).getByRole('button', { name: '7 días' }))
    expect(plain(card.querySelector('.spend-sum'))).toBe('4,2 M tokenssin contar los modelos que no sé cuánto cuestan')
    expect(works().map((w) => w.slice(0, 2))).toEqual([['t7', '700 mil'], ['t6', '600 mil'], ['t5', '500 mil'], ['t4', '400 mil'], ['t3', '300 mil'], ['El resto', '300 mil']])

    expect(pressed()).toEqual(['7 días'])
    await user.click(span.getByRole('button', { name: 'Hoy' }))
    expect(pressed()).toEqual(['Hoy'])

    await user.keyboard('{Shift}')
    expect(screen.queryByRole('dialog')).not.toBeNull()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(button)
    await user.click(button)
    await user.click(within(screen.getByRole('dialog')).getByText('Por tarea'))
    expect(screen.queryByRole('dialog')).not.toBeNull()
    await user.click(button)
    expect(screen.queryByRole('dialog')).toBeNull()
    await user.click(button)
    await user.click(document.body)
    expect(screen.queryByRole('dialog')).toBeNull()

    // Escape said to something else, such as the palette on top, is not for the card.
    await user.click(button)
    await user.click(within(screen.getByRole('dialog')).getByText('Por tarea'))
    const other = document.body.appendChild(document.createElement('input'))
    act(() => other.focus())
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeNull()
    other.remove()
    await user.click(within(screen.getByRole('dialog')).getByText('Por tarea'))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()

    // Read on opening and every minute; nothing used says so.
    const spend = vi.mocked(window.atril.cost.spend)
    spend.mockClear()
    spend.mockResolvedValue({ today: none, week })
    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(spend).toHaveBeenCalledTimes(1)
    expect(plain(button)).toBe('Hoy 0 tokens')
    await user.click(button)
    expect(spend).toHaveBeenCalledTimes(2)
    expect(within(screen.getByRole('dialog')).getByText('Nada todavía')).toBeTruthy()
  })

  it('no button before the first answer', async () => {
    mount(quota)
    cleanup()
    vi.mocked(window.atril.cost.spend).mockReturnValue(new Promise(() => undefined))
    render(createElement(Footer, { works: [], onOpen: vi.fn() }))
    await screen.findByRole('button', { name: 'Volver a comprobar' })
    expect(screen.queryByRole('button', { name: /^Hoy/ })).toBeNull()
  })

  it('a work in the card opens it', async () => {
    const user = userEvent.setup()
    const [on, off] = [vi.spyOn(document, 'addEventListener'), vi.spyOn(document, 'removeEventListener')]
    const { onOpen } = mount(quota, { today: { ...today, works: [...today.works, { id: 'gone0001', name: 'gone', tokens: 5 }] }, week })
    await user.click(await screen.findByRole('button', { name: /^Hoy/ }))
    const card = within(screen.getByRole('dialog'))
    for (const name of ['add-x', 'gone']) expect(card.queryByRole('button', { name })).toBeNull()
    await user.click(card.getByRole('button', { name: 'Login' }))
    expect(onOpen.mock.calls).toEqual([['aaaaaaa1']])
    expect(screen.queryByRole('dialog')).toBeNull()
    // Nothing goes on listening to the window's clicks once it is gone.
    const heard = (spy: typeof on | typeof off): unknown[] => spy.mock.calls.filter((c) => c[0] === 'mousedown').map((c) => c[1])
    const listening = heard(on)
    expect(listening).toHaveLength(1)
    cleanup()
    expect(heard(off)).toEqual(listening)
    vi.restoreAllMocks()
  })

  it('nothing in the strip takes a name of the columns', async () => {
    // `.left`, `.right`, `.center` and `.col` are the window's columns: their rules would reach here, and ours there.
    mount({ fiveHour: { pct: 1, resetsAt: null }, sevenDay: { pct: 1, resetsAt: null } })
    await screen.findByRole('meter', { name: 'Ahora' })
    expect(document.querySelector('footer :is(.left, .right, .center, .col)')).toBeNull()
  })

  it('the detail link reads like the rest of the line', () => {
    // W1154: «Ver detalle» takes the footer's own text colour and an underline, never the faint one.
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const body = [...css.matchAll(/(?:^|\})\s*\.foot-err summary\s*\{([^}]*)\}/g)].map((m) => m[1]).join(';')
    expect(body).toMatch(/color:\s*var\(--sub\)/)
    expect(body).toMatch(/text-decoration:\s*underline/)
    expect(body).not.toMatch(/--faint/)
  })
})
