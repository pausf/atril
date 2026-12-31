import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { bash, fireIn, home, useHook } from '../../test/hook-harness'
import { until } from '../../test/wait'

useHook()

const saidIn = (out: string): { permissionDecision?: string; updatedInput?: { command: string }; additionalContext?: string } => (out ? JSON.parse(out).hookSpecificOutput : {})

it('the agent asks for a test and hears of it', async () => {
  const dir = join(home, 'test-ask')
  // With Atril closed there is nobody to ask.
  expect(saidIn((await fireIn([bash('atril-test iphone')])).outs[0]!).updatedInput?.command).toMatch(/^echo 'Atril is not answering/)
  mkdirSync(dir)
  const going = fireIn([bash('atril-test web iphone'), bash('atril-test; rm x'), bash('atril-test tv')])
  const file = await until(() => readdirSync(dir).find((f) => f.endsWith('.json')))
  const asked = JSON.parse(readFileSync(join(dir, file!), 'utf8')) as { session: string; on: string[] }
  writeFileSync(join(dir, file!.replace('.json', '.answer')), "It isn't there; $(rm x)")
  const { session, outs } = await going
  expect(asked).toEqual({ session, on: ['chrome', 'ios'] })
  expect(saidIn(outs[0]!)).toMatchObject({ permissionDecision: 'allow', updatedInput: { command: `echo 'It isn'\\''t there; $(rm x)'` } })
  expect(outs.slice(1)).toEqual(['', ''])
  expect(readdirSync(dir).filter((f) => f.endsWith('.answer'))).toEqual([])
}, 60_000)

it('only a message about devices tells how', async () => {
  const say = (prompt: string): [string, object] => ['UserPromptSubmit', { prompt }]
  const { outs } = await fireIn([say('haz las pruebas en iOS'), say('Pruébalo en el móvil'), say('arregla el total'), say('unidioso')])
  expect(outs.map((o) => saidIn(o).additionalContext?.includes('`atril-test iphone`') ?? false)).toEqual([true, true, false, false])
  expect((await fireIn([say('en iOS')], { mode: 'review' })).outs).toEqual([''])
}, 60_000)
