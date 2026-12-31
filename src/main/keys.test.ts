import { expect, it, vi } from 'vitest'
import { keepKey, serveKeys } from './keys'
import type { RunOptions } from './run'

/** A Keychain that is only this. */
function chain(has: Record<string, string> = {}, broken = false) {
  const run = vi.fn(async (_cmd: string, args: string[], opts?: RunOptions) => {
    const line = /^add-generic-password -U -a atril -s (\S+) -X ([0-9a-f]+)\n$/.exec(opts?.input ?? '')
    if (args[0] === '-i') {
      if (line && !broken) has[line[1]!] = Buffer.from(line[2]!, 'hex').toString()
      return { code: 0, stdout: '', stderr: `said ${opts?.input}` }
    }
    const kept = has[args[args.indexOf('-s') + 1]!]
    return kept === undefined ? { code: 44, stdout: '', stderr: '' } : { code: 0, stdout: args.includes('-w') ? `${kept}\n` : 'keychain: …', stderr: '' }
  })
  return { has, run }
}

it('a key goes to the Keychain by the standard input', async () => {
  const { has, run } = chain()
  const key = `p"a'$(x)\\${'z'.repeat(991)}`
  expect(key).toHaveLength(1000)
  expect(await keepKey('API_KEY', key, false, run)).toBe('kept')
  expect(has).toEqual({ 'atril-API_KEY': key })
  for (const [cmd, args, opts] of run.mock.calls) {
    expect([cmd, opts!.secret]).toEqual(['security', true])
    expect(args.join(' ')).not.toMatch(/zz|7a7a/)
  }
  expect(run.mock.calls.map(([, args]) => args)).toEqual([['find-generic-password', '-a', 'atril', '-s', 'atril-API_KEY'], ['-i'], ['find-generic-password', '-a', 'atril', '-s', 'atril-API_KEY', '-w']])
  // One line, far from where `security` cuts it.
  expect(run.mock.calls[1]![2]!.input!.length).toBeLessThan(4096)
  // It says that all went well when it did not: with nothing there, and with the one before.
  expect(await keepKey('API_KEY', 'new', false, chain({}, true).run)).toBe('failed')
  expect(await keepKey('API_KEY', 'new', true, chain({ 'atril-API_KEY': 'old' }, true).run)).toBe('failed')
})

it('a name or a key that is none is refused', async () => {
  const { run } = chain()
  for (const [name, key] of [['KEY', 'x'], ['API_KEY -A', 'x'], ['API_KEY', ''], ['API_KEY', 'a b'], ['API_KEY', 'a\nb'], ['API_KEY', 'ñ'], ['API_KEY', 'x'.repeat(1001)]]) expect(await keepKey(name!, key!, true, run), `${name} ${key}`).toBe('refused')
  expect(run).not.toHaveBeenCalled()
})

it('one that is there is only replaced when it is said', async () => {
  const { has, run } = chain({ 'atril-API_KEY': 'old' })
  const on = new Map<string, (...a: unknown[]) => unknown>()
  serveKeys({ handle: (name: string, f: never) => void on.set(name, f) } as never, run)
  const give = on.get('atril:chat:key')!
  expect([await give({}, 'API_KEY', 'new', 'yes'), has['atril-API_KEY']]).toEqual(['taken', 'old'])
  expect([await give({}, 'API_KEY', 'new', true), has['atril-API_KEY']]).toEqual(['kept', 'new'])
})
