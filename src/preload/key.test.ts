import { expect, it } from 'vitest'
import { isKeyName, keyAsked, keyIn, readKey } from './key'

it('a key is asked for by its name in a sentence that asks', () => {
  for (const text of ['I need STRIPE_SECRET_KEY to go on.', '¿Me pasas la `STRIPE_SECRET_KEY`?', 'Falta STRIPE_SECRET_KEY.', '- pásame STRIPE_SECRET_KEY', 'NEED: STRIPE_SECRET_KEY', 'Put it in ``` and set STRIPE_SECRET_KEY', '~ set STRIPE_SECRET_KEY', 'What now? I need STRIPE_SECRET_KEY.', 'Uses NODE_ENV. Give me NODE_ENV and STRIPE_SECRET_KEY, then API_TOKEN.', '```\nNEED OTHER_KEY\n```\nDefine STRIPE_SECRET_KEY', '- ```\n  NEED OTHER_KEY\n  ```\n- Define STRIPE_SECRET_KEY'])
    expect(keyAsked(text), text).toBe('STRIPE_SECRET_KEY')
  for (const word of ['needs', 'missing', 'set', 'provide', 'paste', 'necesito', 'necesita', 'dame', 'pon', 'give']) expect(keyAsked(`${word} API_TOKEN`), word).toBe('API_TOKEN')
  for (const text of ['STRIPE_SECRET_KEY is read in pay.ts.', 'Settings reset the component: STRIPE_SECRET_KEY', 'What now?\nIt reads STRIPE_SECRET_KEY.', 'Shall I go on? It reads STRIPE_SECRET_KEY', 'Done! It reads STRIPE_SECRET_KEY', 'I need NODE_ENV.', 'I need the key.', 'I need KEY', 'I need stripe_secret_key', 'I need MONKEY_BARS', 'I need xAPI_KEY-2', '```sh\nset API_KEY\n```', '```sh\necho ```; set API_KEY\n```', '- one\n  ```sh\n  # set API_KEY\n  ```', '> ~~~\n> set API_KEY\n> ~~~', '```sh\nset API_KEY', '````\n```\nset API_KEY\n````', ''])
    expect(keyAsked(text), text).toBeUndefined()
})

it('a name is one of a variable with the word of a key', () => {
  for (const n of ['API_KEY', 'KEY_1', 'DB_PASSWORD', 'A_SECRET_B', `${'A'.repeat(60)}_KEY`]) expect(isKeyName(n), n).toBe(true)
  for (const n of ['KEY', 'API_KEYS', 'api_key', 'API_KEY ', 'API_KEY; rm', '1_KEY', 'API__KEY', `${'A'.repeat(61)}_KEY`, '']) expect(isKeyName(n), n).toBe(false)
  expect(readKey('API_KEY')).toBe('$(security find-generic-password -s atril-API_KEY -w)')
})

it('only what has the shape of a key is one', () => {
  const tail = 'x1-_'.repeat(4)
  for (const [begins, name] of [['sk-ant-', 'ANTHROPIC_API_KEY'], ['sk_live_', 'STRIPE_SECRET_KEY'], ['sk_test_', 'STRIPE_SECRET_KEY'], ['rk_live_', 'STRIPE_SECRET_KEY'], ['rk_test_', 'STRIPE_SECRET_KEY'], ['ghp_', 'GITHUB_TOKEN'], ['gho_', 'GITHUB_TOKEN'], ['ghs_', 'GITHUB_TOKEN'], ['github_pat_', 'GITHUB_TOKEN'], ['glpat-', 'GITLAB_TOKEN'], ['xoxb-', 'SLACK_TOKEN'], ['xoxp-', 'SLACK_TOKEN'], ['AIza', 'GOOGLE_API_KEY'], ['AKIA', 'AWS_ACCESS_KEY_ID']]) {
    expect(keyIn(`use "${begins}${tail}", please`), begins).toEqual({ secret: begins + tail, name })
    expect(keyIn(begins + tail.slice(1)), begins).toBeUndefined()
  }
  for (const before of ['ri', '_', '-', '7']) expect(keyIn(`${before}sk_test_${tail}`), before).toBeUndefined()
  expect(keyIn(`ghp_${tail} glpat-${tail}`)!.name).toBe('GITHUB_TOKEN')
})
