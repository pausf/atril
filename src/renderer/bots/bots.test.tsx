// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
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
const ok = (...bots: Bot[]): Bots => ({ state: 'ok', bots })

it('a bot is talked to', async () => {
  const { user, b, area, set } = await open(ok(bot('Ada'), bot('Otto')))
  const box = (): HTMLTextAreaElement => area.getByRole('textbox', { name: /^Mensaje a/ })
  await area.findByText('Lo que le digas desde aquí, y lo que te conteste, se queda aquí.')
  expect(b.watch).toHaveBeenLastCalledWith(true)
  // It keeps what is written for each, sends once, and keeps it when it does not arrive.
  b.send.mockResolvedValueOnce({ error: 'OpenBot no responde.', detail: 'x' })
  await user.type(box(), 'mira el CI')
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(b.send).toHaveBeenLastCalledWith('ada', 'mira el CI')
  expect((await area.findByRole('alert')).textContent).toContain('OpenBot no responde.')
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
  expect(b.send).toHaveBeenCalledTimes(2)
  await act(async () => done({ ok: true }))
  expect(box().value).toBe('y luego')
  await user.clear(box())
  await user.keyboard('{Meta>}{Enter}{/Meta}')
  expect(b.send).toHaveBeenCalledTimes(2)

  const how = (): (string | null)[] => [...document.querySelectorAll('.bot-how')].map((e) => e.textContent)
  await set(ok(bot('Ada', { turns: [
    turn('a', { state: 'queued' }), turn('b', { state: 'running' }), turn('c', { state: 'failed' }), turn('d', { state: 'failed', error: 'sin sesión' }),
    turn('e', { state: 'interrupted', answer: 'a medias' }), turn('f', { state: 'cancelled', error: 'límite' }), turn('g', { state: 'lost' }), turn('h'),
    turn('i', { answer: 'Va **bien** <img src=x>', by: 'auto' }), turn('j', { answer: 'ok', by: 'routine' })
  ] }), bot('Otto')))
  expect(how()).toEqual(['En su cola', 'Trabajando en OpenBot…', 'Ha fallado', 'Ha fallado: sin sesión', 'Se ha parado', 'Se ha parado: límite', 'OpenBot ya no sabe nada de este mensaje.', 'Ha terminado sin decir nada.'])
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

  await set(ok(bot('Ada', { waits: [{ id: 'a', kind: 'allow', what: 'command', command: 'rm -rf dist', cwd: '/x', reason: 'limpiar', writes: '/y', permissions: 'red' }, { id: 's', kind: 'there', inOpenBot: true }] }), bot('Otto')))
  await notice('ada')
  const allow = within(await area.findByRole('region', { name: 'Ada te pide permiso' }))
  expect(allow.getByText('rm -rf dist').tagName).toBe('PRE')
  expect([...document.querySelectorAll('.bot-wait dl > div')].map((e) => e.textContent)).toEqual(['TipoEjecutar una orden', 'Carpeta/x', 'Escribe en/y', 'Motivolimpiar', 'Permisosred'])
  await user.click(allow.getByRole('button', { name: 'Denegar' }))
  expect(b.allow).toHaveBeenLastCalledWith('ada', 'a', false)
  b.allow.mockResolvedValueOnce({ error: 'Esa solo se contesta en OpenBot.', inOpenBot: true })
  await user.click(allow.getByRole('button', { name: 'Permitir' }))
  expect(b.allow).toHaveBeenLastCalledWith('ada', 'a', true)
  await user.click(within(await area.findByRole('alert')).getByRole('button', { name: 'Abrir OpenBot' }))
  await user.click(within(area.getByRole('region', { name: 'Te espera en OpenBot.' })).getByRole('button', { name: 'Abrir OpenBot' }))
  expect(b.open).toHaveBeenCalledTimes(2)
}, 30_000)

it('its routines are run and paused', async () => {
  const { user, b, area } = await open(ok(bot('Ada')))
  const all = [{ id: 'r1', name: 'Dependencias', instruction: 'mira', active: true, schedule: { kind: 'weekdays' as const, time: '09:00' } }, { id: 'r2', name: 'Rara', instruction: 'x', active: false }, { id: 'r3', name: 'Semana', instruction: 'x', active: false, schedule: { kind: 'weekly' as const, weekday: 5, time: '14:00' } }, { id: 'r4', name: 'Diaria', instruction: 'x', active: false, schedule: { kind: 'daily' as const, time: '08:00' } }, { id: 'r5', name: 'Horaria', instruction: 'x', active: false, schedule: { kind: 'hourly' as const, minute: 5 } }]
  b.routines.mockResolvedValue(all)
  await user.click(area.getByText('Lo que hace solo'))
  await user.click(area.getByRole('button', { name: 'Nueva rutina' }))
  await user.click(area.getByRole('button', { name: 'Cancelar' }))
  await user.click(area.getByRole('button', { name: 'Nueva rutina' }))
  const create = area.getByRole('button', { name: 'Crear' })
  await user.type(area.getByLabelText('Nombre'), 'Repaso')
  expect(create).toHaveProperty('disabled', true)
  await user.type(area.getByLabelText('Qué tiene que hacer'), 'Repasa')
  await user.selectOptions(area.getByLabelText('Cuándo'), 'Una vez a la semana')
  await user.selectOptions(area.getByLabelText('Día'), 'viernes')
  b.addRoutine.mockResolvedValueOnce({ error: 'OpenBot ha dicho que no: x' })
  await user.click(create)
  expect((await area.findByRole('alert')).textContent).toContain('OpenBot ha dicho que no: x')
  await user.click(area.getByRole('button', { name: 'Crear' }))
  expect(b.addRoutine).toHaveBeenLastCalledWith('ada', { name: 'Repaso', instruction: 'Repasa', schedule: { kind: 'weekly', weekday: 5, time: '09:00' } })
  await area.findByRole('button', { name: 'Nueva rutina' })
  expect([...document.querySelectorAll('.bot-routines li small')].map((e) => e.textContent)).toEqual(['De lunes a viernes a las 09:00', 'A su hora', 'Cada viernes a las 14:00', 'Cada día a las 08:00', 'Cada hora, en el minuto 5'])
  expect(area.getByText('1 activa')).toBeTruthy()
  expect(area.getByText('Cada vez que se lanza una, gasta del plan de este bot.')).toBeTruthy()
  await user.click(area.getByRole('switch', { name: 'Dependencias' }))
  expect(b.turnRoutine).toHaveBeenLastCalledWith('ada', 'r1', false)
  await user.click(area.getByRole('button', { name: 'Ejecutar «Rara» ahora' }))
  expect(b.runRoutine).toHaveBeenLastCalledWith('ada', 'r2', 'Rara')
  for (const [every, schedule] of [['Cada hora', { kind: 'hourly', minute: 0 }], ['Todos los días', { kind: 'daily', time: '09:00' }]] as const) {
    await user.click(area.getByRole('button', { name: 'Nueva rutina' }))
    await user.type(area.getByLabelText('Nombre'), 'x')
    await user.type(area.getByLabelText('Qué tiene que hacer'), 'y')
    await user.selectOptions(area.getByLabelText('Cuándo'), every)
    expect(area.queryByLabelText('Hora') === null).toBe(every === 'Cada hora')
    await user.click(area.getByRole('button', { name: 'Crear' }))
    expect(b.addRoutine).toHaveBeenLastCalledWith('ada', { name: 'x', instruction: 'y', schedule })
    await area.findByRole('button', { name: 'Nueva rutina' })
  }
}, 30_000)

it('an answer becomes a task', async () => {
  const { user, area } = await open(ok(bot('Ada', { turns: [turn('mira', { answer: 'Falta un test' })] })))
  await user.click(await area.findByRole('button', { name: 'Crear tarea' }))
  const dialog = within(await screen.findByRole('dialog'))
  expect(dialog.getAllByRole('textbox').map((e) => (e as HTMLTextAreaElement).value).join()).toContain('Falta un test')
})

it('it says why there are none', async () => {
  const { user, b, area, set } = await open({ state: 'missing' })
  await area.findByRole('heading', { name: 'OpenBot no está en este Mac' })
  await user.click(area.getByRole('button', { name: 'Ver OpenBot' }))
  await set({ state: 'off' })
  expect(area.getByRole('heading', { name: 'Todavía no veo tus bots' })).toBeTruthy()
  expect(area.getAllByRole('listitem').map((e) => e.textContent)).toEqual(['OpenBot está cerrado. Ábrelo y aparecen aquí.', 'Ningún bot deja entrar a Atril. En OpenBot, abre los ajustes del bot, «Permissions», y activa «Local scripts».'])
  await user.click(area.getByRole('button', { name: 'Abrir OpenBot' }))
  await set({ state: 'error', detail: 'HTTP 500' })
  expect(area.getByRole('alert').textContent).toContain('OpenBot no responde.')
  await user.click(area.getByRole('button', { name: 'Abrir OpenBot' }))
  expect(b.open).toHaveBeenCalledTimes(3)
  await set(ok(bot('Ada')))
  expect(area.getByRole('region', { name: 'Ada' })).toBeTruthy()
})
