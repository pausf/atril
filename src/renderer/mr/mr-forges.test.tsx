// @vitest-environment jsdom
import { createElement } from 'react'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ForgeId, MrItem, MrLists, UiState } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme } from '../mockApi'

const NOW = Date.now()
const mr = (forge: ForgeId, n: number, title: string, o: Partial<MrItem> = {}): MrItem => ({
  forge,
  url: `https://${forge}.com/a/web/pull/${n}`,
  title,
  project: 'a/web',
  author: 'ana',
  updatedAt: new Date(NOW - n * 3_600_000).toISOString(),
  ...o
})
const HUB = mr('github', 1, 'Uno hub')
const LAB = mr('gitlab', 2, 'Uno lab')
const HUB_MINE = mr('github', 3, 'Mío hub', { ci: 'pass', mergeable: true })
const LAB_MINE = mr('gitlab', 4, 'Mío lab')
const LAB_FOLLOWED = mr('gitlab', 5, 'Sigo lab')
const lists = (o: Partial<MrLists> = {}): MrLists => ({
  connected: ['github', 'gitlab'],
  review: [HUB, LAB],
  mine: [HUB_MINE, LAB_MINE],
  following: [LAB_FOLLOWED],
  more: { mine: [], review: ['github', 'gitlab'], following: [] },
  errors: [],
  ...o
})

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

async function open(mrs = lists(), ui: Partial<UiState> = {}, before: () => void = () => undefined) {
  const api = mockApi({ mrs, ui })
  before()
  const user = userEvent.setup()
  render(createElement(App))
  const enter = async (): Promise<void> => user.click(await screen.findByRole('button', { name: /^MR/ }))
  await enter()
  return { api, user, enter }
}
const group = (): Promise<HTMLElement> => screen.findByRole('group', { name: 'Ver las MR de' })
/** Each button of the group, a star on the pressed one. */
const choices = async (): Promise<string[]> =>
  within(await group())
    .getAllByRole('button')
    .map((b) => `${b.textContent}${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}`)
const choice = async (name: RegExp): Promise<HTMLElement> => within(await group()).getByRole('button', { name })
const all = (selector: string): string[] => [...document.querySelectorAll(selector)].map((e) => e.textContent!)
const titles = (): string[] => all('.mr-row .s')
const sections = (): string[] => all('.tgroup h2 button').map((s) => s.replace('▾', ''))
const always = (): string | undefined => screen.queryByRole('button', { name: /^Abrir siempre en / })?.textContent ?? undefined

it('each forge can be seen alone', async () => {
  const { user } = await open()
  expect(await choices()).toEqual(['Todas 5*', 'GitLab 3', 'GitHub 2'])
  const whole = ['Te toca a ti 2', 'Esperando a otros 1', 'Listas para fusionar 1', 'Sigo 1']
  expect([sections(), screen.queryByRole('button', { name: 'Puntuar las 4 que faltan' }) !== null, all('.mr-screen .f-note').filter((n) => n.startsWith('Hay más'))]).toEqual([whole, true, ['Hay más: ábrelas en GitHub', 'Hay más: ábrelas en GitLab']])

  await user.click(await choice(/^GitLab/))
  expect(await choices()).toEqual(['Todas 5', 'GitLab 3*', 'GitHub 2'])
  expect(sections()).toEqual(['Te toca a ti 1', 'Esperando a otros 1', 'Listas para fusionar 0', 'Sigo 1'])
  expect(titles()).toEqual(['Uno lab', 'Mío lab', 'Sigo lab'])
  expect([screen.queryByRole('button', { name: 'Puntuar las 2 que faltan' }) !== null, all('.mr-screen .f-note').filter((n) => n.startsWith('Hay más'))]).toEqual([true, ['Hay más: ábrelas en GitLab']])
  // J/K go through the ones of this forge alone.
  await user.click(screen.getByText('Uno lab'))
  expect(await screen.findByText('1 de 3 · J/K')).toBeTruthy()
  await user.keyboard('j')
  expect(await screen.findByRole('heading', { name: 'Mío lab' })).toBeTruthy()
  await user.click(screen.getByRole('button', { name: '‹ Tus MR' }))
  await user.click(await choice(/^Todas/))
  expect([sections(), titles().length]).toEqual([whole, 5])

  // A forge that could not be read has no number, nor has «Todas»; its problem stays whatever is chosen.
  cleanup()
  const broken = await open(lists({ errors: [{ forge: 'gitlab', error: 'GitLab está fallando.', detail: '', fix: 'retry' }] }))
  expect(await choices()).toEqual(['Todas*', 'GitLab', 'GitHub 2'])
  await broken.user.click(await choice(/^GitHub/))
  expect(screen.getByRole('alert').textContent).toContain('GitLab está fallando.')
  // An empty section says so only where all that is in sight was read.
  expect(screen.getAllByText('Nada por aquí.').length).toBe(1)
  await broken.user.click(await choice(/^GitLab/))
  expect(screen.queryByText('Nada por aquí.')).toBeNull()

  // With no forge there is nothing to choose.
  cleanup()
  await open(lists({ connected: [], review: [], mine: [], following: [] }))
  await screen.findByRole('button', { name: 'Conectar GitHub' })
  expect(screen.queryByRole('group', { name: 'Ver las MR de' })).toBeNull()
})

it('the forge that is missing is connected from here', async () => {
  for (const [has, lacks, name] of [
    ['gitlab', 'github', 'GitHub'],
    ['github', 'gitlab', 'GitLab']
  ] as const) {
    const { user } = await open(lists({ connected: [has], review: [], mine: [mr(has, 1, 'Mía')], following: [] }))
    const connect = await choice(new RegExp(`^${name} Conectar$`))
    expect([connect.textContent, connect.hasAttribute('aria-pressed')]).toEqual([`${name} Conectar`, false])
    await user.click(connect)
    await screen.findByRole('heading', { name: 'Ajustes', level: 1 })
    await waitFor(() => expect(document.querySelector(`[aria-controls="forge-${lacks}-body"]`)?.getAttribute('aria-expanded')).toBe('true'))
    cleanup()
  }
})

it('together, each row says whose it is', async () => {
  const { user } = await open()
  await group()
  const small = (): string[] => all('.mr-row small')
  expect(small().slice(0, 2)).toEqual(['GitHub · ana te pide revisión · a/web', 'GitLab · ana te pide revisión · a/web'])
  await user.click(await choice(/^GitLab/))
  expect(small()[0]).toBe('ana te pide revisión · a/web')
  cleanup()
  await open(lists({ connected: ['gitlab'], review: [LAB], mine: [], following: [] }))
  await group()
  expect(small()).toEqual(['ana te pide revisión · a/web'])
})

it('the person says which one it opens on', async () => {
  const { api, user, enter } = await open()
  const leaveAndReturn = async (): Promise<void> => {
    await user.click(screen.getByRole('button', { name: /^Tareas/ }))
    await enter()
    await group()
  }
  const pressed = async (): Promise<string> => (await choices()).find((c) => c.endsWith('*'))!
  expect([await pressed(), always()]).toEqual(['Todas 5*', undefined])
  await user.click(await choice(/^Todas/))
  expect(always()).toBeUndefined()
  // Chosen but not kept: the next time it is «Todas» again.
  await user.click(await choice(/^GitLab/))
  expect(always()).toBe('Abrir siempre en GitLab')
  await leaveAndReturn()
  expect([await pressed(), always()]).toEqual(['Todas 5*', undefined])

  await user.click(await choice(/^GitLab/))
  await user.click(screen.getByRole('button', { name: 'Abrir siempre en GitLab' }))
  expect(always()).toBeUndefined()
  // The one pressed is gone: the focus goes to what it was about.
  expect(document.activeElement).toBe(await choice(/^GitLab/))
  expect(api.ui.set).toHaveBeenLastCalledWith({ mrForge: 'gitlab' })
  await leaveAndReturn()
  expect([await pressed(), always()]).toEqual(['GitLab 3*', undefined])
  // Back to «Todas» as the default.
  await user.click(await choice(/^Todas/))
  await user.click(screen.getByRole('button', { name: 'Abrir siempre en Todas' }))
  expect(always()).toBeUndefined()
  // None kept, that is what «Todas» is.
  expect(api.ui.set).toHaveBeenLastCalledWith({ mrForge: undefined })
  await leaveAndReturn()
  expect(await pressed()).toBe('Todas 5*')

  // A default that is not connected shows «Todas» and is not forgotten.
  cleanup()
  const without = await open(lists({ connected: ['gitlab'], review: [LAB], mine: [], following: [] }), { mrForge: 'github' })
  await group()
  expect([await pressed(), always()]).toEqual(['Todas 1*', undefined])
  expect(without.api.ui.set).not.toHaveBeenCalledWith(expect.objectContaining({ mrForge: expect.anything() }))
  await without.user.click(await choice(/^Todas/))
  expect(always()).toBe('Abrir siempre en Todas')

  // The default may be read after the lists are on screen; what the person pressed before stays.
  for (const press of [false, true]) {
    cleanup()
    let answer: () => void = () => undefined
    const late = await open(lists(), { mrForge: 'gitlab' }, () => {
      const get = vi.mocked(window.atril.ui.get)
      const real = get.getMockImplementation()!
      get.mockImplementationOnce(() => new Promise((r) => (answer = () => r(real()))))
    })
    await group()
    expect([await pressed(), always()]).toEqual(['Todas 5*', undefined])
    if (press) await late.user.click(await choice(/^GitHub/))
    await act(async () => answer())
    await waitFor(async () => expect(await pressed()).toBe(press ? 'GitHub 2*' : 'GitLab 3*'))
  }
})

it('an mr opened from outside has its place', async () => {
  const { api, user } = await open(lists(), { mrForge: 'gitlab' })
  const outside = async (title: string): Promise<void> => {
    act(() => api.menu({ kind: 'palette' }))
    await user.type(await screen.findByRole('combobox'), `${title}{Enter}`)
    await screen.findByRole('heading', { name: title })
  }
  const back = async (): Promise<string> => {
    await user.click(screen.getByRole('button', { name: '‹ Tus MR' }))
    return (await choices()).find((c) => c.endsWith('*'))!
  }
  await waitFor(async () => expect(await choices()).toContain('GitLab 3*'))
  // One of the forge in sight changes nothing.
  await outside('Mío lab')
  expect(await back()).toBe('GitLab 3*')
  // One of the other forge: «Todas», which nobody pressed.
  await outside('Uno hub')
  expect(screen.getByText(/ de 5 · J\/K$/)).toBeTruthy()
  expect([await back(), always()]).toEqual(['Todas 5*', undefined])
  // Pressed by the person, «Todas» stays theirs.
  await user.click(await choice(/^Todas/))
  await outside('Mío hub')
  expect([await back(), always()]).toEqual(['Todas 5*', 'Abrir siempre en Todas'])
})
