import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { oneShot } from './oneshot'

it('one question to Claude carries no tool and no server of the person', () => {
  const args = oneShot('haiku', { type: 'object' }, 'Say why.')
  expect(args).toEqual(['-p', '--model', 'haiku', '--output-format', 'json', '--tools', '', '--strict-mcp-config', '--no-chrome', '--no-session-persistence', '--json-schema', '{"type":"object"}', 'Say why.'])
})

it('nobody asks Claude by hand', () => {
  const files = readdirSync('src/main', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && f !== 'oneshot.ts')
  expect(files.length).toBeGreaterThan(50)
  expect(files.filter((f) => readFileSync(`src/main/${f}`, 'utf8').includes("'--json-schema'"))).toEqual([])
})
