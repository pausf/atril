// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { Bot, BotWait } from '../../preload/api'
import { mockApi } from '../mockApi'
import { UiProvider } from '../ui'
import { BotCorner } from './BotCorner'

afterEach(cleanup)
const bot = (id: string, more: Partial<Bot> = {}): Bot => ({ id, name: id, waits: [], turns: [], ...more })
const allow = (id: string, what: string): BotWait => ({ id, kind: 'allow', what })
async function open(bots: Bot[]) {
  mockApi({}, { tutorialSeen: true, theme: 'auto', folded: {} })
  const on = { onPick: vi.fn(), onNew: vi.fn(), onAll: vi.fn() }
  const ui = (list: Bot[]) => <UiProvider><BotCorner data={{ state: 'ok', bots: list }} {...on} /></UiProvider>
  const { rerender } = render(ui(bots))
  await screen.findByRole('region', { name: 'Tus bots' })
  return { user: userEvent.setup(), again: (list: Bot[]) => rerender(ui(list)), ...on }
}
const faces = (): string[] => [...document.querySelectorAll('.corner-bot')].map((b) => `${b.getAttribute('title')}${b.querySelector('i')!.className && ` (${b.querySelector('i')!.className})`}`)
const speaker = (): string | undefined => document.querySelector('.corner-bot.says b')?.textContent ?? undefined
const bubble = (): string | null => document.querySelector('.corner-says p')?.textContent ?? null

it('the bots say what they do', async () => {
  const { user, onPick, onNew, onAll, again } = await open([bot('Vigía', { label: 'Mira los pods', icon: 'eye' }), bot('Lupa')])
  expect(faces()).toEqual(['Vigía · Mira los pods', 'Lupa'])
  expect(bubble()).toBeNull()
  await user.click(screen.getByTitle('Lupa'))
  expect(onPick).toHaveBeenCalledExactlyOnceWith('Lupa')
  await user.click(screen.getByRole('button', { name: 'Nuevo bot' }))
  expect(onNew).toHaveBeenCalledOnce()
  const busy = { turns: [{ state: 'running' }] } as unknown as Partial<Bot>
  again([bot('a'), bot('b', busy), bot('c'), bot('d'), bot('e'), bot('f', { waits: [allow('w', 'x')] })])
  // The one that waits comes in, and the others keep their places.
  expect(faces()).toEqual(['a', 'b · Trabajando… (busy)', 'c', 'f · Te necesita (waits)'])
  await user.click(screen.getByRole('button', { name: 'Ver todos los bots' }))
  expect(document.querySelector('.corner-more')!.textContent).toBe('+2')
  expect(onAll).toHaveBeenCalledOnce()
})

it('one that waits says it in a bubble', async () => {
  const one = bot('Cartero', { waits: [allow('w1', 'Crear una tarea')] })
  const { user, onPick, again } = await open([bot('Lupa'), one])
  expect([document.querySelector('.corner-says b')!.textContent, bubble()]).toEqual(['Cartero', 'Crear una tarea'])
  expect(speaker()).toBe('Cartero')
  await user.click(screen.getByRole('button', { name: 'Hablar' }))
  expect(onPick).toHaveBeenCalledExactlyOnceWith('Cartero')
  await user.click(screen.getByRole('button', { name: 'Cerrar' }))
  expect([bubble(), speaker()]).toEqual([null, undefined])
  again([one])
  expect(bubble()).toBeNull()
  again([{ ...one, waits: [...one.waits, { id: 'w2', kind: 'ask', questions: [{ question: '¿La mando?' }] } as unknown as BotWait] }])
  expect(bubble()).toBe('¿La mando?')
  again([bot('Lupa', { waits: [{ id: 'w3', kind: 'there', inOpenBot: true }] })])
  expect(bubble()).toBe('Te espera en OpenBot')
  // Closed ones that still wait never hide the one that speaks.
  again([one, ...['p', 'q', 'r'].map((x) => bot(x, { waits: [allow('w1', '')] })), bot('last', { waits: [allow('w9', 'Mírame')] })])
  expect([speaker(), bubble()]).toEqual(['last', 'Mírame'])
})
