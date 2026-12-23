import { expect, it } from 'vitest'
import { readJira } from './jira'

it('a saved Jira is used only when it is whole', async () => {
  const whole = { site: 'https://acme.atlassian.net', email: 'ana@acme.test', token: 'tok-123' }
  const read = (c: Record<string, string> | null | Error) => readJira({ readSecret: async (name) => (name !== 'jira' ? null : c instanceof Error ? Promise.reject(c) : c) })
  expect(await read(whole)).toEqual(whole)
  for (const part of ['site', 'email', 'token']) expect(await read({ ...whole, [part]: '' }), part).toBeNull()
  expect(await read(null)).toBeNull()
  expect(await read(new Error('locked'))).toBeNull()
})
