// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { MrItem, MrLists, MrPageFile, MrScore, MrThread, MrThreads } from '../../preload/api'
import type { PhoneMr, PhoneMrs, PhoneWork } from '../../preload/phone'
import { ask, type Key, type Said } from './ask'
import { closesDialogs } from './dialogs.test-helpers'
import { Phone } from './Phone'

vi.mock('./ask', async (real) => ({ ...(await real<typeof import('./ask')>()), ask: vi.fn() }))
const T0 = new Date('2026-12-27T10:00:00').getTime()
const iso = (min: number): string => new Date(T0 - min * 60_000).toISOString()

closesDialogs()
let mac: Record<string, Said<unknown> | ((...args: unknown[]) => Said<unknown> | Promise<Said<unknown>>)>
const calls = (op: string): unknown[][] => vi.mocked(ask).mock.calls.filter((c) => c[1] === op).map((c) => c[2] ?? [])
let hidden = false
beforeEach(() => {
  vi.useFakeTimers({ now: T0 })
  hidden = false
  vi.spyOn(navigator, 'language', 'get').mockReturnValue('es-ES')
  // Already kept as an app: nothing says how to.
  Object.defineProperty(navigator, 'standalone', { configurable: true, value: true })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  mac = { now: { ok: { works: [], bots: [], lang: 'es' } }, projects: { ok: [] } }
  vi.mocked(ask).mockReset().mockImplementation(async (_key: Key, op: string, args: unknown[] = []) => {
    const a = mac[op]!
    return (typeof a === 'function' ? a(...args) : a) as never
  })
  history.replaceState(null, '', `/#${'a'.repeat(32)}.${'b'.repeat(64)}`)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  localStorage.clear()
  history.replaceState(null, '', '/')
})
const later = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
/** What was pressed lands, and what moved with it is still again. */
const press = async (name: string | RegExp, on: Pick<typeof screen, 'getByRole'> = screen): Promise<void> => {
  await later(500)
  fireEvent.click(on.getByRole('button', { name }))
  await later(500)
}
const row = (url: string, over: Partial<MrItem> = {}): MrItem => ({ forge: 'github', url, title: `MR ${url}`, project: 'acme/shop-web', author: 'marta', updatedAt: iso(20), ...over })
const score = (risk: number): MrScore => ({ ai: { difficulty: 2, risk, what: 'Only sizes left are offered.', why: 'It touches the cart.', where: [] }, metrics: { added: 1, removed: 1, files: 1, tests: true, size: 'S' }, lang: 'es', at: '' })
const lists = (over: Partial<MrLists> = {}): MrLists => ({ connected: ['github'], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...over })
const mrs = (over: Partial<MrLists> = {}, scores: PhoneMrs['scores'] = {}): { ok: PhoneMrs } => ({ ok: { lists: lists(over), scores } })
const said = (id: string, over: Partial<MrThread> = {}, ...bodies: string[]): MrThread => ({ id, forge: 'github', yourTurn: false, comments: (bodies.length ? bodies : [`About ${id}`]).map((body, i) => ({ id: `${id}-${i}`, author: 'ana', at: iso(9), body })), ...over })
const file: MrPageFile = {
  path: 'src/sizes.ts',
  oldPath: 'src/sizes.ts',
  added: 2,
  removed: 1,
  lines: [
    { kind: 'context', old: 1, new: 1, text: 'import x' },
    { kind: 'context', old: 9, new: 9, text: 'const sizes = all' },
    { kind: 'removed', old: 10, text: 'return sizes' },
    { kind: 'added', new: 10, text: 'return sizes.filter(left)' },
    { kind: 'added', new: 11, text: '// done' }
  ]
}
const page = (threads: MrThreads | MrThread[], over: object = {}): { ok: PhoneMr } => ({ ok: { page: { files: [file], head: 'h1', reviewers: [], about: { body: 'Hides **sold out** sizes', at: iso(60) }, ...over }, said: Array.isArray(threads) ? { threads, more: false } : threads } as PhoneMr })
async function boot() {
  const r = render(<Phone />)
  await later(500)
  return r
}
async function open(url = 'u1') {
  await boot()
  await press(/^MR$/)
  await press(`MR ${url}`)
}
const heads = (region: string): string[] => within(screen.getByRole('region', { name: region })).getAllByRole('heading', { level: 3 }).map((h) => h.textContent!)
const thread = (name: string | RegExp) => within(screen.getByRole('article', { name }))
const seenAgain = async (): Promise<void> => {
  hidden = true
  fireEvent(document, new Event('visibilitychange'))
  hidden = false
  fireEvent(document, new Event('visibilitychange'))
  await later(500)
}

it('two places, and the way back', async () => {
  const waiting: PhoneWork = { id: 'w', project: 'shop-web', title: 'Holidays', alive: true, state: 'needs-you', at: 1 }
  mac['now'] = { ok: { works: [waiting, { ...waiting, id: 'x', state: 'done' }], bots: [], lang: 'es' } }
  mac['mrs'] = mrs({ review: [row('u1')] })
  mac['mr'] = page([])
  await boot()
  const bar = () => within(screen.getByRole('navigation'))
  const current = () => bar().getAllByRole('button').filter((b) => b.getAttribute('aria-current') === 'page').map((b) => b.textContent)
  expect(bar().getAllByRole('button').map((b) => b.textContent)).toEqual(['Inicio1 te espera', 'MR', 'Más', ''])
  expect(current()).toEqual(['Inicio1 te espera'])
  expect(calls('mrs')).toEqual([])
  await press('MR')
  expect(current()).toEqual(['MR'])
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('MR')
  // Pressed where one is, it goes nowhere: one step back is still the works.
  await press('MR')
  await press('MR u1')
  expect(screen.queryByRole('navigation')).toBeNull()
  await press('Volver')
  expect(current()).toEqual(['MR'])
  await press(/^Inicio/)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('1 te espera')
  await press(/^Inicio/)
  await press('MR')
  act(() => history.back())
  await later(500)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('1 te espera')
  // A new task goes over the MRs, and back to them.
  await press('MR')
  await press('Nueva tarea')
  expect(screen.getByRole('dialog', { name: 'Nueva tarea' })).toBeTruthy()
  await press('Cancelar')
  expect([screen.queryByRole('dialog'), current()]).toEqual([null, ['MR']])
})

it('what waits for you goes first', async () => {
  mac['mrs'] = mrs(
    {
      review: [row('calm', { updatedAt: iso(1) }), row('grave', { updatedAt: iso(30) })],
      mine: [row('red', { ci: 'fail', conflict: true, waiting: 2 }), row('one', { waiting: 1 }), row('ready', { mergeable: true, ci: 'pass' })],
      following: [row('far', { ci: 'fail' })],
      errors: [{ forge: 'gitlab', error: 'GitLab does not answer', detail: '503', fix: 'retry' }]
    },
    { grave: score(5), calm: score(1), ready: score(3) }
  )
  await boot()
  await press('MR')
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Te toca a ti', 'Listas para fusionar', 'Sigo'])
  expect(heads('Te toca a ti')).toEqual(['MR gravehace 30 min', 'MR redhace 20 min', 'MR onehace 20 min', 'MR calmhace 1 min'])
  const about = (name: string) => screen.getByRole('article', { name: `MR ${name}` }).querySelector('p')!.textContent
  expect(about('grave')).toBe('acme/shop-web · Crítica')
  expect(about('red')).toBe('acme/shop-web · Sin puntuar · La CI falla · En conflicto · 2 hilos te esperan')
  expect(about('one')).toBe('acme/shop-web · Sin puntuar · 1 hilo te espera')
  expect(about('far')).toBe('acme/shop-web')
  expect(screen.getByRole('alert').textContent).toBe('GitLab does not answer')
  cleanup()
  history.replaceState(null, '', location.href)

  mac['mrs'] = mrs({ connected: [] })
  await boot()
  await press('MR')
  expect(screen.getByRole('main').textContent).toBe('Conecta GitHub o GitLab en Ajustes, en tu Mac.')
  cleanup()
  history.replaceState(null, '', location.href)
  mac['mrs'] = mrs()
  await boot()
  await press('MR')
  expect(screen.getByRole('main').textContent).toBe('No hay ninguna MR abierta.')
})

it('the forge is not asked on a clock', async () => {
  mac['mrs'] = mrs({ review: [row('u1')] }, { u1: score(4) })
  mac['mr'] = page([])
  await boot()
  await press('MR')
  await later(600_000)
  expect(calls('mrs')).toHaveLength(1)
  mac['mrs'] = mrs({ review: [row('u1')] })
  await seenAgain()
  expect(calls('mrs')).toHaveLength(2)
  // It is being scored again: it keeps the one it had.
  expect(screen.getByText(/Alta/)).toBeTruthy()
  await seenAgain()
  expect(calls('mrs')).toHaveLength(2)
  mac['mrs'] = { silent: true }
  await press('Volver a comprobar')
  expect(calls('mrs')).toHaveLength(3)
  expect(screen.getByRole('alert').textContent).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.')
  expect(screen.getByText('MR u1')).toBeTruthy()
  // One at a time.
  let land!: (r: Said<unknown>) => void
  mac['mrs'] = () => new Promise((ok) => (land = ok))
  await press('Volver a comprobar')
  expect((screen.getByRole('button', { name: 'Volver a comprobar' }) as HTMLButtonElement).disabled).toBe(true)
  await later(61_000)
  await seenAgain()
  expect(calls('mrs')).toHaveLength(4)
  await act(async () => land(mrs({ review: [row('u1')] })))
  expect(screen.queryByRole('alert')).toBeNull()

  await press('MR u1')
  await later(300_000)
  expect(calls('mr')).toEqual([['u1']])
  await seenAgain()
  await seenAgain()
  expect(calls('mr')).toHaveLength(2)
  // Not the list's turn while it is not seen.
  expect(calls('mrs')).toHaveLength(4)
  mac['mr'] = { silent: true }
  await press('Volver a comprobar')
  expect(calls('mr')).toHaveLength(3)
  expect(screen.getByRole('alert').textContent).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.')
  expect(screen.getByText('src/sizes.ts')).toBeTruthy()
  // The Mac no longer has it listed: the list is read before it, and what was read stays.
  const gone = { error: 'This MR is no longer in the list' }
  mac['mr'] = { ok: { page: gone, said: gone } }
  await press('Volver a comprobar')
  expect(calls('mrs')).toHaveLength(4)
  expect(screen.getByRole('alert').textContent).toBe('This MR is no longer in the list')
  expect(screen.getByText('src/sizes.ts')).toBeTruthy()
  mac['mrs'] = mrs({ review: [row('u1')] })
  mac['mr'] = page([])
  await press('Volver a comprobar')
  expect(calls('mrs')).toHaveLength(5)
  expect(screen.queryByRole('alert')).toBeNull()
  await press('Volver')
  expect(calls('mrs')).toHaveLength(5)
  // The Mac falls asleep: what is seen is old, and it is said.
  mac['now'] = { silent: true }
  await later(3000)
  expect(screen.getByRole('status').textContent).toMatch(/^Reconectando con tu Mac… Esto es de las 10:\d\d/)
  await press('MR u1')
  expect(screen.getByRole('status').textContent).toMatch(/^Reconectando con tu Mac/)
  cleanup()
  history.replaceState(null, '', location.href)

  // Asleep from the start.
  mac['now'] = { ok: { works: [], bots: [], lang: 'es' } }
  await boot()
  mac['now'] = mac['mrs'] = { silent: true }
  await later(3000)
  await press('MR')
  expect(screen.getByRole('main').textContent).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.')
})

it('an MR is read', async () => {
  mac['mrs'] = mrs({ review: [row('u1', { head: 'h1' })] }, { u1: score(4) })
  mac['mr'] = page([
    said('settled', { file: 'src/sizes.ts', line: 11, resolved: true, yourTurn: true }),
    said('other', { file: 'src/sizes.ts', line: 10, side: 'old', resolved: false }),
    said('mine', { file: 'src/sizes.ts', line: 10, yourTurn: true, resolved: false }, 'And if **none** is left?', 'True'),
    said('left', { file: 'src/sizes.ts', line: 4, outdated: true, code: 'old line' }),
    said('general', { yourTurn: true }, 'Nice', 'When does it go?')
  ])
  await open()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('MR u1')
  expect(screen.getByText('sold out').tagName).toBe('STRONG')
  expect(screen.getByText('Alta')).toBeTruthy()
  expect(screen.getByText('It touches the cart.')).toBeTruthy()
  const threads = within(screen.getByRole('region', { name: 'Hilos' })).getAllByRole('article')
  expect(threads.map((a) => a.querySelector('h3')!.textContent)).toEqual(['src/sizes.ts:10Te toca responder', 'src/sizes.ts:10', 'src/sizes.ts:4', 'src/sizes.ts:11Resuelto'])
  const code = (n: number) => [...threads[n]!.querySelectorAll('.ph-code > span')].map((l) => `${l.className} ${l.textContent}`)
  expect(code(0)).toEqual(['context  const sizes = all', 'removed −return sizes', 'added +return sizes.filter(left)'])
  // Not what is far above it in the file.
  expect(code(1)).toEqual(['context  const sizes = all', 'removed −return sizes'])
  expect(threads[2]!.querySelector('pre')!.textContent).toBe('old line')
  expect(threads[0]!.textContent).toContain('And if none is left?')
  expect(threads[3]!.textContent).not.toContain('About settled')
  await press(/src\/sizes.ts:11/, within(threads[3]!))
  expect(threads[3]!.textContent).toContain('About settled')
  await press(/src\/sizes.ts:11/, within(threads[3]!))
  expect(threads[3]!.textContent).not.toContain('About settled')
  const talk = within(screen.getByRole('region', { name: 'Conversación' }))
  expect(talk.getAllByRole('article').map((a) => a.textContent)).toEqual([expect.stringContaining('Nice'), expect.stringContaining('When does it go?')])
  // The files, folded.
  const files = screen.getByRole('region', { name: 'Archivos' })
  expect(files.querySelectorAll('.ph-code')).toHaveLength(0)
  await press(/^src\/sizes.ts/, within(files))
  expect([...files.querySelectorAll('.ph-code > span')].map((l) => l.className)).toEqual(['context', 'context gap', 'removed', 'added', 'added'])
  await press(/^src\/sizes.ts/, within(files))
  expect(files.querySelectorAll('.ph-code')).toHaveLength(0)
  cleanup()
  history.replaceState(null, '', location.href)

  // One without the other; what is too large.
  mac['mr'] = page({ error: 'The threads could not be read' }, { files: [{ ...file, lines: [], tooLarge: true }, { ...file, path: 'b', lines: [], cut: true }], about: undefined })
  await open()
  expect(screen.getByRole('alert').textContent).toBe('The threads could not be read')
  const parts = within(screen.getByRole('region', { name: 'Archivos' }))
  expect(parts.queryByRole('button')).toBeNull()
  expect(parts.getAllByText('Demasiado grande para enseñarlo aquí: ábrela en GitHub')).toHaveLength(2)
  cleanup()
  history.replaceState(null, '', location.href)
  mac['mr'] = page([], { files: [], cut: true })
  await open()
  expect(within(screen.getByRole('region', { name: 'Archivos' })).getByText('Demasiado grande para enseñarlo aquí: ábrela en GitHub')).toBeTruthy()
  cleanup()
  history.replaceState(null, '', location.href)
  mac['mr'] = { ok: { page: { error: 'The code could not be read' }, said: { threads: [said('a', { file: 'x.ts', line: 3, code: 'its own line' })], more: true } } }
  await open()
  expect(screen.getByRole('alert').textContent).toBe('The code could not be read')
  expect(screen.getByText('its own line')).toBeTruthy()
  expect(screen.getByText('Hay más: ábrelas en GitHub')).toBeTruthy()
  expect(screen.queryByRole('region', { name: 'Archivos' })).toBeNull()
})

it('a thread is answered', async () => {
  mac['mrs'] = mrs({ mine: [row('u1', { waiting: 1 })] })
  mac['mr'] = page([said('a', { file: 'src/sizes.ts', line: 10, yourTurn: true })])
  let land!: (r: Said<unknown>) => void
  mac['reply'] = () => new Promise((ok) => (land = ok))
  await open()
  const name = 'src/sizes.ts:10'
  await press('Contestar', thread(name))
  const box = () => thread(name).getByRole('textbox') as HTMLTextAreaElement
  expect(document.activeElement).toBe(box())
  const send = () => thread(name).getByRole('button', { name: /^Envia/ }) as HTMLButtonElement
  expect(send().disabled).toBe(true)
  fireEvent.change(box(), { target: { value: ' It is hidden ' } })
  await press('Enviar', thread(name))
  expect(calls('reply')).toEqual([['u1', 'a', 'It is hidden']])
  expect(send().disabled).toBe(true)
  expect(box().readOnly).toBe(true)
  // Who leaves and comes back finds it on its way.
  await press('Volver')
  await press('MR u1')
  expect(send().disabled).toBe(true)
  const read = calls('mr').length
  await act(async () => land({ ok: { error: 'You may not write here' } }))
  await later(500)
  expect(box().value).toBe(' It is hidden ')
  expect(calls('mr')).toHaveLength(read + 1)
  mac['reply'] = { ok: { error: 'You may not write here' } }
  await press('Enviar', thread(name))
  expect(thread(name).getByRole('alert').textContent).toBe('You may not write here')
  mac['reply'] = { silent: true }
  mac['mr'] = { ok: { page: { error: 'The forge does not answer' }, said: { error: 'The forge does not answer' } } }
  await press('Enviar', thread(name))
  // The forge fails for the reading too: what was read stays, and why it was not sent.
  expect(thread(name).getByRole('alert').textContent).toBe('Tu Mac no ha respondido: no sé si ha llegado.')
  expect(screen.getAllByRole('alert')[0]!.textContent).toBe('The forge does not answer')
  expect(calls('mr')).toHaveLength(read + 3)
  // Typing again is another try.
  fireEvent.change(box(), { target: { value: ' It is hidden' } })
  expect(thread(name).queryByRole('alert')).toBeNull()
  mac['mr'] = page([said('a', { file: 'src/sizes.ts', line: 10, yourTurn: true })])
  mac['reply'] = () => new Promise((ok) => (land = ok))
  await press('Enviar', thread(name))
  await press('Volver')
  await act(async () => land({ silent: true }))
  await press('MR u1')
  // It failed while nobody looked.
  expect(thread(name).getByRole('alert').textContent).toBe('Tu Mac no ha respondido: no sé si ha llegado.')
  fireEvent.change(box(), { target: { value: ' It is hidden ' } })
  // Closed and opened, it is still there.
  cleanup()
  history.replaceState(null, '', location.href)
  await open()
  expect(box().value).toBe(' It is hidden ')
  mac['reply'] = { ok: { comment: { id: 'new', author: 'me', at: iso(0), body: 'It is hidden' } } }
  await press('Enviar', thread(name))
  // The forge does not list it yet, and it is there all the same.
  expect(thread(name).getByText('It is hidden')).toBeTruthy()
  expect(thread(name).queryByRole('textbox')).toBeNull()
  expect(localStorage.length).toBe(0)
  mac['mr'] = page([said('a', { file: 'src/sizes.ts', line: 10, comments: [{ id: 'new', author: 'me', at: iso(0), body: 'It is hidden' }] })])
  await press('Volver a comprobar')
  expect(thread(name).getAllByText('It is hidden')).toHaveLength(1)

  // Answered, it is no longer the person's turn, and it does not move from where they are reading.
  const places = (): string[] => within(screen.getByRole('region', { name: 'Hilos' })).getAllByRole('heading', { level: 3 }).map((h) => h.textContent!)
  mac['mr'] = page([said('a', { file: 'src/sizes.ts', line: 10 }), said('z', { file: 'src/sizes.ts', line: 9, yourTurn: true })])
  await press('Volver a comprobar')
  expect(places()).toEqual(['src/sizes.ts:10', 'src/sizes.ts:9Te toca responder'])

  // With nothing said yet, a comment on no line.
  const talk = within(screen.getByRole('region', { name: 'Conversación' }))
  fireEvent.change(talk.getByRole('textbox', { name: 'Escribe un comentario' }), { target: { value: 'Good' } })
  mac['reply'] = { ok: { comment: { id: 'g', author: 'me', at: iso(0), body: 'Good' } } }
  await press('Enviar', talk)
  expect(calls('reply').at(-1)).toEqual(['u1', 'general', 'Good'])
  expect(talk.getByRole('article').textContent).toContain('Good')
  expect((talk.getByRole('textbox') as HTMLTextAreaElement).value).toBe('')
})

it('Claude writes and the person sends', async () => {
  mac['mrs'] = mrs({ mine: [row('u1', { waiting: 1 })] })
  mac['mr'] = page([said('a', { file: 'src/sizes.ts', line: 10, yourTurn: true })])
  let land!: (r: Said<unknown>) => void
  mac['suggest'] = () => new Promise((ok) => (land = ok))
  await open()
  const name = 'src/sizes.ts:10'
  const box = () => thread(name).getByRole('textbox') as HTMLTextAreaElement
  await press('Que conteste la IA', thread(name))
  expect(calls('suggest')).toEqual([['u1', 'a', '']])
  // Longer than the rest: Claude may take three minutes, after what is before it.
  expect(vi.mocked(ask).mock.calls.find((c) => c[1] === 'suggest')![3]).toBe(240_000)
  expect(vi.mocked(ask).mock.calls.find((c) => c[1] === 'mr')![3]).toBe(60_000)
  expect(box().readOnly).toBe(true)
  await press('Volver')
  await press('MR u1')
  expect((thread(name).getByRole('button', { name: 'Escribiendo…' }) as HTMLButtonElement).disabled).toBe(true)
  await act(async () => land({ ok: { text: 'It hides them.' } }))
  await later(500)
  expect(box().value).toBe('It hides them.')
  // The person had written nothing, and may go back to that.
  await press('Volver a lo mío', thread(name))
  expect(box().value).toBe('')
  expect(document.activeElement).toBe(box())
  fireEvent.change(box(), { target: { value: 'say it hides' } })
  mac['suggest'] = { ok: { text: 'They are hidden, Ana.' } }
  await press('Que lo escriba la IA', thread(name))
  expect(calls('suggest').at(-1)).toEqual(['u1', 'a', 'say it hides'])
  await press('Que lo escriba la IA', thread(name))
  expect(calls('suggest').at(-1)).toEqual(['u1', 'a', 'say it hides'])
  await press('Volver a lo mío', thread(name))
  expect(box().value).toBe('say it hides')
  await press('Que lo escriba la IA', thread(name))
  // Changed by the person, it is theirs.
  fireEvent.change(box(), { target: { value: 'They hide, Ana!' } })
  await press('Que lo escriba la IA', thread(name))
  expect(calls('suggest').at(-1)).toEqual(['u1', 'a', 'They hide, Ana!'])
  await press('Volver a lo mío', thread(name))
  expect(box().value).toBe('They hide, Ana!')
  expect(thread(name).queryByRole('button', { name: 'Volver a lo mío' })).toBeNull()
  mac['suggest'] = { ok: { error: 'Claude has no quota left' } }
  await press('Que lo escriba la IA', thread(name))
  expect(box().value).toBe('They hide, Ana!')
  expect(thread(name).getByRole('alert').textContent).toBe('Claude has no quota left')
  mac['suggest'] = { silent: true }
  await press('Que lo escriba la IA', thread(name))
  expect(thread(name).getByRole('alert').textContent).toBe('Tu Mac no ha respondido. Vuelve a intentarlo.')
  // On no line it has another name for Claude than for the comment, as in the window.
  mac['suggest'] = { ok: { text: 'All good.' } }
  await press('Que lo escriba la IA', within(screen.getByRole('region', { name: 'Conversación' })))
  expect(calls('suggest').at(-1)).toEqual(['u1', 'new', ''])
  expect(calls('reply')).toEqual([])
})

it('approving takes two presses', async () => {
  mac['mrs'] = mrs({ review: [row('u1'), row('mineless'), row('late')], mine: [row('own')] })
  mac['mr'] = page([])
  mac['approve'] = { ok: { error: 'It changed since you opened it', fix: 'retry' } }
  await open()
  await press('Aprobar')
  expect(calls('approve')).toEqual([])
  expect(screen.getByText('Lo verá todo el mundo.')).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancelar' }))
  await press('Cancelar')
  expect(screen.queryByText('Lo verá todo el mundo.')).toBeNull()
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Aprobar' }))
  // Somebody pushes while it is asked: the yes would be for what was not read.
  await press('Aprobar')
  mac['mr'] = page([], { head: 'h0' })
  await press('Volver a comprobar')
  expect(screen.queryByRole('button', { name: 'Sí, aprobar' })).toBeNull()
  mac['mr'] = page([])
  await press('Volver a comprobar')
  await press('Aprobar')
  await press('Sí, aprobar')
  expect(calls('approve')).toEqual([['u1', 'h1']])
  expect(screen.getByRole('alert').textContent).toBe('It changed since you opened it')
  expect(screen.queryByRole('button', { name: 'Aprobar' })).toBeNull()
  mac['mr'] = page([], { head: 'h2' })
  const listed = calls('mrs').length
  await press('Volver a comprobar', within(screen.getByRole('contentinfo')))
  expect(calls('mrs')).toHaveLength(listed + 1)
  expect(screen.queryByRole('alert')).toBeNull()
  mac['approve'] = { silent: true }
  await press('Aprobar')
  await press('Sí, aprobar')
  expect(screen.getByRole('alert').textContent).toBe('Tu Mac no ha respondido: no sé si ha llegado.')
  await press('Volver a comprobar', within(screen.getByRole('contentinfo')))

  let land!: (r: Said<unknown>) => void
  mac['approve'] = () => new Promise((ok) => (land = ok))
  await press('Aprobar')
  await press('Sí, aprobar')
  expect(calls('approve').at(-1)).toEqual(['u1', 'h2'])
  await press('Volver')
  await press('MR u1')
  expect((screen.getByRole('button', { name: 'Enviando…' }) as HTMLButtonElement).disabled).toBe(true)
  mac['mr'] = page([], { head: 'h2', approved: true })
  await act(async () => land({ ok: { done: true } }))
  await later(500)
  expect(screen.getByRole('contentinfo').textContent).toBe('Aprobada')
  await press('Volver')

  // The forge may take a while to say so.
  mac['approve'] = { ok: { done: true } }
  mac['mr'] = page([])
  await press('MR mineless')
  await press('Aprobar')
  // Approved, it is no longer among those listed, and the Mac knows no more of it.
  mac['mr'] = { ok: { page: { error: 'No longer listed' }, said: { error: 'No longer listed' } } }
  await press('Sí, aprobar')
  expect(screen.getByRole('alert').textContent).toBe('No longer listed')
  expect(screen.getByText('src/sizes.ts')).toBeTruthy()
  expect(screen.getByRole('contentinfo').textContent).toBe('Aprobada')
  expect(document.activeElement).toBe(screen.getByRole('contentinfo'))
  await press('Volver')
  mac['mr'] = page([])
  await press('MR own')
  expect(screen.queryByRole('contentinfo')).toBeNull()
  await press('Volver')
  mac['mr'] = page([], { head: undefined })
  await press('MR u1')
  expect(screen.queryByRole('contentinfo')).toBeNull()
  await press('Volver')

  // Refused while nobody looked.
  mac['mr'] = page([])
  mac['approve'] = () => new Promise((ok) => (land = ok))
  await press('MR late')
  await press('Aprobar')
  await press('Sí, aprobar')
  await press('Volver')
  await act(async () => land({ ok: { error: 'You may not approve it' } }))
  await press('MR late')
  expect(screen.getByRole('alert').textContent).toBe('You may not approve it')
})

it('a list that moves takes no press', async () => {
  mac['mrs'] = mrs({ review: [row('u1')] })
  mac['mr'] = page([said('a', { file: 'src/sizes.ts', line: 10 })])
  await boot()
  await press('MR')
  await later(61_000)
  mac['mrs'] = mrs({ review: [row('u2')] })
  hidden = true
  fireEvent(document, new Event('visibilitychange'))
  hidden = false
  fireEvent(document, new Event('visibilitychange'))
  await later(100)
  fireEvent.click(screen.getByRole('button', { name: 'MR u2' }))
  await later(100)
  expect(calls('mr')).toEqual([])
  await later(300)
  fireEvent.click(screen.getByRole('button', { name: 'MR u2' }))
  await later(100)
  expect(calls('mr')).toHaveLength(1)
  // What the MR brings has just come: nor there.
  fireEvent.click(screen.getByRole('button', { name: 'Contestar' }))
  expect(thread('src/sizes.ts:10').queryByRole('textbox')).toBeNull()
  await later(400)
  fireEvent.click(screen.getByRole('button', { name: 'Contestar' }))
  expect(thread('src/sizes.ts:10').getByRole('textbox')).toBeTruthy()
})

it('an MR is still there after the page is read again', async () => {
  mac['mrs'] = mrs({ review: [row('u1')] })
  mac['mr'] = page([said('a')])
  await open()
  cleanup()
  await boot()
  expect([screen.getByRole('heading', { level: 1 }).textContent, !!screen.getByText('About a')]).toEqual(['MR u1', true])
})

it('what is on its way says so, and only the first time', async () => {
  const works = (n: number): PhoneWork[] => Array.from({ length: n }, (_, i) => ({ id: `w${i}`, project: 'shop-web', title: `Work ${i}`, alive: true, state: 'needs-you', at: 1 }))
  let land!: (r: Said<unknown>) => void
  const pending = (): Promise<Said<unknown>> => new Promise((ok) => (land = ok))
  const lands = async (r: Said<unknown>): Promise<void> => {
    await act(async () => land(r))
    await later(500)
  }
  const look = () => screen.getByRole('button', { name: 'Volver a comprobar' }) as HTMLButtonElement
  mac['mrs'] = mac['mr'] = pending
  await boot()
  const place = () => within(screen.getByRole('navigation')).getAllByRole('button')[0]!.textContent
  expect(place()).toBe('Inicio')
  mac['now'] = { ok: { works: works(2), bots: [], lang: 'es' } }
  await later(3000)
  expect(place()).toBe('Inicio2 te esperan')
  await press('MR')
  expect(screen.getByRole('main').textContent).toBe('Leyendo…')
  await lands(mrs({ review: [row('u1')], mine: [row('calm')] }))
  expect(screen.getAllByRole('region').map((r) => r.getAttribute('aria-label'))).toEqual(['Te toca a ti', 'Esperando a otros'])
  await press('Volver a comprobar')
  expect(screen.queryByText('Leyendo…')).toBeNull()
  await lands(mrs({ review: [row('u1')] }))
  // Read a minute ago, to the millisecond, it is still good.
  const before = calls('mrs').length
  const at = Date.now() - 500
  vi.setSystemTime(at + 60_000)
  fireEvent(document, new Event('visibilitychange'))
  expect(calls('mrs')).toHaveLength(before)
  await later(0)

  await press('MR u1')
  expect(screen.getByRole('main').textContent).toBe('Leyendo…')
  expect(look().disabled).toBe(true)
  await lands({ silent: true })
  expect(screen.queryByText('Leyendo…')).toBeNull()
  await press('Volver a comprobar')
  await lands(page([]))
  await press('Volver a comprobar')
  expect(look().disabled).toBe(true)
  expect(screen.queryByText('Leyendo…')).toBeNull()
})

it('each thread shows its own line', async () => {
  mac['mrs'] = mrs({ review: [row('g1', { forge: 'gitlab' })] })
  const files: MrPageFile[] = [{ ...file, path: 'src/a.ts', oldPath: 'src/a.ts', lines: [{ kind: 'context', old: 1, new: 1, text: 'not this one' }] }, file, { ...file, path: 'src/new.ts', oldPath: 'src/old.ts' }]
  mac['mr'] = page(
    {
      threads: [
        said('first', { file: 'src/sizes.ts', line: 1, yourTurn: true }),
        said('cut', { file: 'src/sizes.ts', line: 9 }),
        said('moved', { file: 'src/old.ts', line: 10, side: 'old' }),
        said('new', { file: 'src/new.ts', line: 1 }),
        said('whole', { file: 'src/sizes.ts' }),
        said('loose')
      ],
      more: true
    },
    { files, about: { body: ' \n', at: iso(60) } }
  )
  await open('g1')
  expect(document.activeElement).not.toBe(screen.getByRole('button', { name: 'Aprobar' }))
  expect(screen.getByRole('banner').querySelector('p')!.textContent).toBe('acme/shop-web · marta')
  expect(document.querySelector('.ph-about')).toBeNull()
  expect(heads('Hilos')).toEqual(['src/sizes.ts:1Te toca responder', 'src/sizes.ts:9', 'src/old.ts:10', 'src/new.ts:1', 'src/sizes.ts', 'General'])
  const all = within(screen.getByRole('region', { name: 'Hilos' })).getAllByRole('article')
  expect(all.map((a) => [...a.querySelectorAll('.ph-code > span')].map((l) => l.textContent))).toEqual([[' import x'], [' const sizes = all'], [' const sizes = all', '−return sizes'], [' import x'], [], []])
  expect(all.map((a) => a.className)).toEqual(['ph-work you', ...Array(5).fill('ph-work')])
  expect(all[0]!.querySelector('.ph-said small')!.textContent).toBe('hace 9 min')
  expect(screen.getByText('Hay más: ábrelas en GitLab')).toBeTruthy()
  expect(heads('Archivos')).toEqual(['src/a.ts+2 −1', 'src/sizes.ts+2 −1', 'src/new.ts+2 −1'])
  expect(screen.queryByText(/^Demasiado grande/)).toBeNull()
  await press('Contestar', thread('src/sizes.ts:9'))
  const box = thread('src/sizes.ts:9').getByRole('textbox', { name: 'Responder' })
  fireEvent.change(box, { target: { value: '  ' } })
  expect((thread('src/sizes.ts:9').getByRole('button', { name: 'Enviar' }) as HTMLButtonElement).disabled).toBe(true)

  // Resolved, it is nobody's turn.
  mac['mr'] = page([said('done', { file: 'src/sizes.ts', line: 1, yourTurn: true, resolved: true })])
  await press('Volver a comprobar')
  expect(thread(/sizes.ts:1/).getByRole('heading').closest('article')!.className).toBe('ph-work')
  mac['mr'] = page([])
  await press('Volver a comprobar')
  expect(screen.queryByRole('region', { name: 'Hilos' })).toBeNull()
})

it('what goes on in one thread is not told in another', async () => {
  mac['mrs'] = mrs({ mine: [row('u1', { waiting: 1 })] })
  mac['mr'] = page([said('a', { file: 'src/sizes.ts', line: 10 }), said('b', { file: 'src/sizes.ts', line: 9 })])
  let land!: (r: Said<unknown>) => void
  mac['suggest'] = () => new Promise((ok) => (land = ok))
  await open()
  const [a, b] = ['src/sizes.ts:10', 'src/sizes.ts:9']
  await press('Que conteste la IA', thread(a!))
  expect(thread(a!).queryByRole('alert')).toBeNull()
  expect(thread(b!).getByRole('button', { name: 'Que conteste la IA' })).toBeTruthy()
  await act(async () => land({ ok: { text: 'It hides them.' } }))
  await later(500)
  expect(thread(a!).getByRole('button', { name: 'Volver a lo mío' })).toBeTruthy()
  expect(thread(b!).queryByRole('button', { name: 'Volver a lo mío' })).toBeNull()
  mac['reply'] = { ok: { error: 'You may not write here' } }
  await press('Enviar', thread(a!))
  expect(thread(a!).getByRole('alert')).toBeTruthy()
  expect(thread(b!).queryByRole('alert')).toBeNull()
  // Tried again, what it said before is no longer so.
  mac['reply'] = () => new Promise(() => {})
  await press('Enviar', thread(a!))
  expect(thread(a!).queryByRole('alert')).toBeNull()
})

it('approving one says nothing of another, nor takes the focus from where it is', async () => {
  mac['mrs'] = mrs({ review: [row('x1'), row('x2')] })
  mac['mr'] = page([])
  let land!: (r: Said<unknown>) => void
  mac['approve'] = () => new Promise((ok) => (land = ok))
  await open('x1')
  expect(screen.getByRole('contentinfo').getAttribute('tabindex')).toBe('-1')
  await press('Aprobar')
  screen.getByRole('button', { name: 'Volver' }).focus()
  await press('Volver a comprobar')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Volver' }))
  await press('Cancelar')
  // What comes under the finger by itself takes no press.
  await press('Aprobar')
  mac['mr'] = page([], { head: 'h2' })
  await later(500)
  fireEvent.click(screen.getByRole('button', { name: 'Volver a comprobar' }))
  await later(0)
  fireEvent.click(screen.getByRole('button', { name: 'Aprobar' }))
  await later(500)
  expect(screen.queryByRole('button', { name: 'Sí, aprobar' })).toBeNull()
  await press('Aprobar')
  await press('Sí, aprobar')
  await press('Volver')
  await press('MR x2')
  expect((screen.getByRole('button', { name: 'Aprobar' }) as HTMLButtonElement).disabled).toBe(false)
  await act(async () => land({ ok: { error: 'You may not approve it' } }))
  await later(500)
  expect(screen.getByRole('button', { name: 'Aprobar' })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
})
