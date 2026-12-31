import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { chatPage } from './chat'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'

afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

it('a kept automation gives its name', async () => {
  const home = tmp()
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(home, 'transcripts'))
  const file = join(home, 's.jsonl')
  let n = 0
  const line = (type: string, content: object[]): string => JSON.stringify({ uuid: `u${++n}`, timestamp: '2026-12-31T10:00:00.000Z', type, message: { role: type, content } }) + '\n'
  const use = (id: string, name: string, input: object) => ({ type: 'tool_use', id, name, input })
  const ended = (id: string, is_error = false) => ({ type: 'tool_result', tool_use_id: id, content: 'ok', is_error })
  const keep = 'mcp__atril__save_automation', called = (name: unknown) => ({ automation: { name } })
  writeFileSync(join(home, 'transcripts', sessionName('w1')), file + '\n')
  writeFileSync(file, line('assistant', [use('a', keep, called(' Safari ')), use('b', keep, called('Failed')), use('c', keep, called(7)), use('d', keep, called(' ')), use('e', keep, called('Waits')), use('f', 'mcp__other__save_automation', called('Not ours')), use('g', keep, {})]) + line('user', ['a', 'b', 'c', 'd', 'f', 'g'].map((id) => ended(id, id === 'b'))))
  const page = await chatPage('w1')
  const did = 'messages' in page ? page.messages[0] : undefined
  expect(did?.kind === 'did' && did.steps.map((s) => s.automation)).toEqual(['Safari', undefined, undefined, undefined, undefined, undefined, undefined])
})
