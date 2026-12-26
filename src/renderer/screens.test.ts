// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Notice } from '../preload/api'
import { App } from './App'
import { ScreenHeader } from './components/ScreenHeader'
import { issue, mockApi, mockSystemTheme } from './mockApi'

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

const notice: Notice = { id: 'a', kind: 'review', title: 'Envío con IVA', at: Date.now(), read: false, url: 'https://github.com/acme/api/pull/7' }

const head = () => {
  const all = document.querySelectorAll<HTMLElement>('header.screen-head')
  expect(all).toHaveLength(1)
  return all[0]!
}
const actions = (h: HTMLElement) => Array.from(h.querySelectorAll('.screen-actions button')).map((b) => b.textContent)

describe('one screen header', () => {
  it('secondary buttons read as buttons', () => {
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
    const at = css.indexOf('\n.refresh {')
    const rule = css.slice(at, css.indexOf('}', at))
    for (const decl of ['  color: var(--text);', 'font-size: 12px', 'padding: 4px 12px']) expect(rule).toContain(decl)
  })

  it('the shared header puts title, count, actions and description in that order', () => {
    const { container } = render(
      createElement(ScreenHeader, { title: 'Tareas', count: 3, lead: 'Lo tuyo.' }, createElement('button', null, 'Actualizar'), createElement('button', null, 'Nueva tarea'))
    )
    const h = container.querySelector('header.screen-head')!
    const order = Array.from(h.querySelectorAll('h1, .screen-actions, p.lead')).map((e) => e.tagName.toLowerCase() + (e.className ? '.' + e.className : ''))
    expect(order).toEqual(['h1', 'div.screen-actions', 'p.lead'])
    expect(h.querySelector('h1')!.textContent).toBe('Tareas3')
    expect(h.querySelector('h1 span.n')!.textContent).toBe('3')
    expect(h.querySelector('h1 button')).toBeNull()
    expect(actions(h as HTMLElement)).toEqual(['Actualizar', 'Nueva tarea'])
    expect(h.querySelector('p.lead')!.textContent).toBe('Lo tuyo.')
    // Cut to one line: the whole text is in its title, unless it is not text.
    expect(h.querySelector('p.lead')!.getAttribute('title')).toBe('Lo tuyo.')
    cleanup()
    const rich = render(createElement(ScreenHeader, { title: 'QA', lead: createElement('b', null, 'Tuyo') })).container.querySelector('p.lead')!
    expect([rich.textContent, rich.getAttribute('title')]).toEqual(['Tuyo', null])
    cleanup()

    const bare = render(createElement(ScreenHeader, { title: 'QA' })).container.querySelector('header.screen-head')!
    expect(bare.querySelector('.screen-actions')).toBeNull()
    expect(bare.querySelector('.n')).toBeNull()
    expect(bare.querySelector('.lead')).toBeNull()
  })

  it('every screen uses the shared header', async () => {
    mockApi({ issues: [issue('PF-10', 'todo'), issue('PF-11', 'doing')], notices: [notice], mrs: { connected: ['github'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [] } })
    const user = userEvent.setup()
    render(createElement(App))
    const rail = await screen.findByRole('navigation', { name: 'Pantallas' })
    const cases: [RegExp | string, RegExp | string, (string | null)[], string | null][] = [
      ['Tareas', 'Tareas2', ['Actualizar', 'Nueva tarea'], 'Tus tareas abiertas de Jira en todos los proyectos.'],
      ['MR', 'MR', ['Actualizar'], 'Tus MR abiertas'],
      ['Libretto', 'Libretto', ['Actualizar'], 'La cola de ideas'],
      ['QA', 'QA', [], 'Prueba en vivo lo que construye cada trabajo'],
      [/^Avisos/, 'Avisos', ['Marcar todo leído'], 'Lo que ha cambiado en tus MR'],
      ['Skills', /^Skills y comandos\d+$/, [], 'Las skills y los comandos'],
      ['Ajustes', 'Ajustes', [], null]
    ]
    for (const [rail_, title, buttons, lead] of cases) {
      await user.click(within(rail).getByRole('button', { name: rail_ }))
      const h = await screen.findByRole('heading', { level: 1, name: title }).then(() => head())
      const box = h.parentElement!
      expect(box.classList.contains('tasks-screen'), String(rail_)).toBe(true)
      expect(box.firstElementChild, String(rail_)).toBe(h)
      expect(box.querySelectorAll('h1'), String(rail_)).toHaveLength(1)
      expect(h.querySelector('h1 button'), String(rail_)).toBeNull()
      expect(actions(h), String(rail_)).toEqual(buttons)
      expect(h.querySelector('p.lead')?.textContent?.includes(lead ?? '') ?? null, String(rail_)).toBe(lead && true)
    }
  })

  it('tareas without jira keeps only nueva tarea in the header', async () => {
    mockApi({ noJira: true })
    const user = userEvent.setup()
    render(createElement(App))
    await user.click(within(await screen.findByRole('navigation', { name: 'Pantallas' })).getByRole('button', { name: 'Tareas' }))
    await screen.findByRole('heading', { level: 1, name: 'Tareas' })
    const h = head()
    expect(h.querySelector('.n')).toBeNull()
    expect(actions(h)).toEqual(['Nueva tarea'])
  })

  it('every screen shares one width and left edge', () => {
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const bodies = (sel: RegExp) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.split(/,(?![^(]*\))/).some((s) => sel.test(s.trim()))).map((m) => m[2]!)
    const box = bodies(/^\.tasks-screen$/).join(';')
    expect(box).toMatch(/padding: 0 0 28px/)
    // The header goes from side to side; what follows it is one centred column.
    const column = bodies(/^\.tasks-screen:not\(\.settings\) > :not\([^)]+\)$/).join(';')
    expect(column).toMatch(/width: calc\(100% - 48px\)/)
    expect(column).toMatch(/max-width: 960px/)
    expect(column).toMatch(/margin-inline: auto/)
    // What floats over the window keeps its own size: a panel, a dialog and the dark behind it.
    const free = /^\.tasks-screen:not\(\.settings\) > :not\(([^)]+)\)/m.exec(css)![1]!.split(', ')
    // The guided tour lives outside every screen.
    const floats = [...css.matchAll(/([^{}]+)\{[^{}]*position: fixed/g)].map((m) => m[1]!.trim()).filter((s) => !['.tour', '.spot', '.tip'].includes(s))
    expect(floats.length).toBeGreaterThan(2)
    for (const f of floats) expect(free).toContain(f)
    expect(bodies(/^\.screen-head$/).join(';')).toMatch(/min-height: 48px/)
    // M43: an opened MR has the whole width.
    expect(bodies(/^\.tasks-screen\.mr-screen\.open > :not\(\.screen-head\)$/).join(';')).toMatch(/max-width: none/)
    // A long description takes a second line before it is cut.
    expect(bodies(/^\.screen-head \.lead$/).join(';')).toMatch(/-webkit-line-clamp: 2/)
    // Any compound selector naming a screen counts (`.tasks-screen.skills` too); M43's opened MR page is exempt.
    const others = bodies(/^(\.[\w-]+)*\.(settings|lbw|skills|libretto|qa-screen|notices|mr-screen)(\.(?!open\b)[\w-]+)*$/)
    expect(others.length).toBeGreaterThan(0)
    for (const b of others) expect(b).not.toMatch(/(^|[;\s])(padding|max-width|margin-left|margin-inline)\s*:/)
    const h1 = bodies(/^\.screen-head h1$/).join(';')
    expect(h1).toMatch(/font-size: 14px/)
    expect(h1).toMatch(/margin: 0/)
    expect(bodies(/^\.screen-actions$/).join(';')).toMatch(/margin-left: auto|justify-self: end/)
  })
})
