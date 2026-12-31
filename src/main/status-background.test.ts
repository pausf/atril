import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { serveAnswers } from './answers'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'

afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

it('only what has its shape is given to the window', async () => {
  const home = tmp()
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(home, 'state'))
  const on = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
  serveAnswers({ handle: (name: string, f: never) => void on.set(name, f) } as never, (async () => ({ stdout: '', stderr: '', code: 0 })) as never)
  const of = async (background: unknown): Promise<unknown> => {
    writeFileSync(join(home, 'state', `${sessionName('w1')}.json`), JSON.stringify({ state: 'done', background }))
    return on.get('atril:status:background')!({}, 'w1')
  }
  expect(await of([{ id: 'b1', type: 'shell', text: 'pnpm dev' }, { id: 'b2' }, { text: 'x' }, null])).toEqual([{ id: 'b1', text: 'pnpm dev' }])
  expect(await of('b1')).toEqual([])
  expect(await on.get('atril:status:background')!({}, 'other')).toEqual([])
})
