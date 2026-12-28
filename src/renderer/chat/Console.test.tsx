// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatStep } from '../../preload/api'
import { mockApi, mockSystemTheme } from '../mockApi'
import { Console } from './Console'

beforeEach(() => {
  mockSystemTheme(false)
  mockApi()
})
afterEach(cleanup)
const run = (command: string, over: Partial<ChatStep> = {}): ChatStep => ({ name: 'Bash', arg: command, failed: false, command, ...over })
const lines = (from: number, to: number): string => Array.from({ length: to - from + 1 }, (_, i) => `l${from + i}`).join('\n')
const box = (): HTMLElement => screen.getByRole('group', { name: 'Comandos' })
const each = (): string[] => [...box().querySelectorAll('.con-one')].map((e) => e.textContent!)
const out = (n = 0): string | undefined => box().querySelectorAll('.con-one')[n]!.querySelector('.con-out')?.textContent
const press = (name: string | RegExp): boolean => fireEvent.click(within(box()).getByRole('button', { name }))

it('a command is read, opened and copied', async () => {
  const copy = vi.fn(async () => true)
  const draw = (steps: ChatStep[], runs = false) => <Console steps={steps} folder="/wt/shop" runs={runs} copy={copy} />
  const { rerender } = render(draw([run('cd /wt/shop &&\n  node /wt/shop/b.mjs /wt/shopping', { out: lines(6, 10), more: 5 })]))
  const [command] = box().querySelectorAll('pre')
  expect([command!.textContent, command!.tabIndex]).toEqual(['cd . &&\n  node ./b.mjs /wt/shopping', 0])
  // The sign is only seen.
  expect(box().querySelector('.con-sign')!.getAttribute('aria-hidden')).toBe('true')
  expect(out()).toBe('l9\nl10')
  await act(async () => press('Copiar'))
  expect(copy.mock.calls).toEqual([['cd /wt/shop &&\n  node /wt/shop/b.mjs /wt/shopping']])
  expect(within(box()).getByRole('button', { name: 'Copiado' })).toBeTruthy()

  // Opened, all that main gave, and how much is only in the terminal; and so it stays as the conversation goes on.
  expect(box().textContent).not.toContain('en la terminal')
  press('Ver 3 líneas más')
  expect([out(), document.activeElement, screen.queryByRole('button', { name: /líneas más/ })]).toEqual([lines(6, 10), box(), null])
  expect(box().textContent).toContain('5 líneas más en la terminal')
  rerender(draw([run('a', { out: lines(6, 10), more: 5 }), run('b', { out: 'x\ny\nz' })]))
  expect([out(0), out(1)]).toEqual([lines(6, 10), 'y\nz'])
  expect(within(box()).getByRole('button', { name: 'Ver 1 línea más' })).toBeTruthy()

  // What failed says more, in its colour and in words.
  rerender(draw([run('c', { failed: true, out: lines(1, 9) }), run('d', { failed: true })]))
  expect(each()).toEqual([expect.stringContaining('ha fallado'), expect.stringContaining('ha fallado')])
  expect([...box().querySelectorAll('.con-one')].map((e) => e.className)).toEqual(['con-one con-failed', 'con-one con-failed'])
  cleanup()
  render(draw([run('c', { failed: true, out: lines(1, 9) })]))
  expect(out()).toBe(lines(2, 9))
  cleanup()

  // All there is to open is what the terminal has.
  render(draw([run('long', { out: 'x', more: 1 })]))
  expect(box().textContent).toContain('1 línea más en la terminal')
  cleanup()

  // Too long to come whole: what is copied would not be it.
  render(draw([run('cat <<E', { cut: true, out: '' })]))
  expect(each()).toEqual(['❯cat <<E…'])
  cleanup()

  // Under way: only without an answer, and only while the agent works.
  const three = [run('ended', { out: '' }), run('gone', { lost: true }), run('going')]
  const { rerender: again } = render(draw(three, true))
  const going = (): number[] => [...box().querySelectorAll('.con-one')].flatMap((e, i) => (e.textContent!.includes('trabajando') ? [i] : []))
  expect(going()).toEqual([2])
  expect(box().querySelector('.con-out')).toBeNull()
  again(draw(three))
  expect(going()).toEqual([])
})

it('a command that is not copied says so', async () => {
  render(<Console steps={[run('ls')]} runs={false} copy={async () => false} />)
  await act(async () => press('Copiar'))
  expect(within(box()).getByRole('button', { name: 'No se ha copiado' })).toBeTruthy()
})

it('only the latest three are in sight', () => {
  const copy = async () => true
  const steps = [run('one', { failed: true }), run('two'), run('three'), run('four'), run('five')]
  const names = (): string[] => [...box().querySelectorAll('.con-one code')].map((e) => e.textContent!)
  const { rerender } = render(<Console steps={steps.slice(0, 3)} runs={false} copy={copy} />)
  expect([names(), screen.queryByRole('button', { name: /anterior/ })]).toEqual([['one', 'two', 'three'], null])
  rerender(<Console steps={steps.slice(0, 4)} runs={false} copy={copy} />)
  expect(names()).toEqual(['two', 'three', 'four'])
  expect(within(box()).getByRole('button', { name: 'Ver el anterior · 1 ha fallado' })).toBeTruthy()
  rerender(<Console steps={[steps[1]!, ...steps.slice(1)]} runs={false} copy={copy} />)
  press('Ver los 2 anteriores')
  expect([names(), document.activeElement, box().tabIndex]).toEqual([['two', 'two', 'three', 'four', 'five'], box(), -1])
  rerender(<Console steps={[...steps, run('six')]} runs={false} copy={copy} />)
  expect(names()).toHaveLength(6)
  cleanup()
  // Those in sight say it themselves: only the ones before are counted.
  render(<Console steps={[...steps, run('six', { failed: true })].map((s, i) => (i === 1 ? { ...s, failed: true } : s))} runs={false} copy={copy} />)
  expect(within(box()).getByRole('button', { name: 'Ver los 3 anteriores · 2 han fallado' })).toBeTruthy()
})

it('what was done to a command stays with it as others come', async () => {
  const steps = ['one', 'two', 'three', 'four', 'five'].map((c) => run(c, { out: lines(1, 5) }))
  const { rerender } = render(<Console steps={steps.slice(0, 4)} runs={false} copy={async () => true} />)
  const one = (n: number): HTMLElement => box().querySelectorAll<HTMLElement>('.con-one')[n]!
  await act(async () => fireEvent.click(within(one(2)).getByRole('button', { name: 'Copiar' })))
  fireEvent.click(within(one(2)).getByRole('button', { name: 'Ver 3 líneas más' }))
  expect([out(0), out(1), out(2)]).toEqual(['l4\nl5', 'l4\nl5', lines(1, 5)])
  rerender(<Console steps={steps} runs={false} copy={async () => true} />)
  expect([out(0), out(1), out(2)]).toEqual(['l4\nl5', lines(1, 5), 'l4\nl5'])
  expect([0, 1, 2].map((n) => within(one(n)).queryByRole('button', { name: 'Copiado' }) !== null)).toEqual([false, true, false])
})

it('there is no console without a command', () => {
  const { container } = render(<Console steps={[]} runs={false} copy={async () => true} />)
  expect(container.childElementCount).toBe(0)
})
