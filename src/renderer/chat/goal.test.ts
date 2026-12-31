import { expect, it } from 'vitest'
import type { ChatMessage } from '../../preload/api'
import { goalOf } from './goal'

const at = '2026-12-31T10:00:00Z'
const cmd = (text: string): ChatMessage => ({ id: text, at, kind: 'person', text, command: true })
const me = (text: string, more: object = {}): ChatMessage => ({ id: text, at, kind: 'person', text, ...more })
const says: ChatMessage = { id: 's', at, kind: 'agent', text: '/goal no' }

it('a goal is the last thing the person asked for', () => {
  const goal = cmd('/goal every test passes\nand the lint')
  expect(goalOf([me('hi'), goal, says])).toBe('every test passes\nand the lint')
  // What says nothing of it leaves it: an answer, a bare one, another command.
  expect(goalOf([goal, me('Yes', { asked: 'Go on?' }), cmd('/goal'), cmd('/compact'), cmd('/goals of mine')])).toBe('every test passes\nand the lint')
  for (const end of ['clear', 'STOP', 'off', 'reset', 'none', 'cancel']) expect(goalOf([goal, cmd(`/goal ${end}`)]), end).toBeNull()
  expect(goalOf([cmd('/goal clear the queue')])).toBe('clear the queue')
  expect(goalOf([cmd('/goal do not stop')])).toBe('do not stop')
  expect([goalOf([goal, cmd('/clear')]), goalOf([goal, me('do this')]), goalOf([me('/goal typed as words')])]).toEqual([null, null, null])
  // Sent while the agent worked, it comes as it was typed.
  expect([goalOf([me('/goal while busy', { queued: true })]), goalOf([goal, me('/x while busy', { queued: true })])]).toEqual(['while busy', null])
  expect([goalOf([]), goalOf([says, cmd('/goal')])]).toEqual([undefined, undefined])
})
