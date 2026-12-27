import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { ACTS_NEXT, LEFT_OUT, LOOKS } from './tools'

it('nothing of Atril is forgotten', () => {
  // Under `pnpm mutate` the file on disk is Stryker's instrumented copy.
  const invoked = [...new Set([...readFileSync('src/preload/index.ts', 'utf8').matchAll(/invoke\((?:stryMutAct_[^']*)?'(atril:[\w:-]+)'/g)].map((m) => m[1]!))]
  expect(invoked.length).toBeGreaterThan(200)
  const placed = [...LOOKS.map((t) => t.channel), ...ACTS_NEXT, ...Object.keys(LEFT_OUT)]
  expect(placed.filter((c, i) => placed.indexOf(c) !== i), 'in two places').toEqual([])
  expect(invoked.filter((c) => !placed.includes(c)), 'make each a tool, or say in src/main/mcp/tools.ts why not').toEqual([])
  expect(placed.filter((c) => !invoked.includes(c)), 'the window no longer calls it').toEqual([])
  expect(Object.entries(LEFT_OUT).filter(([, why]) => why.length < 20)).toEqual([])
  const names = LOOKS.map((t) => t.name)
  expect(names.filter((n, i) => names.indexOf(n) !== i || !/^[a-z]+(_[a-z]+)*$/.test(n))).toEqual([])
  expect(LOOKS.filter((t) => t.say.length < 10 || t.args.some(([, k]) => !k.description))).toEqual([])
})

it('what can be looked at', () => {
  const names = LOOKS.map((t) => t.name)
  for (const n of ['list_works', 'list_projects', 'read_conversation', 'list_mrs', 'list_tasks', 'work_tests', 'list_notices', 'list_bots', 'list_automations', 'list_pods', 'list_skills', 'plan_usage']) expect(names).toContain(n)
})
