import { expect, it } from 'vitest'
import type { AgentWait } from '../../preload/api'
import { translate } from '../../preload/i18n'
import { turnWords } from './turnWords'

const say = (over: Partial<AgentWait>): string => turnWords((text, vars) => translate('en', text, vars), { questions: [], next: 0, idle: false, ...over })

it('why a turn ended is said in words', () => {
  expect(say({ kind: 'turn-end', text: 'Claude dice: All done' })).toBe('Finished: All done')
  expect(say({ kind: 'turn-end', text: 'It ended' })).toBe('Finished its turn')
  expect(say({ kind: 'turn-end' })).toBe('Finished its turn')
  expect(say({})).toBe('Finished its turn')
  // What the hook did not name goes in its own words.
  expect(say({ text: 'It asks for a look' })).toBe('It asks for a look')
  expect(say({ said: 'No key', text: 'x' })).toBe('Stopped because: “No key”')
  // Claude ended the turn, not the agent (W1684).
  for (const why of ['limit', 'login', 'failed'] as const) expect(say({ why, said: 'Bye', text: 'Se ha parado por un error' }), why).toBe('It has stopped because of an error')
})
