import { mkdirSync, readFileSync, rmdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createNotices } from './notices'
import { appendHistory, readHistory } from './history'
import { cleanTmp, tmp } from './test-helpers'
import { patchUi, readUi } from './ui'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})
const at = (name: string): string => join(home, name)
const raw = (name: string): string => readFileSync(at(name), 'utf8')

it('names kept in spanish are read in english', async () => {
  writeFileSync(at('ui.json'), JSON.stringify({ palette: 'grafito', theme: 'dark' }))
  expect(await readUi()).toMatchObject({ palette: 'graphite', theme: 'dark' })
  await patchUi({ folded: { a: true } })
  expect(JSON.parse(raw('ui.json'))).toMatchObject({ palette: 'graphite' })

  const entry = { branch: 'feat/a', repoId: 'r', mode: 'worktree', closedAt: 5, cost: null }
  const stages = { 'sin-libretto': 'no-libretto', entrada: 'intake', construir: 'build', terminado: 'done', aterrizado: 'landed', spec: 'spec', plan: 'plan', landed: 'landed' }
  const lines = [
    ...Object.keys(stages).map((stage) => ({ ...entry, stage })),
    { ...entry, steps: { spec: 1, plan: 2, construir: 3, cierre: 4 } },
    { ...entry, steps: { construir: 0 } },
    { ...entry, steps: { cierre: 0 } },
    { ...entry, steps: { build: 5, wrapup: 6 } },
    entry
  ].map((e) => JSON.stringify(e))
  writeFileSync(at('history.jsonl'), lines.join('\n') + '\n')
  const read = (await readHistory()).reverse()
  expect(read).toStrictEqual([
    ...Object.values(stages).map((stage) => ({ ...entry, stage })),
    { ...entry, steps: { spec: 1, plan: 2, build: 3, wrapup: 4 } },
    { ...entry, steps: { build: 0 } },
    { ...entry, steps: { wrapup: 0 } },
    { ...entry, steps: { build: 5, wrapup: 6 } },
    entry
  ])
  // What was there stays as it was written.
  await appendHistory({ ...entry, mode: 'worktree', stage: 'landed' })
  expect(raw('history.jsonl').split('\n').slice(0, lines.length)).toEqual(lines)
})

it('the notices of before are still there', async () => {
  const work = { id: 'w1', branch: 'feat/a', repoId: 'r' }
  await createNotices().onAgent(work, 'stopped')
  // As the version before left it.
  const old = raw('notices.json')
  writeFileSync(at('avisos.json'), old)
  writeFileSync(at('notices.json'), JSON.stringify({ items: [] }))
  expect(await createNotices().list()).toEqual([])

  home = tmp()
  process.env['ATRIL_HOME'] = home
  writeFileSync(at('avisos.json'), old)
  // One that cannot be opened counts as none.
  mkdirSync(at('notices.json'))
  expect((await createNotices().list()).map((n) => n.title)).toEqual(['feat/a'])
  rmdirSync(at('notices.json'))
  const now = createNotices()
  expect((await now.list()).map((n) => n.title)).toEqual(['feat/a'])
  await now.onAgent({ ...work, id: 'w2', branch: 'feat/b' }, 'stopped')
  expect((await createNotices().list()).map((n) => n.title)).toEqual(['feat/b', 'feat/a'])
  expect(raw('avisos.json')).toBe(old)
})
