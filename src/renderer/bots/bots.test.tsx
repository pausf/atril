// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest'
import type { Bot, BotResult, Bots, BotTurn, NotifyTarget } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'

beforeEach(() => {
  mockSystemTheme(false, true)
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
})
afterEach(() => {
  vi.unstubAllGlobals()
  cleanup()
})

const bot = (name: string, more: Partial<Bot> = {}): Bot => ({ id: name.toLowerCase(), name, waits: [], turns: [], ...more })
const turn = (text: string, more: Partial<BotTurn> = {}): BotTurn => ({ id: text, at: 0, by: 'me', text, state: 'completed', ...more })

async function open(data: Bots) {
  const user = userEvent.setup()
  mockApi({ workspaces: [workspace('w1', 'shop')] })
  const b = vi.mocked(window.atril.bots)
  const notices: ((to: NotifyTarget) => void)[] = []
  window.atril.notify.onOpen = (cb) => (notices.push(cb), () => undefined)
  b.get.mockResolvedValue(data)
  render(<App />)
  await user.click(await screen.findByRole('button', { name: /^Bots/ }))
  const area = within(await waitFor(() => document.querySelector<HTMLElement>('.bots')!))
  const set = async (d: Bots): Promise<void> => {
    b.get.mockResolvedValue(d)
    await act(async () => b.onChange.mock.calls.forEach(([cb]) => cb()))
  }
  return { user, b, area, set, notice: (id: string): Promise<void> => act(async () => notices.forEach((cb) => cb({ kind: 'bot', id }))) }
}
/** The browser does not send the page's own form. */
const submits = (form: Element): boolean => fireEvent.submit(form)
const held = <T,>(): [Promise<T>, (r: T) => void] => {
  let done!: (r: T) => void
  return [new Promise<T>((r) => (done = r)), done]
}
const ok = (...bots: Bot[]): Bots => ({ state: 'ok', bots })

it('a bot is talked to', async () => {
  const { user, b, area, set } = await open(ok(bot('Ada'), bot('Otto')))
  const box = (): HTMLTextAreaElement => area.getByRole('textbox', { name: /^Mensaje a/ })
  await area.findByText('Lo que le digas desde aquí, y lo que te conteste, se queda aquí.')
  expect(b.watch).toHaveBeenLastCalledWith(true)
  expect(area.getByRole('heading', { name: 'Bots' })).toBeTruthy()
  expect(area.getByText('Tus bots de OpenBot: habla con ellos, contesta a lo que pregunten y mira lo que hacen solos.')).toBeTruthy()
  expect(area.getByText('Gasta del plan que tenga este bot en OpenBot.')).toBeTruthy()
  expect(area.getByRole('textbox', { name: 'Mensaje a Ada' })).toBe(box())
  expect(box().placeholder).toBe('Pídele algo a Ada…  ⌘↩ envía')
  const sendIt = area.getByRole('button', { name: 'Enviar' })
  expect(sendIt).toHaveProperty('disabled', true)
  // The box waits to be chosen, and one nothing was written in sends nothing.
  expect(document.activeElement).not.toBe(box())
  submits(document.querySelector('.bot-box')!)
  expect(b.send).not.toHaveBeenCalled()
  await user.type(box(), '  ')
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect([(sendIt as HTMLButtonElement).disabled, b.send.mock.calls.length]).toEqual([true, 0])
  await user.clear(box())
  // It keeps what is written for each, sends once, and keeps it when it does not arrive.
  b.send.mockResolvedValueOnce({ error: 'OpenBot no responde.', detail: 'x' })
  await user.type(box(), 'mira el CI')
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(b.send).toHaveBeenLastCalledWith('ada', 'mira el CI')
  expect((await area.findByRole('alert')).textContent).toContain('OpenBot no responde.')
  await user.click(area.getByRole('button', { name: 'Cerrar aviso' }))
  expect(area.queryByRole('alert')).toBeNull()
  b.send.mockRejectedValueOnce(new Error('roto'))
  expect(submits(document.querySelector('.bot-box')!)).toBe(false)
  expect((await area.findByRole('alert')).textContent).toMatch(/^OpenBot no responde\..*roto$/)
  await user.click(screen.getByRole('button', { name: /^Otto/ }))
  expect([box().value, area.queryByRole('alert')]).toEqual(['', null])
  await user.click(screen.getByRole('button', { name: /^Ada/ }))
  expect(box().value).toBe('mira el CI')
  let done!: (r: BotResult) => void
  b.send.mockImplementationOnce(() => new Promise((r) => (done = r)))
  await user.click(area.getByRole('button', { name: 'Enviar' }))
  await user.type(box(), ' y luego')
  expect(area.getByRole('button', { name: 'Enviando…' })).toHaveProperty('disabled', true)
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(b.send).toHaveBeenCalledTimes(3)
  await act(async () => done({ ok: true }))
  expect(box().value).toBe('y luego')
  await user.clear(box())
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(b.send).toHaveBeenCalledTimes(3)

  const how = (): (string | null)[] => [...document.querySelectorAll('.bot-how')].map((e) => e.textContent)
  await set(ok(bot('Ada', { turns: [
    turn('a', { state: 'queued' }), turn('b', { state: 'running' }), turn('c', { state: 'failed' }), turn('d', { state: 'failed', error: 'sin sesión' }),
    turn('e', { state: 'interrupted', answer: 'a medias' }), turn('f', { state: 'cancelled', error: 'límite' }), turn('g', { state: 'lost' }), turn('h'),
    turn('i', { answer: 'Va **bien** <img src=x>', by: 'auto' }), turn('j', { answer: 'ok', by: 'routine' })
  ] }), bot('Otto')))
  expect(how()).toEqual(['En su cola', 'Trabajando en OpenBot…', 'Ha fallado', 'Ha fallado: sin sesión', 'Se ha parado', 'Se ha parado: límite', 'OpenBot ya no sabe nada de este mensaje.', 'Ha terminado sin decir nada.'])
  expect([...document.querySelectorAll('.bot-how')].map((e) => e.className)).toEqual(['bot-how', 'bot-how', 'bot-how wrong', 'bot-how wrong', 'bot-how', 'bot-how', 'bot-how wrong', 'bot-how'])
  expect(area.queryByText(/se queda aquí\.$/)).toBeNull()
  expect(area.getByText('bien').tagName).toBe('STRONG')
  // What a bot writes is never a page.
  expect(document.querySelector('.bots img')).toBeNull()
  expect([...document.querySelectorAll('.bot-me .tag')].map((e) => e.textContent)).toEqual(['Una automatización', 'Su rutina'])
  expect(screen.getByRole('button', { name: /^Ada/ }).textContent).toContain('Trabajando…')
  await user.click(screen.getByRole('button', { name: 'Skills' }))
  expect(b.watch).toHaveBeenLastCalledWith(false)
}, 30_000)

it('what a bot asks is answered', async () => {
  const ask = { id: 'p', kind: 'ask' as const, questions: [{ id: 'one', question: '¿Cuál?', detail: 'Para hoy', options: [{ label: 'Debug', description: 'lenta' }, { label: 'Release' }], several: false }, { id: 'many', question: '¿Días?', options: [{ label: 'Lunes' }, { label: 'Viernes' }], several: true }, { id: 'free', question: 'Di', options: [], several: false }] }
  const { user, b, area, set, notice } = await open(ok(bot('Ada'), bot('Otto', { waits: [ask] })))
  // The one that waits comes first, and the rail says it.
  await area.findByRole('region', { name: 'Otto te pregunta' })
  expect(screen.getByRole('button', { name: 'Bots: 1 te necesita' })).toBeTruthy()
  expect(screen.getByRole('button', { name: /^Otto/ }).textContent).toContain('Te necesita')
  // Once on screen it stays: neither another that asks nor its own answer moves the person away.
  await set(ok(bot('Ada', { waits: [ask] }), bot('Otto')))
  expect(area.queryByRole('region', { name: 'Ada' })).toBeNull()
  await set(ok(bot('Ada'), bot('Otto', { waits: [ask] })))
  const card = within(area.getByRole('region', { name: 'Otto te pregunta' }))
  const reply = card.getByRole('button', { name: 'Contestar' })
  expect(reply).toHaveProperty('disabled', true)
  expect(card.getByRole('textbox', { name: 'Tu respuesta' })).toBeTruthy()
  // What comes with it, and nothing where there is none.
  expect([...document.querySelectorAll('.bot-wait p, .bot-wait small')].map((e) => e.outerHTML)).toEqual(['<p>Para hoy</p>', '<small>lenta</small>'])
  await user.click(card.getByRole('radio', { name: /Debug/ }))
  await user.click(card.getByRole('radio', { name: /Release/ }))
  await user.click(card.getByRole('checkbox', { name: 'Lunes' }))
  await user.click(card.getByRole('checkbox', { name: 'Viernes' }))
  await user.click(card.getByRole('checkbox', { name: 'Lunes' }))
  await user.type(card.getByRole('textbox'), '  ')
  expect(reply).toHaveProperty('disabled', true)
  await user.type(card.getByRole('textbox'), 'vale')
  await user.click(reply)
  expect(b.answer).toHaveBeenCalledWith('otto', 'p', { one: ['Release'], many: ['Viernes'], free: ['vale'] })
  // It is not sent twice while it goes.
  const [going, went] = held<BotResult>()
  b.answer.mockReturnValueOnce(going)
  await user.click(reply)
  expect(reply).toHaveProperty('disabled', true)
  await act(async () => went({ ok: true }))
  expect(reply).toHaveProperty('disabled', false)

  await set(ok(bot('Ada', { waits: [{ id: 'a', kind: 'allow', what: 'command', command: 'rm -rf dist', cwd: '/x', reason: 'limpiar', writes: '/y', permissions: 'red' }, { id: 'a2', kind: 'allow', what: 'file-change', writes: '/z' }, { id: 's', kind: 'there', inOpenBot: true }] }), bot('Otto')))
  await notice('ada')
  const [first, second] = await area.findAllByRole('region', { name: 'Ada te pide permiso' })
  const allow = within(first!)
  expect(allow.getByText('Ada te pide permiso').tagName).toBe('B')
  expect(allow.getByText('rm -rf dist').tagName).toBe('PRE')
  expect([...first!.querySelectorAll('dl > div')].map((e) => e.textContent)).toEqual(['TipoEjecutar una orden', 'Carpeta/x', 'Escribe en/y', 'Motivolimpiar', 'Permisosred'])
  // One with no command says what it is, and only what it came with.
  expect([second!.querySelector('pre')!.textContent, ...[...second!.querySelectorAll('dl > div')].map((e) => e.textContent)]).toEqual(['Cambiar ficheros', 'Escribe en/z'])
  expect(area.getByText('Esto solo se contesta en OpenBot: puede ser una contraseña o algo de su navegador.')).toBeTruthy()
  await user.click(allow.getByRole('button', { name: 'Denegar' }))
  expect(b.allow).toHaveBeenLastCalledWith('ada', 'a', false)
  b.allow.mockResolvedValueOnce({ error: 'Esa solo se contesta en OpenBot.', inOpenBot: true })
  await user.click(allow.getByRole('button', { name: 'Permitir' }))
  expect(b.allow).toHaveBeenLastCalledWith('ada', 'a', true)
  const only = await area.findByRole('alert')
  expect(within(only).queryByText('Ver detalle')).toBeNull()
  await user.click(within(only).getByRole('button', { name: 'Abrir OpenBot' }))
  await user.click(within(area.getByRole('region', { name: 'Te espera en OpenBot.' })).getByRole('button', { name: 'Abrir OpenBot' }))
  expect(b.open.mock.calls).toEqual([[], []])
}, 30_000)

it('its routines are run and paused', async () => {
  const { user, b, area } = await open(ok(bot('Ada')))
  expect((await area.findByText('nada todavía')).tagName).toBe('SMALL')
  const all = [{ id: 'r1', name: 'Dependencias', instruction: 'mira', active: true, schedule: { kind: 'weekdays' as const, time: '09:00' } }, { id: 'r2', name: 'Rara', instruction: 'x', active: false }, { id: 'r3', name: 'Semana', instruction: 'x', active: false, schedule: { kind: 'weekly' as const, weekday: 5, time: '14:00' } }, { id: 'r4', name: 'Diaria', instruction: 'x', active: false, schedule: { kind: 'daily' as const, time: '08:00' } }, { id: 'r5', name: 'Horaria', instruction: 'x', active: false, schedule: { kind: 'hourly' as const, minute: 5 } }]
  b.routines.mockResolvedValue(all)
  await user.click(area.getByText('Lo que hace solo'))
  await user.click(area.getByRole('button', { name: 'Nueva rutina' }))
  await user.click(area.getByRole('button', { name: 'Cancelar' }))
  await user.click(area.getByRole('button', { name: 'Nueva rutina' }))
  const create = area.getByRole('button', { name: 'Crear' })
  expect(area.getByLabelText<HTMLTextAreaElement>('Qué tiene que hacer').value).toBe('')
  await user.type(area.getByLabelText('Qué tiene que hacer'), 'Repasa')
  await user.type(area.getByLabelText('Nombre'), ' ')
  expect(create).toHaveProperty('disabled', true)
  await user.clear(area.getByLabelText('Nombre'))
  await user.type(area.getByLabelText('Nombre'), 'Repaso')
  await user.clear(area.getByLabelText('Qué tiene que hacer'))
  await user.type(area.getByLabelText('Qué tiene que hacer'), ' ')
  expect(create).toHaveProperty('disabled', true)
  await user.clear(area.getByLabelText('Qué tiene que hacer'))
  await user.type(area.getByLabelText('Qué tiene que hacer'), 'Repasa')
  const when = area.getByLabelText<HTMLSelectElement>('Cuándo')
  expect([when.value, ...[...when.options].map((o) => o.text)]).toEqual(['weekdays', 'De lunes a viernes', 'Todos los días', 'Una vez a la semana', 'Cada hora'])
  expect(area.queryByLabelText('Día')).toBeNull()
  await user.selectOptions(area.getByLabelText('Cuándo'), 'Una vez a la semana')
  await user.selectOptions(area.getByLabelText('Día'), 'viernes')
  b.addRoutine.mockResolvedValueOnce({ error: 'OpenBot ha dicho que no: x' })
  await user.click(create)
  expect((await area.findByRole('alert')).textContent).toContain('OpenBot ha dicho que no: x')
  expect(submits(document.querySelector('.bot-routines form')!)).toBe(false)
  expect(b.addRoutine).toHaveBeenLastCalledWith('ada', { name: 'Repaso', instruction: 'Repasa', schedule: { kind: 'weekly', weekday: 5, time: '09:00' } })
  await area.findByRole('button', { name: 'Nueva rutina' })
  expect([...document.querySelectorAll('.bot-routines li small')].map((e) => e.textContent)).toEqual(['De lunes a viernes a las 09:00', 'A su hora', 'Cada viernes a las 14:00', 'Cada día a las 08:00', 'Cada hora, en el minuto 5'])
  expect(area.getByText('1 activa')).toBeTruthy()
  expect(area.getAllByText('Ejecutar ahora')).toHaveLength(5)
  expect(area.getByText('Cada vez que se lanza una, gasta del plan de este bot.')).toBeTruthy()
  // Nothing else is pressed while one goes.
  const [going, went] = held<BotResult>()
  b.turnRoutine.mockReturnValueOnce(going)
  b.routines.mockResolvedValue(all.map((r) => ({ ...r, active: r.id !== 'r1' })))
  await user.click(area.getByRole('switch', { name: 'Dependencias' }))
  expect(area.getAllByRole('switch').map((e) => (e as HTMLButtonElement).disabled)).toEqual(Array(5).fill(true))
  await act(async () => went({ ok: true }))
  expect(await area.findByText('4 activas')).toBeTruthy()
  expect(area.getAllByRole('switch').map((e) => (e as HTMLButtonElement).disabled)).toEqual(Array(5).fill(false))
  expect(b.turnRoutine).toHaveBeenLastCalledWith('ada', 'r1', false)
  await user.click(area.getByRole('button', { name: 'Ejecutar «Rara» ahora' }))
  expect(b.runRoutine).toHaveBeenLastCalledWith('ada', 'r2', 'Rara')
  for (const [every, schedule] of [['Cada hora', { kind: 'hourly', minute: 0 }], ['Todos los días', { kind: 'daily', time: '08:30' }]] as const) {
    await user.click(area.getByRole('button', { name: 'Nueva rutina' }))
    await user.type(area.getByLabelText('Nombre'), 'x')
    await user.type(area.getByLabelText('Qué tiene que hacer'), 'y')
    await user.selectOptions(area.getByLabelText('Cuándo'), every)
    expect(area.queryByLabelText('Hora') === null).toBe(every === 'Cada hora')
    if (every !== 'Cada hora') fireEvent.change(area.getByLabelText('Hora'), { target: { value: '08:30' } })
    await user.click(area.getByRole('button', { name: 'Crear' }))
    expect(b.addRoutine).toHaveBeenLastCalledWith('ada', { name: 'x', instruction: 'y', schedule })
    await area.findByRole('button', { name: 'Nueva rutina' })
  }
}, 30_000)

it('an answer becomes a task', async () => {
  const { user, area } = await open(ok(bot('Ada', { turns: [turn('mira', { answer: `Falta un test ${'x'.repeat(2000)}` })] })))
  await user.click(await area.findByRole('button', { name: 'Crear tarea' }))
  const dialog = within(await screen.findByRole('dialog'))
  // A long one, cut to what a task takes.
  expect(dialog.getAllByRole('textbox').map((e) => (e as HTMLTextAreaElement).value)).toContain(`Falta un test ${'x'.repeat(1986)}`)
})

it('it says why there are none', async () => {
  const { user, b, area, set } = await open({ state: 'missing' })
  const heading = await area.findByRole('heading', { name: 'Tu primer bot, en tres pasos' })
  expect(heading.nextElementSibling?.textContent).toBe('Tus bots viven en OpenBot, una aplicación aparte. Cuando tengas uno, aparece aquí solo.')
  const steps = () => area.getAllByRole('listitem').map((e) => e.textContent)
  const [open1, open2, enter] = ['Ábrelo, inicia sesión y crea un bot', 'Si ya tienes uno, OpenBot tiene que estar abierto.', 'Deja entrar a AtrilEn OpenBot, abre los ajustes del bot, «Permissions», y activa «Local scripts».']
  expect(steps()).toEqual(['Instala OpenBotEs de otra empresa: gratis para uso personal y con licencia de pago en el trabajo.', open1, enter])
  expect(area.getAllByRole('button').map((e) => e.textContent)).toEqual(['Descargar OpenBot'])
  await user.click(area.getByRole('button', { name: 'Descargar OpenBot' }))
  // Installed, opened before or not: the first is done, and the other two are never told apart.
  for (const data of [{ state: 'missing' as const, installed: true as const }, { state: 'off' as const }]) {
    await set(data)
    expect(steps()).toEqual(['Instala OpenBotHecho', open1! + open2!, enter])
    expect(area.getAllByRole('button').map((e) => e.textContent)).toEqual(['Nuevo bot', 'Abrir OpenBot'])
  }
  await user.click(area.getByRole('button', { name: 'Abrir OpenBot' }))
  await set({ state: 'error', detail: 'HTTP 500' })
  expect(area.getByRole('alert').textContent).toContain('OpenBot no responde.')
  expect(area.getByText('Hasta que lo haga, no puedes ver tus bots aquí.')).toBeTruthy()
  await user.click(area.getByRole('button', { name: 'Abrir OpenBot' }))
  expect(b.open.mock.calls).toEqual([[true], [], []])
  await set(ok(bot('Ada')))
  expect(area.getByRole('region', { name: 'Ada' })).toBeTruthy()
  await user.click(area.getByRole('button', { name: 'Abrir OpenBot' }))
  expect(b.open).toHaveBeenCalledTimes(4)
  // Atril itself could not answer.
  b.get.mockRejectedValue(new Error('EISDIR'))
  await act(async () => b.onChange.mock.calls.forEach(([cb]) => cb()))
  expect(area.getByRole('alert').textContent).toMatch(/^OpenBot no responde\..*EISDIR$/)
})

it('the last thing said is in sight', async () => {
  const had = Element.prototype.scrollIntoView
  const seen = vi.fn()
  Element.prototype.scrollIntoView = seen
  onTestFinished(() => void (Element.prototype.scrollIntoView = had))
  const { set } = await open(ok(bot('Ada', { turns: [turn('a')] })))
  await waitFor(() => expect(seen).toHaveBeenLastCalledWith({ block: 'end' }))
  const before = seen.mock.calls.length
  await set(ok(bot('Ada', { turns: [turn('a')] })))
  expect(seen).toHaveBeenCalledTimes(before)
  await set(ok(bot('Ada', { turns: [turn('a')], waits: [{ id: 's', kind: 'there', inOpenBot: true }] })))
  expect(seen).toHaveBeenCalledTimes(before + 1)
  expect(screen.queryByText(/se queda aquí\.$/)).toBeNull()
})

it('its routines are there from the start, or why not', async () => {
  const first = await open(ok(bot('Ada')))
  expect(first.b.routines).toHaveBeenCalledWith('ada')
  cleanup()
  const { user, b, area } = await open(ok(bot('Ada'), bot('Otto'), bot('Vera')))
  await area.findByText('nada todavía')
  expect(document.querySelector('.bot-routines .wrong')).toBeNull()
  b.routines.mockResolvedValueOnce({ error: 'OpenBot está cerrado' })
  await user.click(screen.getByRole('button', { name: /^Otto/ }))
  await waitFor(() => expect(document.querySelector('.bot-routines .wrong')?.textContent).toBe('OpenBot está cerrado'))
  expect(document.querySelectorAll('.bot-routines li')).toHaveLength(0)
  // As it opens it is for the days of work.
  await user.click(area.getByText('Lo que hace solo'))
  await user.click(area.getByRole('button', { name: 'Nueva rutina' }))
  await user.type(area.getByLabelText('Nombre'), 'x')
  await user.type(area.getByLabelText('Qué tiene que hacer'), 'y')
  await user.click(area.getByRole('button', { name: 'Crear' }))
  expect(b.addRoutine).toHaveBeenLastCalledWith('otto', { name: 'x', instruction: 'y', schedule: { kind: 'weekdays', time: '09:00' } })
  b.routines.mockRejectedValueOnce(new Error('x'))
  await user.click(screen.getByRole('button', { name: /^Vera/ }))
  await waitFor(() => expect(document.querySelector('.bot-routines .wrong')?.textContent).toBe('OpenBot no responde.'))
})

it('a notice leads to its bot, once', async () => {
  const waits: Bot['waits'] = [{ id: 's', kind: 'there', inOpenBot: true }]
  const { user, b, area, notice, set } = await open(ok(bot('Ada'), bot('Otto', { waits }), bot('Vera', { waits })))
  await area.findByRole('region', { name: 'Otto' })
  expect(screen.getByRole('button', { name: 'Bots: 2 te necesitan' })).toBeTruthy()
  await set(ok(bot('Ada'), bot('Otto', { waits }), bot('Vera')))
  expect(screen.getByRole('button', { name: 'Bots: 1 te necesita' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Skills' }))
  await notice('ada')
  expect(await screen.findByRole('region', { name: 'Ada' })).toBeTruthy()
  // Coming back by the rail begins again at the one that waits.
  await user.click(screen.getByRole('button', { name: 'Skills' }))
  const off = vi.fn()
  b.onChange.mockReturnValue(off)
  await user.click(screen.getByRole('button', { name: /^Bots/ }))
  expect(await screen.findByRole('region', { name: 'Otto' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Skills' }))
  expect(off).toHaveBeenCalledTimes(1)
})

it('no answer wears a face in bots', async () => {
  const { area } = await open(ok(bot('Ada', { turns: [turn('mira', { answer: 'Hecho' })] })))
  await area.findByText('Hecho')
  expect(document.querySelectorAll('.bot-answer')).toHaveLength(1)
  expect(document.querySelector('.bot-answer .bot-face')).toBeNull()
})
