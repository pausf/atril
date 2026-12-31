// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from './App'
import { Rail } from './components/Rail'
import { mockApi, mockSystemTheme, workspace } from './mockApi'

beforeEach(() => vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} }))
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const css = readFileSync(join(__dirname, 'styles.css'), 'utf8')
const rail = (): HTMLElement => screen.getByRole('navigation', { name: 'Pantallas' })
const work = (): HTMLElement => document.querySelector<HTMLElement>('.work')!
const works = [workspace('aaaaaaa1', 'PF-1'), workspace('aaaaaaa2', 'PF-2')]

async function boot(wide: boolean, more: Parameters<typeof mockApi>[0] = {}) {
  mockSystemTheme(false, wide)
  mockApi({ workspaces: works, contexts: { aaaaaaa1: { percent: 38, window: 200_000 } }, ...more })
  render(createElement(App))
  await screen.findByRole('button', { name: /^PF-1/ })
  return userEvent.setup()
}

describe('the new look', () => {
  it('the rail shows icons that keep their names', async () => {
    await boot(true)
    const names = ['Trabajo', 'Tareas', 'MR', 'Libretto', 'QA', 'Avisos', 'Skills', 'Ajustes']
    for (const name of names) {
      const b = within(rail()).getByRole('button', { name })
      expect(b.title).toBe(name)
      expect(b.querySelector('svg')).toBeTruthy()
      expect(b.querySelector('.sr-only')?.textContent).toBe(name)
    }
    // With something to count, the name that says it is on the icon too.
    cleanup()
    render(createElement(Rail, { screen: 'work', onChange: () => undefined, reviews: 3, batuta: false }))
    expect(within(rail()).getByRole('button', { name: 'MR: 3 por revisar' }).title).toBe('MR: 3 por revisar')
    expect(css).toMatch(/\.rail \{\s*width: 52px;/)
  })

  it('only what matters hides the steps that went well', () => {
    const gone = /((?:\[data-own-steps='matters'\][^{]+)+)\{\s*display: none;/.exec(css)![1]!.trim()
    const box = document.createElement('div')
    box.dataset['ownSteps'] = 'matters'
    box.innerHTML = `
      <details class="ch-did" id="well"></details>
      <details class="ch-did live" id="now"></details>
      <details class="ch-did going" id="under way"></details>
      <details class="ch-did" id="bad"><span class="bad"></span></details>
      <div class="con" id="ran"><div class="con-one"></div></div>
      <div class="con" id="failed"><div class="con-one"></div><div class="con-one con-failed"></div></div>
      <div class="con" id="folded"><button><span class="con-bad"></span></button><div class="con-one"></div></div>
      <div class="con going" id="runs"><div class="con-one"></div></div>`
    const ids = (): string[] => [...document.querySelectorAll(gone)].map((e) => e.id)
    document.body.append(box)
    expect(ids()).toEqual(['well', 'ran'])
    delete box.dataset['ownSteps']
    expect(ids()).toEqual([])
    box.remove()
  })

  it('the projects stay beside every screen when there is room', async () => {
    const user = await boot(true)
    for (const name of ['Tareas', 'QA', 'Ajustes']) {
      await user.click(within(rail()).getByRole('button', { name }))
      expect(work().hidden, name).toBe(false)
      expect(work().classList.contains('beside')).toBe(true)
      expect(document.querySelector<HTMLElement>('.one-work')!.hidden).toBe(true)
      expect(document.querySelector('.tasks-screen')).not.toBeNull()
    }
    // Automatizaciones has a list of its own (AU21).
    await user.click(within(rail()).getByRole('button', { name: 'Automatizaciones' }))
    expect(work().hidden).toBe(true)
    await user.click(within(rail()).getByRole('button', { name: 'Ajustes' }))
    // Choosing a work there opens it.
    await user.click(screen.getByRole('button', { name: /^PF-2/ }))
    expect(document.querySelector('.tasks-screen')).toBeNull()
    expect(document.querySelector<HTMLElement>('.one-work')!.hidden).toBe(false)
    expect(screen.getByRole('heading', { level: 1, name: 'PF-2' })).toBeTruthy()
  })

  it('what a work had open does not squeeze the other screens', () => {
    // jsdom has no layout: a row has no columns for the rule of the code panel, or of any other, to widen.
    expect(css).toMatch(/\n\.work\.beside \.body \{\n {2}display: flex;\n\}/)
    expect(css).toMatch(/\n\.work\.beside \.col\.left \{\n {2}flex: 1;\n\}/)
  })

  it('a project without Libretto is read, and «Copiar» can be pressed', () => {
    expect(css).not.toMatch(/\.lbrepo\.off \{[^}]*opacity/)
    expect(css).toMatch(/\n\.lbrepo\.off b \{\n {2}color: var\(--sub\);\n\}/)
    expect(css).toMatch(/\n\.con-run button,\n\.perm-cmd button \{\n {2}min-height: 24px;\n\}/)
  })

  it('the projects beside Ajustes follow what changes there', async () => {
    const user = await boot(true, { repos: ['web', 'cms'].map((id) => ({ id, path: `/${id}`, mode: 'worktree' as const, reason: '', health: 'ok' as const })) })
    const projects = (): (string | null)[] => [...document.querySelectorAll('.col.left .proj')].map((p) => p.getAttribute('data-project'))
    await waitFor(() => expect(projects()).toEqual(['web', 'cms']))
    await user.click(within(rail()).getByRole('button', { name: 'Ajustes' }))
    await user.click(document.querySelector<HTMLElement>('.set-index button:nth-child(2)')!)
    const card = await screen.findByRole('region', { name: 'Repos' })
    await user.click(within(card).getAllByRole('button', { name: /^Quitar/ })[1]!)
    await waitFor(() => expect(projects()).toEqual(['web']))
  })

  it('a narrow window gives another screen all its width', async () => {
    const user = await boot(false)
    await user.click(within(rail()).getByRole('button', { name: 'Tareas' }))
    expect(work().hidden).toBe(true)
  })

  it('the message box holds its tools and a round send button', async () => {
    const user = await boot(true)
    await user.click(screen.getByRole('button', { name: /^PF-1/ }))
    const text = await screen.findByRole('textbox', { name: 'Escribe al agente' })
    const box = text.closest<HTMLElement>('.composer-row')!
    const send = within(box).getByRole('button', { name: 'Enviar' })
    // Only what makes the message is in the border; the rest, in the line under it, the icon last.
    const under = box.nextElementSibling as HTMLElement
    await waitFor(() => expect(within(under).getByRole('button', { name: /^Compactar/ })).toBeTruthy())
    expect([...box.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Añadir archivos', 'Dictar', 'Enviar'])
    expect([...under.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual(['Guardadas', expect.stringMatching(/^Modelo y esfuerzo: /), expect.stringMatching(/^Compactar la conversación/)])
    expect((send as HTMLButtonElement).disabled).toBe(true)
    await user.type(text, 'hola')
    expect((send as HTMLButtonElement).disabled).toBe(false)
    // While it goes; then with a file and no words, and not while its picture is being kept.
    const { chat, status } = window.atril
    let done!: () => void
    vi.mocked(status.compose).mockReturnValueOnce(new Promise((r) => (done = () => r({ ok: true }))))
    await user.click(send)
    expect((send as HTMLButtonElement).disabled).toBe(true)
    await act(async () => done())
    vi.mocked(chat.give).mockReturnValueOnce(new Promise((r) => (done = () => r({ path: '/a.png' }))))
    await user.upload(box.querySelector<HTMLInputElement>('input[type="file"]')!, new File(['x'], 'a.png', { type: 'image/png' }))
    expect((send as HTMLButtonElement).disabled).toBe(true)
    await act(async () => done())
    expect((send as HTMLButtonElement).disabled).toBe(false)
    expect(css).toMatch(/\.send \{[^}]*border-radius: 50%/)
    expect(css).toMatch(/\.composer-row:focus-within \{/)
  })

  it('the message box grows with its words', () => {
    const rule = /\.composer textarea \{([^}]*)\}/.exec(css)![1]
    for (const line of ['field-sizing: content;', 'min-height: 2lh;', 'max-height: clamp(3lh, 100vh - 560px, 33vh);']) expect(rule).toContain(line)
  })

  it('no line of shortcuts sits under the message box', async () => {
    const user = await boot(true)
    await user.click(screen.getByRole('button', { name: /^PF-1/ }))
    await screen.findByRole('textbox', { name: 'Escribe al agente' })
    expect(document.querySelector('main kbd')).toBeNull()
    expect(css).not.toContain('.kbd-line')
  })
})

const ruleOf = (selector: string): string => css.split(`\n${selector} {`)[1]!.split('}')[0]!
it('the notice of missing tools is one line', () => {
  expect(ruleOf('.doctor-chip')).toContain('flex: none')
  // Its card, which is inside, keeps its lines.
  expect(ruleOf('.doctor-chip')).not.toContain('nowrap')
  expect(ruleOf('.doctor-chip > button')).toContain('white-space: nowrap')
})
it('the column of works fades out at its end', () => {
  const column = ruleOf('.works:not(.slim) > ul')
  const fade = /mask-image: linear-gradient\(to bottom, transparent, var\(--text\) var\(--gone\) calc\(100% - (\d+)px\), transparent\);[^]*animation-timeline: scroll\(self\)/.exec(column)![1]
  // At its end, what is under the fade is only room.
  expect(column).toContain(`padding-bottom: ${fade}px`)
  expect(ruleOf('.works > ul')).toContain('scrollbar-width: none')
})

// K58
it('the pieces go in rows and the list below when narrow', () => {
  const at = css.indexOf('@container factory (min-width: 1130px)')
  const wide = css.slice(at, css.indexOf('\n}\n', at))
  expect(css.slice(0, at)).toMatch(/\.fc ol \{\s*display: grid;[^}]*grid-template-columns: repeat\(auto-fill, minmax\(max\(165px, 20% - 16px\), 1fr\)\)/)
  expect(css.slice(0, at)).toMatch(/\.fc \{\s*container: factory \/ inline-size/)
  // The joins are there at any width, and what falls out of the row is cut.
  expect(css.slice(0, at)).toMatch(/\.fc ol \{[^}]*overflow-x: clip/)
  expect(css.slice(0, at)).toMatch(/\.fc ol > li:not\(:first-child\)::before \{[^}]*left: -22px/)
  expect(wide).toMatch(/\.fc-two \{\s*grid-template-columns: minmax\(0, 1fr\) 340px/)
  expect(wide).toMatch(/\.fc ol \{\s*grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/)
})
