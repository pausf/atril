// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { menuTemplate } from '../main/menu'
import { App } from './App'
import { issue, mockApi, mockSystemTheme, workspace } from './mockApi'
import { translate } from '../preload/i18n'
import { dockSteps, stepsOf, Tour } from './tour/Tour'
import iconUrl from '../../build/icon.svg?url'

const STEPS = stepsOf((k) => translate('es', k))
const data = { workspaces: [workspace('aaaaaaa1', 'PF-1', false)], issues: [issue('PF-10', 'todo')] }

// jsdom measures every element as 0×0. Give each a box so a spotlight can land; the target named in `noBox`
// keeps 0×0, which is what a folded panel (display: none) answers.
let noBox: string | null = null
beforeEach(() => {
  mockSystemTheme(false)
  noBox = null
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const [w, h] = noBox !== null && this.getAttribute('data-tour') === noBox ? [0, 0] : [120, 40]
    return { left: 10, top: 10, width: w, height: h, right: 10 + w, bottom: 10 + h, x: 10, y: 10, toJSON: () => ({}) }
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const tip = () => screen.getByRole('dialog', { name: /./ })
const spot = () => document.querySelector<HTMLElement>('.spot')

describe('tutorial', () => {
  it('a tour step whose target has no box shows no spotlight', async () => {
    // W525: a target that is there but measures 0×0 (the folded Libretto panel) is shown like one that is missing.
    const user = userEvent.setup()
    mockApi(data, { tutorialSeen: false, theme: 'auto', folded: {} })
    noBox = 'flow'
    render(createElement(App))
    await user.click(await screen.findByText('PF-1', { selector: '.ws-branch' }))
    await user.click(screen.getByRole('button', { name: 'Enséñamelo · 3 min' }))
    const titleOf = (target: string) => STEPS.find((s) => s.target === target)!.title
    const heading = (target: string) => screen.queryByRole('heading', { name: titleOf(target), level: 4 })
    // Walk by step title, not by the counter: which optional steps are shown (W541) depends on what is seeded.
    for (let n = 0; n < STEPS.length && !heading('flow'); n++) {
      // The step before the panel's has a box, so it is spotlit: the stub does not blind the whole tour.
      if (heading('terminal')) await waitFor(() => expect(spot()?.dataset['target']).toBe('terminal'))
      await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    }
    await screen.findByRole('heading', { name: titleOf('flow'), level: 4 })
    expect(document.querySelector('[data-tour="flow"]')).not.toBeNull()
    expect(spot()).toBeNull()
    expect(tip().classList.contains('centred')).toBe(true)
    expect(document.querySelector('.tour .scrim')).not.toBeNull()
  })

  it('first launch runs the tutorial over every element', async () => {
    expect(stepsOf((k) => k)[0]).toMatchObject({ target: 'rail', screen: 'work' })
    const user = userEvent.setup()
    // Seeded so every optional target that can exist does: the agent waits, the flow builds, an MR is listed, a tool is missing.
    mockApi(
      {
        workspaces: [workspace('aaaaaaa1', 'PF-1', false)],
        issues: [issue('PF-10', 'todo')],
        states: { aaaaaaa1: 'needs-you' },
        nextup: [{ kind: 'agent', id: 'aaaaaaa1' }],
        flow: { stage: 'build', change: 'add-x', others: [], checklist: { file: 'proposal.md', closed: 2, total: 5, firstOpen: 'T3' } },
        boxes: { total: 12, boxes: [{ index: 0, text: 'T1', state: 'closed', commit: 'a1b2c3d', files: [{ path: 'src/a.ts', status: 'M', added: 10, removed: 2 }] }, { index: 2, text: 'T3', state: 'current', files: [] }] },
        subagents: { aaaaaaa1: [{ id: 's1', type: 'Explore', description: 'Buscar los usos', startedAt: 10 }] },
        mrs: { connected: ['github'], mine: [{ forge: 'github', url: 'https://github.com/acme/web/pull/1', title: 'Envío', project: 'acme/web', author: 'pau', updatedAt: new Date().toISOString() }], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [] },
        doctor: [{ tool: 'tmux', ok: false, problem: 'no está', install: 'brew install tmux' }]
      },
      { tutorialSeen: false, theme: 'auto', folded: {} }
    )
    render(createElement(App))

    // The welcome, centred and with its button.
    expect((await screen.findByRole('heading', { name: 'Bienvenido a Atril' })).textContent).toBeTruthy()
    expect(spot()).toBeNull()
    await user.click(await screen.findByText('PF-1', { selector: '.ws-branch' }))
    // The session chip is read from the Keychain: wait for it, as «Show me» decides which targets exist (W540).
    await waitFor(() => expect(document.querySelector('[data-tour="session"]')).not.toBeNull())
    await user.click(screen.getByRole('button', { name: 'Enséñamelo · 3 min' }))

    // The 26 steps of «Pasos», in order.
    expect(STEPS.map((s) => s.target)).toEqual([
      'rail', 'next-up', 'new-work', 'workspaces', 'terminal', 'flow', 'stages', 'flow-checklist', 'flow-subagents', 'activity', 'tasks',
      'start-mode', 'new-task', 'mr', 'mr-tools', 'notices', 'libretto', 'qa', 'skills', 'doctor', 'palette', 'usage', 'session', 'connections', 'repos', 'appearance'
    ])
    const NEVER = ['start-mode', 'palette']
    for (const [n, step] of STEPS.entries()) {
      await waitFor(() => expect(tip().textContent).toContain(`Paso ${n + 1} de ${STEPS.length}`))
      expect(screen.getByRole('heading', { name: step.title, level: 4 })).toBeTruthy()
      // Two or three sentences: a sentence ends in . ? or ! before a space or the end.
      const text = tip().querySelector('p')?.textContent ?? ''
      const sentences = text.trim().match(/[.?!](?=\s|$)/g)?.length ?? 0
      expect(sentences, `${step.target}: «${text}»`).toBeGreaterThanOrEqual(2)
      expect(sentences, `${step.target}: «${text}»`).toBeLessThanOrEqual(3)
      if (NEVER.includes(step.target)) {
        // No element: the step shows centred over the scrim.
        expect(document.querySelector(`[data-tour="${step.target}"]`)).toBeNull()
        expect(spot()).toBeNull()
        expect(document.querySelector('.tour .scrim')).not.toBeNull()
        expect(tip().classList.contains('centred')).toBe(true)
      } else {
        // The step switches screens so its target is on screen, then spotlights that real element.
        await waitFor(() => expect(spot()?.dataset['target']).toBe(step.target))
        const target = document.querySelector(`[data-tour="${step.target}"]`)
        expect(target, `[data-tour=${step.target}] exists`).not.toBeNull()
        expect(target?.closest('[hidden]')).toBeNull()
        expect(tip().classList.contains('centred')).toBe(false)
      }
      await user.click(screen.getByRole('button', { name: n === STEPS.length - 1 ? 'Terminar' : 'Siguiente' }))
    }
    expect(screen.queryByRole('dialog')).toBeNull()
    // Finishing returns to the main screen.
    expect(document.querySelector('.col.left')?.closest('[hidden]')).toBeNull()
  })

  it('tutorial runs once and reopens from help', async () => {
    const user = userEvent.setup()
    const api = mockApi(data, { tutorialSeen: false, theme: 'auto', folded: {} })
    const { unmount } = render(createElement(App))
    await screen.findByRole('heading', { name: 'Bienvenido a Atril' })
    await user.click(screen.getByRole('button', { name: 'Saltar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.ui.set).toHaveBeenCalledWith({ tutorialSeen: true })
    expect(api.stored.tutorialSeen).toBe(true)

    // The next launch reads ui.json and stays quiet.
    unmount()
    const again = mockApi(data, api.stored)
    render(createElement(App))
    await screen.findByText('PF-1')
    await waitFor(() => expect(again.ui.get).toHaveBeenCalled())
    expect(screen.queryByRole('dialog')).toBeNull()

    // Help -> Tutorial exists in the menu and its click reaches the app.
    const help = menuTemplate({ selected: null, count: 0, nextEnabled: false, focusOn: false, focusAvailable: false, overviewAvailable: false, send: () => {} }).find((m) => m.role === 'help')
    const item = (help?.submenu as Array<{ label?: string; click?: () => void }>).find((i) => i.label === 'Tutorial')
    expect(item).toBeTruthy()
    act(() => again.menu({ kind: 'tutorial' }))
    expect(await screen.findByRole('heading', { name: 'Bienvenido a Atril' })).toBeTruthy()

    // Finishing it again keeps it seen.
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(again.stored.tutorialSeen).toBe(true)
  })

  it('the tour of the dock names the dock', () => {
    const dock = dockSteps((k) => translate('es', k))
    expect(dock.map((s) => s.target)).toEqual(STEPS.map((s) => s.target).filter((x) => x !== 'libretto'))
    const says = (target: string): string => {
      const text = dock.find((s) => s.target === target)!.text
      return typeof text === 'string' ? text : renderToStaticMarkup(createElement('p', null, text))
    }
    const WORDS = { rail: /barra de abajo.*MR, QA.*bots/, 'next-up': /[Aa]rriba a la izquierda/, workspaces: /izquierda están tus trabajos.*flecha/, flow: /arriba a la derecha.*Código, Libretto, Pruebas y Actividad/, notices: /campana/, usage: /Arriba ves/ }
    for (const [target, words] of Object.entries(WORDS)) expect(says(target), target).toMatch(words)
    expect(says('rail')).not.toMatch(/Libretto|Avisos/)
    expect(dock.find((s) => s.target === 'workspaces')!.title).toBe('Tus trabajos')
    // The rest is told as always.
    const same = dock.filter((s) => !(s.target in WORDS))
    expect(same).toHaveLength(19)
    for (const s of same) expect(s.title).toBe(STEPS.find((x) => x.target === s.target)!.title)
  })

  it('the first step has none before it, and one opened on is told too', () => {
    mockApi({}, { tutorialSeen: true, theme: 'auto', folded: {} })
    const told: string[] = []
    const at = (startAt: number): void => void render(createElement(Tour, { dock: false, startAt, screen: 'work', goTo: () => undefined, onStep: (target: string) => told.push(target), onClose: () => undefined }))
    at(-1)
    expect(told).toEqual([])
    cleanup()
    at(0)
    expect(told).toEqual(['rail'])
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' })
    expect([...new Set(told)]).toEqual(['rail'])
  })

  it('tutorial works with the keyboard alone', async () => {
    const user = userEvent.setup()
    // The strip is seeded so «Up next» exists and the arrows walk the same steps as before the skip.
    const api = mockApi({ ...data, nextup: [{ kind: 'agent', id: 'aaaaaaa1' }] }, { tutorialSeen: false, theme: 'auto', folded: {} })
    render(createElement(App))
    await screen.findByRole('heading', { name: 'Bienvenido a Atril' })

    // Focus lands on the primary button; Enter starts.
    expect(document.activeElement?.textContent).toMatch(/Enséñamelo/)
    await user.keyboard('{Enter}')
    await waitFor(() => expect(spot()?.dataset['target']).toBe('rail'))
    expect(document.activeElement?.textContent).toBe('Siguiente')

    // → and ← move, Enter on the focused primary advances.
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(tip().textContent).toContain('Paso 2 de'))
    await user.keyboard('{ArrowRight}')
    await waitFor(() => expect(spot()?.dataset['target']).toBe('new-work'))
    await user.keyboard('{ArrowLeft}')
    await waitFor(() => expect(tip().textContent).toContain('Paso 2 de'))
    await user.keyboard('{Enter}')
    await waitFor(() => expect(spot()?.dataset['target']).toBe('new-work'))

    // Tab never leaves the tip, in either direction.
    for (let i = 0; i < 7; i++) {
      await user.tab()
      expect(tip().contains(document.activeElement)).toBe(true)
    }
    for (let i = 0; i < 7; i++) {
      await user.tab({ shift: true })
      expect(tip().contains(document.activeElement)).toBe(true)
    }

    // Esc closes and counts as seen.
    expect(api.stored.tutorialSeen).toBe(false)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.stored.tutorialSeen).toBe(true)
  })

  it('the welcome shows the icon and the chain', async () => {
    mockApi(data, { tutorialSeen: false, theme: 'auto', folded: {} })
    render(createElement(App))
    const title = await screen.findByRole('heading', { name: 'Bienvenido a Atril' })
    const card = tip()
    const parts = Array.from(card.children)
    const icon = card.querySelector('img')!
    expect(icon.getAttribute('alt')).toBe('')
    expect(icon.getAttribute('src')).toBe(iconUrl)
    const chain = card.querySelector('ol')!
    const lead = card.querySelector('p')!
    expect(lead.textContent).toBe('Tus tareas de Jira, tus agentes de Claude y el flujo de Libretto, en una sola ventana. Te enseño cada pieza en tres minutos.')
    const skip = within(card).getByRole('button', { name: 'Saltar' })
    const go = within(card).getByRole('button', { name: 'Enséñamelo · 3 min' })
    // In this order: icon, title, paragraph, chain, buttons.
    const order = [icon, title, lead, chain, skip, go]
    for (let i = 1; i < order.length; i++) expect(order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(parts.length).toBeGreaterThan(0)
    const items = Array.from(chain.querySelectorAll(':scope > li'))
    const words = (li: Element) => Array.from(li.childNodes).filter((n) => !(n instanceof HTMLElement && n.getAttribute('aria-hidden') === 'true')).map((n) => n.textContent).join('').trim()
    expect(items.map(words)).toEqual(['Jira', 'Empezar', 'agente trabajando', 'flujo Libretto', 'te avisa si te necesita'])
    expect(items[0]!.querySelector('[aria-hidden="true"]')).toBeNull()
    for (const li of items.slice(1)) {
      const arrow = li.firstElementChild!
      expect(arrow.getAttribute('aria-hidden')).toBe('true')
      expect(arrow.textContent).toBe('→')
    }
  })

  it('the first step names every screen and skills has its step', async () => {
    // W1152: every screen in step 1; «Skills» right after «QA», on the Skills screen, over the rail's Skills button.
    const user = userEvent.setup()
    mockApi(data, { tutorialSeen: false, theme: 'auto', folded: {} })
    render(createElement(App))
    await screen.findByRole('heading', { name: 'Bienvenido a Atril' })
    await user.click(screen.getByRole('button', { name: 'Enséñamelo · 3 min' }))
    await waitFor(() => expect(tip().querySelector('h4')?.textContent).toBe('Tus pantallas'))
    expect(tip().querySelector('p')?.textContent).toMatch(/^A la izquierda tienes tus pantallas: Trabajo, Tareas, Tablero, MR, Libretto, QA, Avisos, Automatizaciones, Pods, Bots, Skills y Ajustes\. /)
    const titles = STEPS.map((x) => x.title)
    expect(titles[titles.indexOf('QA') + 1]).toBe('Skills')
    for (let i = 0; i < 40; i++) {
      if ((await waitFor(() => tip().querySelector('h4')!.textContent)) === 'Skills') break
      await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    }
    expect(tip().querySelector('p')?.textContent).toBe(
      'Las skills y los plugins de tu Claude Code, los de tu Mac y los de cada repo: búscalas, enciéndelas o apágalas y mira cuándo usaste cada una por última vez. Las nuevas se escriben con su editor. Leerlas no gasta cuota.'
    )
    await waitFor(() => expect(spot()?.dataset['target']).toBe('skills'))
    const target = document.querySelector('[data-tour="skills"]')!
    expect(target.closest('nav.rail')).not.toBeNull()
    expect(target.textContent).toContain('Skills')
    expect(document.querySelector('.rail [aria-current="page"]')?.textContent).toContain('Skills')
  })

  it('the centre step names the chat and the terminal', () => {
    const step = STEPS.find((x) => x.target === 'terminal')!
    expect(step.title).toBe('La conversación con tu agente')
    expect(JSON.stringify(step.text)).toMatch(/«Terminal»/)
  })

  it('the quota step says why when the quota cannot be read', async () => {
    // W1153: with the footer's error the step says the quota cannot be read now; with the meters, its own text.
    const user = userEvent.setup()
    const reach = async () => {
      render(createElement(App))
      await screen.findByRole('heading', { name: 'Bienvenido a Atril' })
      await user.click(screen.getByRole('button', { name: 'Enséñamelo · 3 min' }))
      for (let i = 0; i < 40; i++) {
        if ((await waitFor(() => tip().querySelector('h4')!.textContent)) === 'Tu cuota de Claude') break
        await user.click(screen.getByRole('button', { name: 'Siguiente' }))
      }
      return tip().querySelector('p')!.textContent
    }
    mockApi(data, { tutorialSeen: false, theme: 'auto', folded: {} }, {
      usage: { get: async () => ({ error: 'Claude Code no tiene la sesión abierta en este Mac: no puedo leer tu cuota.', detail: 'x', fix: 'claude' }), onChange: () => () => undefined, fix: vi.fn() }
    })
    expect(await reach()).toBe('Abajo va tu cuota de Claude de las últimas 5 horas y 7 días. Ahora no puedo leerla: la línea dice por qué y su botón lo arregla.')
    cleanup()
    // The quota comes back while the step is up: the text follows it.
    let push: (u: unknown) => void = () => undefined
    mockApi(data, { tutorialSeen: false, theme: 'auto', folded: {} }, {
      usage: { get: async () => ({ error: 'sin sesión', detail: 'x', fix: 'claude' }), onChange: (cb: (u: unknown) => void) => ((push = cb), () => undefined), fix: vi.fn() }
    })
    expect(await reach()).toMatch(/^Abajo va tu cuota de Claude/)
    act(() => push({ fiveHour: { pct: 10, resetsAt: null }, sevenDay: { pct: 20, resetsAt: null } }))
    await waitFor(() => expect(tip().querySelector('p')!.textContent).toMatch(/^Abajo ves cuánto te queda de Claude/))
    cleanup()
    mockApi(data, { tutorialSeen: false, theme: 'auto', folded: {} })
    expect(await reach()).toMatch(/^Abajo ves cuánto te queda de Claude/)
    // Told with the works behind, not on an empty window.
    expect(document.querySelector('nav [aria-current="page"]')?.textContent).toBe('Trabajo')
  })

  it('the welcome chain stays on one line', () => {
    // W1155: a 560 px card and a chain that does not wrap; that it fits is seen in the photo.
    const css = readFileSync(join(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const rule = (sel: string): string => [...css.matchAll(new RegExp(`(?:^|\\})\\s*${sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\{([^}]*)\\}`, 'g'))].map((m) => m[1]).join(';')
    expect(rule('.tip.welcome')).toMatch(/(^|;|\s)width:\s*560px/)
    expect(rule('.tip .flowmini')).toMatch(/flex-wrap:\s*nowrap/)
    expect(rule('.tip .flowmini li')).toMatch(/white-space:\s*nowrap/)
  })

  describe('a first launch with no works', () => {
    const SKIPPED = ['next-up', 'stages', 'flow-checklist', 'flow-subagents', 'doctor']

    // Walks with «Siguiente» to the end, reading each card's target, number and total.
    const walk = async (user: ReturnType<typeof userEvent.setup>) => {
      const seen: Array<{ target: string; n: number; total: number }> = []
      for (;;) {
        const card = await waitFor(() => {
          const [, n, total] = /Paso (\d+) de (\d+)/.exec(tip().textContent ?? '') ?? []
          const title = tip().querySelector('h4')?.textContent
          const step = STEPS.find((x) => x.title === title)
          expect(step).toBeTruthy()
          return { target: step!.target, n: Number(n), total: Number(total) }
        })
        seen.push(card)
        const last = card.n === card.total
        await user.click(screen.getByRole('button', { name: last ? 'Terminar' : 'Siguiente' }))
        if (last) return seen
      }
    }

    const start = async (user: ReturnType<typeof userEvent.setup>, jira = true) => {
      mockApi(jira ? {} : { noJira: true, jira: { saved: false } }, { tutorialSeen: false, theme: 'auto', folded: {} })
      const status = vi.spyOn(window.atril.settings.jira, 'status')
      render(createElement(App))
      await screen.findByRole('heading', { name: 'Bienvenido a Atril' })
      await waitFor(() => expect(status).toHaveBeenCalled())
      await act(async () => await status.mock.results[0]!.value)
      if (jira) await waitFor(() => expect(document.querySelector('[data-tour="session"]')).not.toBeNull())
      await user.click(screen.getByRole('button', { name: 'Enséñamelo · 3 min' }))
    }

    it('first launch with no works skips the steps with no target', async () => {
      const user = userEvent.setup()
      await start(user)
      const seen = await walk(user)
      expect(seen.map((c) => c.target)).toEqual(STEPS.map((s) => s.target).filter((t) => !SKIPPED.includes(t)))
      // The ones with no element stay, centred: mr-tools too, with no MR listed (W23).
      expect(seen.map((c) => c.target)).toEqual(expect.arrayContaining(['start-mode', 'palette', 'mr-tools']))
    })

    it('first launch with no works counts only the steps it shows', async () => {
      const user = userEvent.setup()
      await start(user)
      const seen = await walk(user)
      // Five Work steps are known missing at «Show me»; the total never changes after that (W541).
      expect(seen[0]).toMatchObject({ n: 1, total: 21 })
      expect(seen.at(-1)).toMatchObject({ n: 21, total: 21 })
      expect(seen.map((c) => c.n)).toEqual(seen.map((_, i) => i + 1))
      expect(new Set(seen.map((c) => c.total))).toEqual(new Set([21]))
    })

    it('without Jira the session step is skipped', async () => {
      const user = userEvent.setup()
      // With a token: the step shows, on the chip, with its text.
      await start(user)
      const session = STEPS.find((x) => x.target === 'session')!.title
      for (let i = 0; i < 30; i++) {
        // Between screens the card is briefly away (W540's 300 ms): wait for it each time.
        if ((await waitFor(() => tip().querySelector('h4')!.textContent)) === session) break
        await user.click(screen.getByRole('button', { name: 'Siguiente' }))
      }
      expect(tip().querySelector('p')?.textContent).toBe('Arriba a la derecha está la cuenta de Jira con la que entras. Púlsala para ir a Ajustes y reemplazar o borrar tu token.')
      await waitFor(() => expect(spot()?.dataset['target']).toBe('session'))
      cleanup()

      // Without: no chip, no step, and one step less than the 21 of a first launch with Jira.
      await start(user, false)
      expect(document.querySelector('[data-tour="session"]')).toBeNull()
      const seen = await walk(user)
      expect(seen.map((c) => c.target)).not.toContain('session')
      expect(seen.map((c) => c.target)).toEqual(STEPS.map((s) => s.target).filter((t) => !SKIPPED.includes(t) && t !== 'session'))
      expect(seen[0]).toMatchObject({ n: 1, total: 20 })
      expect(seen.at(-1)).toMatchObject({ n: 20, total: 20 })
    })

    it('first launch with no works goes back over the skipped steps', async () => {
      const user = userEvent.setup()
      await start(user)
      const goTo = async (target: string) => {
        for (let i = 0; i < 30; i++) {
          const title = await waitFor(() => tip().querySelector('h4')?.textContent)
          if (STEPS.find((x) => x.title === title)?.target === target) return
          await user.click(screen.getByRole('button', { name: 'Siguiente' }))
        }
        throw new Error(`never reached ${target}`)
      }
      const current = () => STEPS.find((x) => x.title === tip().querySelector('h4')?.textContent)?.target
      // Work steps are known missing up front: next-up is hopped on the way in and on the way back.
      await goTo('new-work')
      await user.click(screen.getByRole('button', { name: 'Atrás' }))
      await waitFor(() => expect(current()).toBe('rail'))
      // mr-tools is not optional: Back from the step after it lands on it, centred.
      await goTo('notices')
      await user.click(screen.getByRole('button', { name: 'Atrás' }))
      await waitFor(() => expect(current()).toBe('mr-tools'))
      expect(spot()).toBeNull()
    })
  })
})

it('the tour says what a start does', () => {
  expect(stepsOf((k) => k).find((s) => s.target === 'start-mode')!.screen).toBe('tasks')
  const texts = Object.fromEntries(stepsOf((k) => k).map((s) => [s.target, renderToStaticMarkup(createElement('p', null, s.text))]))
  expect(texts['start-mode']).toContain('Automatic goes on alone, taking the recommended answers, and asks you before pushing, opening a request or merging.')
  expect(texts['libretto']).toContain('“Start” opens its work on a feat/ branch, where Libretto goes on alone.')
})
