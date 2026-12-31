import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { run, type Runner } from './run'
import { cleanTmp, git, tmp } from './test-helpers'
import { AWAY_MS, createAway, readSeen, type AwayWork } from './away'

// A real fs watch per work folder would outlive the test; the panel's cache is not what these prove.
vi.mock('./flow/quiet', () => ({ quietly: (_p: string, _k: string, _r: unknown, compute: () => Promise<unknown>) => compute() }))

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const seenFile = (): string => join(home, 'seen.json')
const seen = (): Record<string, number> => JSON.parse(readFileSync(seenFile(), 'utf8')) as Record<string, number>

// The stamp everything is measured from, in epoch ms; commits and lines are placed around it in seconds.
const T0 = 1_900_000_000_000
const S0 = T0 / 1000

const proposal = (boxes: [boolean, string][]): string =>
  ['# c', '', '## Checklist', '', ...boxes.map(([done, text]) => `- [${done ? 'x' : ' '}] ${text}`), ''].join('\n')

function work(): AwayWork & { commit(msg: string, sec: number): string; plan(boxes: [boolean, string][]): void; line(at: number, kind: string, text: string): void } {
  const path = tmp()
  git(path, 'init', '-q')
  writeFileSync(join(path, 'a.txt'), 'base\n')
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', 'base')
  const session = 'atril-aaaaaaa1'
  mkdirSync(join(home, 'activity'), { recursive: true })
  return {
    id: 'aaaaaaa1',
    path,
    session,
    baseCommit: git(path, 'rev-parse', 'HEAD').trim(),
    commit: (msg, sec) => {
      git(path, 'add', '-A')
      const date = `@${sec} +0000`
      execFileSync('git', ['commit', '-q', '--allow-empty', '-m', msg], {
        cwd: path,
        env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }
      })
      return git(path, 'rev-parse', '--short', 'HEAD').trim()
    },
    plan: (boxes) => {
      mkdirSync(join(path, '.agents', 'changes', 'c'), { recursive: true })
      writeFileSync(join(path, '.agents', 'changes', 'c', 'proposal.md'), proposal(boxes))
    },
    line: (at, kind, text) => writeFileSync(join(home, 'activity', `${session}.jsonl`), JSON.stringify({ at, kind, text }) + '\n', { flag: 'a' })
  }
}

/** A clock the test moves by hand. */
const clock = (start = T0) => {
  let t = start
  return { now: () => t, set: (v: number) => void (t = v) }
}

describe('while away', () => {
  it('stamps the work left, the work arrived at and the one selected at quit', async () => {
    writeFileSync(seenFile(), JSON.stringify({ zzzzzzz9: 5 }))
    const c = clock()
    const away = createAway({ run, now: c.now, find: async () => undefined })
    await away.visit('aaaaaaa1')
    expect(seen()).toEqual({ zzzzzzz9: 5, aaaaaaa1: T0 })
    c.set(T0 + 1000)
    await away.visit('aaaaaaa2')
    expect(seen()).toEqual({ zzzzzzz9: 5, aaaaaaa1: T0 + 999, aaaaaaa2: T0 + 1000 })
    c.set(T0 + 2000)
    away.stampNow()
    expect(seen()).toEqual({ zzzzzzz9: 5, aaaaaaa1: T0 + 999, aaaaaaa2: T0 + 2000 })
    c.set(T0 + 3000)
    await away.visit(null)
    expect(seen()).toEqual({ zzzzzzz9: 5, aaaaaaa1: T0 + 999, aaaaaaa2: T0 + 2999 })
    // With nothing selected, quitting stamps nothing.
    c.set(T0 + 4000)
    away.stampNow()
    expect(seen()['aaaaaaa2']).toBe(T0 + 2999)
    expect(readdirSync(home).filter((f) => f !== 'seen.json')).toEqual([])
  })

  it('switches that overlap keep every stamp', async () => {
    const c = clock()
    const away = createAway({ run, now: c.now, find: async () => undefined })
    await away.visit('aaaaaaa1')
    c.set(T0 + 1000)
    await Promise.all([away.visit('aaaaaaa2'), away.visit('aaaaaaa3'), away.visit('aaaaaaa4')])
    expect(seen()).toEqual({ aaaaaaa1: T0 + 999, aaaaaaa2: T0 + 999, aaaaaaa3: T0 + 999, aaaaaaa4: T0 + 1000 })
    expect(readdirSync(home).filter((f) => f !== 'seen.json')).toEqual([])
  })

  it('the last work open is known, also after dying', async () => {
    const c = clock()
    const away = createAway({ run, now: c.now, find: async () => undefined })
    expect(await away.last(['aaaaaaa1'])).toBeNull()
    await away.visit('aaaaaaa2')
    c.set(T0 + 1000)
    await away.visit('aaaaaaa1')
    // It dies here: nothing is stamped on the way out.
    const again = createAway({ run, now: c.now })
    for (const ids of [['aaaaaaa1', 'aaaaaaa2'], ['aaaaaaa2', 'aaaaaaa1']]) expect(await again.last(ids)).toBe('aaaaaaa1')
    // One that is gone, or that was never open, does not count.
    expect(await again.last(['bbbbbbb1', 'aaaaaaa2'])).toBe('aaaaaaa2')
    expect(await again.last([])).toBeNull()
  })

  it('a damaged seen file reads as empty', async () => {
    for (const bad of ['not json', '[1,2]', '"x"', 'null']) {
      writeFileSync(seenFile(), bad)
      expect(await readSeen()).toEqual({})
    }
    writeFileSync(seenFile(), JSON.stringify({ aaaaaaa1: 'yesterday', aaaaaaa2: 7 }))
    expect(await readSeen()).toEqual({ aaaaaaa2: 7 })
    writeFileSync(seenFile(), '{oops')
    await createAway({ run, now: () => T0, find: async () => undefined }).visit('aaaaaaa3')
    expect(seen()).toEqual({ aaaaaaa3: T0 })
  })

  it('a work left for a while is summarised since then', async () => {
    const w = work()
    w.plan([[false, 'one'], [false, 'two'], [false, 'three'], [false, 'four']])
    w.commit('plan', S0 - 300)
    w.plan([[true, 'one'], [false, 'two'], [false, 'three'], [false, 'four']])
    w.commit('close one', S0 - 100)
    w.line(S0 - 50, 'asks', 'Te pregunta: ¿antes?')
    w.line(S0 - 40, 'edit', 'Editando a.ts')

    const c = clock()
    const cmds: string[] = []
    const spy: Runner = (cmd, args, opts) => {
      cmds.push(cmd)
      return run(cmd, args, opts)
    }
    const away = createAway({ run: spy, now: c.now, find: async (id) => (id === w.id ? w : undefined) })
    await away.visit(w.id)
    await away.visit('aaaaaaa2')

    w.plan([[true, 'one'], [true, 'two'], [false, 'three'], [false, 'four']])
    const two = w.commit('feat: close two', S0 + 60)
    const other = w.commit('fix: a typo', S0 + 120)
    // Ticked in the working tree only: not closed by a commit yet.
    w.plan([[true, 'one'], [true, 'two'], [true, 'three'], [false, 'four']])
    w.line(S0 + 10, 'asks', 'Te pregunta: ¿Puede usar Bash?')
    w.line(S0 + 11, 'run', 'Ejecutando ls')
    w.line(S0 + 70, 'asks', 'Te pregunta: ¿Sigo?')
    w.line(S0 + 80, 'asks', 'Te pregunta: ¿Seguro?')

    c.set(T0 + 3_600_000)
    const s = await away.visit(w.id)
    expect(s).toEqual({
      since: T0 - 1,
      commits: [
        { sha: other, subject: 'fix: a typo' },
        { sha: two, subject: 'feat: close two' }
      ],
      boxes: ['two'],
      asked: 3,
      answered: 1
    })
    expect(new Set(cmds)).toEqual(new Set(['git']))
  })

  it('no summary without a stamp, too soon, the same work or nothing new', async () => {
    const w = work()
    w.commit('old', S0 - 100)
    const c = clock()
    const away = createAway({ run, now: c.now, find: async (id) => (id === w.id ? w : undefined) })
    // No stamp yet.
    expect(await away.visit(w.id)).toBeNull()
    // The same work again (a window reload).
    c.set(T0 + AWAY_MS * 3)
    expect(await away.visit(w.id)).toBeNull()
    expect(await away.visit(null)).toBeNull()

    // Too soon: one commit, but under 10 minutes away.
    const left = T0 + AWAY_MS * 3
    w.commit('soon', left / 1000 + 1)
    c.set(left + AWAY_MS - 1000)
    expect(await away.visit(w.id)).toBeNull()

    // Long enough, but only lines that are no question and no commit.
    await away.visit('aaaaaaa2')
    const back = left + AWAY_MS - 1000
    w.line(back / 1000 + 5, 'says', 'Claude dice: listo')
    w.line(back / 1000 + 6, 'edit', 'Editando b.ts')
    c.set(back + AWAY_MS)
    expect(await away.visit(w.id)).toBeNull()

    // Not a flow workspace (a review session, W91): never summarised, even with news.
    await away.visit('rrrrrrr1')
    c.set(back + AWAY_MS * 3)
    await away.visit('aaaaaaa2')
    c.set(back + AWAY_MS * 6)
    expect(await away.visit('rrrrrrr1')).toBeNull()

    // The same work with news, away long enough: summarised (the cases above were null for their own reason).
    await away.visit('aaaaaaa2')
    w.line((back + AWAY_MS * 6) / 1000 + 1, 'asks', 'Te pregunta: ¿Sigo?')
    c.set(back + AWAY_MS * 8)
    expect(await away.visit(w.id)).toMatchObject({ asked: 1, answered: 0, commits: [], boxes: [] })
  })
})
