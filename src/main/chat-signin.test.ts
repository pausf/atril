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

it('a sign-in gives its server and its address', async () => {
  const home = tmp()
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(home, 'transcripts'))
  const file = join(home, 's.jsonl')
  let n = 0
  const line = (type: string, content: object[]): string => JSON.stringify({ uuid: `u${++n}`, timestamp: '2026-12-31T10:00:00.000Z', type, message: { role: type, content } }) + '\n'
  const url = 'https://figma.example/oauth?client=1&state=a%20b'
  const says = `Ask the user to open this URL in their browser to authorize the Figma MCP server:\n\n${url}\n\nOnce they do, its tools will be there.`
  const calls: [name: string, result?: string, bad?: boolean][] = [
    ['mcp__figma__authenticate', says],
    ['mcp__claude_ai_Google_Drive__authenticate', `Open <${url}>.`],
    ['mcp__figma__authenticate', says, true],
    ['mcp__figma__authenticate'],
    ['mcp__figma__authenticate', 'http://figma.example/oauth'],
    ['mcp__figma__authenticate', 'https://['],
    ['mcp__figma__get_code', says],
    ['mcp__my_claude_ai_x__authenticate', url],
    ['x_mcp__figma__authenticate', says],
    ['mcp__figma__authenticate_all', says]
  ]
  writeFileSync(join(home, 'transcripts', sessionName('w1')), file + '\n')
  writeFileSync(file, line('assistant', calls.map(([name], i) => ({ type: 'tool_use', id: `t${i}`, name, input: {} }))) + line('user', calls.flatMap(([, content, is_error], i) => (content ? [{ type: 'tool_result', tool_use_id: `t${i}`, content, is_error }] : []))))
  const page = await chatPage('w1')
  const did = 'messages' in page ? page.messages[0] : undefined
  expect(did?.kind === 'did' && did.steps.map((s) => s.signIn)).toEqual([{ server: 'figma', url }, { server: 'Google Drive', url }, ...Array<undefined>(5).fill(undefined), { server: 'my claude ai x', url }, undefined, undefined])
})
