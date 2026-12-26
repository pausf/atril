import { chmodSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WorkspaceRecord } from '../../preload/api'
import { setLang } from '../lang'
import { cleanTmp, tmp } from '../test-helpers'
import { readRecords, writeRecords } from '../workspaces'
import { contractDoc, createToJira } from './tojira'

const CREDS = { site: 'https://acme.atlassian.net/', email: 'ana@acme.test', token: 'tok-123' }
const BASIC = Buffer.from(`${CREDS.email}:${CREDS.token}`).toString('base64')
const PROPOSAL = `# add-x

## Outcomes

- [ ] an example, not a box

## Verification criteria

- **W1** When the **list** loads, it shall show \`holidays\`
  of Madrid.
  Proof: src/a.test.ts holidays show, not - **W9** of old

## Checklist

- [x] first \`box\` · Closes: W1
- [ ] second box
`
const SPEC = `# add-x — avisos

## Verification criteria

- **V7** A notice shall say so.
  Proof: src/v.test.ts notice
`

let path: string
const work = (over: Partial<WorkspaceRecord> = {}): WorkspaceRecord => ({
  id: 'aaaaaaa1', repoId: 'shop', branch: 'feat/web-1', mode: 'worktree', path, baseCommit: 'abc', agent: 'claude', session: 'atril-aaaaaaa1', paneId: '%1', jiraKey: 'WEB-1', ...over
})
const change = (name: string, proposal = PROPOSAL): void => {
  const dir = join(path, '.agents', 'changes', name)
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'proposal.md'), proposal)
}

/** Answers each request in order; the last answer repeats. */
function jira(...answers: (Response | Error)[]) {
  const calls: { method: string; url: string; body: unknown; headers: unknown }[] = []
  const fetchImpl = vi.fn(async (url: URL | string, init: RequestInit) => {
    calls.push({ method: init.method!, url: String(url), body: JSON.parse(String(init.body)), headers: init.headers })
    const a = answers.length > 1 ? answers.shift()! : answers[0]!
    if (a instanceof Error) throw a
    return a.clone()
  }) as unknown as typeof fetch
  return { calls, fetchImpl }
}
const ok = (id: unknown, status = 201): Response => new Response(JSON.stringify({ id }), { status })
const publisher = (fetchImpl: typeof fetch, creds: typeof CREDS | null = CREDS) =>
  createToJira({ find: async (id) => (await readRecords()).find((r) => r.id === id), creds: async () => creds, fetchImpl })
const COMMENT = 'https://acme.atlassian.net/rest/api/3/issue/WEB-1/comment'

beforeEach(async () => {
  vi.stubEnv('ATRIL_HOME', tmp())
  path = tmp()
  await writeRecords([work()])
})
afterEach(() => {
  vi.unstubAllEnvs()
  cleanTmp()
  setLang('es')
})

describe('contract to Jira', () => {
  it('the contract reads as a Jira document', () => {
    const docs = [
      { name: 'proposal.md', text: PROPOSAL },
      { name: 'spec-notices.md', text: SPEC }
    ]
    const text = (s: string, strong = false) => ({ type: 'text', text: s, ...(strong && { marks: [{ type: 'strong' }] }) })
    const head = (level: number, s: string) => ({ type: 'heading', attrs: { level }, content: [text(s)] })
    const item = (...content: unknown[]) => ({ type: 'listItem', content: [{ type: 'paragraph', content }] })
    const boxes = [
      { text: 'first `box` · Closes: W1', closed: true },
      { text: 'second box', closed: false }
    ]
    const top = [
      head(3, 'Contrato de add-x'),
      { type: 'paragraph', content: [text('Publicado desde Atril.')] },
      head(4, 'Criterios'),
      { type: 'bulletList', content: [item(text('W1', true), text(' When the list loads, it shall show holidays of Madrid.')), item(text('V7', true), text(' A notice shall say so.'))] }
    ]
    expect(contractDoc('add-x', docs, boxes)).toEqual({
      type: 'doc',
      version: 1,
      content: [...top, head(4, 'Casillas'), { type: 'bulletList', content: [item(text('✓ first box')), item(text('☐ second box'))] }]
    })
    // No checklist, no section; no criteria, nothing to publish.
    expect(contractDoc('add-x', docs, [])).toEqual({ type: 'doc', version: 1, content: top })
    expect(contractDoc('add-x', [{ name: 'proposal.md', text: '# add-x' }], boxes)).toBeNull()
    // A criterion that is only its id leaves no empty text behind.
    const bare = [{ name: 'proposal.md', text: '## Verification criteria\n\n- **W1**\n' }]
    expect(contractDoc('add-x', bare, [])?.content[3]).toEqual({ type: 'bulletList', content: [item(text('W1', true))] })
    setLang('en')
    expect(contractDoc('add-x', docs, boxes)?.content[0]).toEqual(head(3, 'Contract of add-x'))
  })

  it('publishing posts once and then updates the same comment', async () => {
    change('add-x')
    const first = jira(ok('10'))
    expect(await publisher(first.fetchImpl).publish('aaaaaaa1')).toEqual({ key: 'WEB-1' })
    expect(first.calls).toHaveLength(1)
    expect(first.calls[0]).toMatchObject({ method: 'POST', url: COMMENT, headers: { Authorization: `Basic ${BASIC}`, Accept: 'application/json', 'Content-Type': 'application/json' } })
    const docs = [{ name: 'proposal.md', text: PROPOSAL }]
    const boxes = [{ text: 'first box', closed: true }, { text: 'second box', closed: false }]
    expect(first.calls[0]!.body).toEqual({ body: contractDoc('add-x', docs, boxes) })
    expect((await readRecords())[0]!.jiraComments).toEqual({ 'add-x': '10' })

    const again = jira(ok('10', 200))
    expect(await publisher(again.fetchImpl).publish('aaaaaaa1')).toEqual({ key: 'WEB-1' })
    expect(again.calls.map((c) => `${c.method} ${c.url}`)).toEqual([`PUT ${COMMENT}/10`])

    // Deleted in Jira: a new one, whose id is kept.
    const gone = jira(new Response('', { status: 404 }), ok('11'))
    expect(await publisher(gone.fetchImpl).publish('aaaaaaa1')).toEqual({ key: 'WEB-1' })
    expect(gone.calls.map((c) => `${c.method} ${c.url}`)).toEqual([`PUT ${COMMENT}/10`, `POST ${COMMENT}`])
    expect((await readRecords())[0]!.jiraComments).toEqual({ 'add-x': '11' })

    // Another change keeps its own, and other works stay as they were.
    await writeRecords([work({ jiraComments: { old: '5' } }), work({ id: 'bbbbbbb2', jiraKey: 'WEB-2' })])
    const other = jira(ok('12'))
    await publisher(other.fetchImpl).publish('aaaaaaa1')
    expect(other.calls[0]!.method).toBe('POST')
    expect((await readRecords()).map((r) => r.jiraComments)).toEqual([{ old: '5', 'add-x': '12' }, undefined])

    // With no checklist it goes without boxes; an old change's boxes come from tasks.md, under no heading.
    await writeRecords([work()])
    const bare = PROPOSAL.slice(0, PROPOSAL.indexOf('## Checklist'))
    change('add-x', bare)
    const none = jira(ok('20'))
    await publisher(none.fetchImpl).publish('aaaaaaa1')
    expect(none.calls[0]!.body).toEqual({ body: contractDoc('add-x', [{ name: 'proposal.md', text: bare }], []) })
    writeFileSync(join(path, '.agents', 'changes', 'add-x', 'tasks.md'), '- [x] first box\n- [ ] second box\n')
    await publisher(none.fetchImpl).publish('aaaaaaa1')
    expect(none.calls[1]!.body).toEqual({ body: contractDoc('add-x', [{ name: 'proposal.md', text: bare }], boxes) })
    rmSync(join(path, '.agents', 'changes', 'add-x', 'tasks.md'))
    // A box outside the checklist is not a task.
    change('add-x', `${PROPOSAL}\n## Notes\n\n- [ ] an example\n`)
    await publisher(none.fetchImpl).publish('aaaaaaa1')
    expect(JSON.stringify(none.calls[2]!.body)).not.toContain('an example')
    expect(JSON.stringify(none.calls[2]!.body)).toContain('second box')
    change('add-x')

    // Pressed again before Jira answers: one comment, the same answer for both.
    await writeRecords([work()])
    const twice = jira(ok('14'))
    const both = publisher(twice.fetchImpl)
    expect(await Promise.all([both.publish('aaaaaaa1'), both.publish('aaaaaaa1')])).toEqual([{ key: 'WEB-1' }, { key: 'WEB-1' }])
    expect(twice.calls).toHaveLength(1)
    await both.publish('aaaaaaa1')
    expect(twice.calls.map((c) => c.method)).toEqual(['POST', 'PUT'])
    await writeRecords([work({ jiraComments: { old: '5', 'add-x': '12' } })])

    // Jira has it even if the id cannot be kept.
    chmodSync(process.env['ATRIL_HOME']!, 0o500)
    expect(await publisher(jira(ok('13')).fetchImpl).publish('aaaaaaa1')).toEqual({ key: 'WEB-1' })
    chmodSync(process.env['ATRIL_HOME']!, 0o700)
    expect((await readRecords())[0]!.jiraComments).toEqual({ old: '5', 'add-x': '12' })
  })

  it('a contract that cannot be published says why and keeps the record', async () => {
    const quiet = jira(ok('10'))
    const api = publisher(quiet.fetchImpl)
    expect(await api.publish('aaaaaaa1')).toEqual({ error: 'Este trabajo aún no tiene un cambio de Libretto.', fix: 'retry' })
    change('add-x', '# add-x\n')
    expect(await api.publish('aaaaaaa1')).toEqual({ error: 'El cambio aún no tiene criterios que publicar.', fix: 'retry' })
    change('add-x')
    expect(await api.publish('zzzzzzz9')).toEqual({ error: 'Este trabajo no tiene tarea de Jira.' })
    for (const jiraKey of [undefined, '../../myself', 'WEB-1/x']) {
      await writeRecords([work({ jiraKey })])
      expect(await api.publish('aaaaaaa1')).toEqual({ error: 'Este trabajo no tiene tarea de Jira.' })
    }
    const kept = [work({ jiraComments: { 'add-x': '10' } })]
    await writeRecords(kept)
    expect(await publisher(quiet.fetchImpl, null).publish('aaaaaaa1')).toEqual({ error: 'Conecta Jira en Ajustes.', fix: 'settings' })
    expect(quiet.calls).toEqual([])

    const answers = [
      await publisher(jira(new Response('', { status: 401 })).fetchImpl).publish('aaaaaaa1'),
      await publisher(jira(new Response('', { status: 503 })).fetchImpl).publish('aaaaaaa1'),
      await publisher(jira(new TypeError(`failed ${CREDS.token} ${CREDS.email}`)).fetchImpl).publish('aaaaaaa1'),
      await publisher(jira(ok(7)).fetchImpl).publish('aaaaaaa1')
    ]
    expect(answers[0]).toEqual({ error: 'Jira ha rechazado tu token.', detail: expect.stringContaining('401'), fix: 'settings' })
    expect(answers[1]).toEqual({ error: expect.any(String), detail: expect.stringContaining('503'), fix: 'retry' })
    expect(answers[2]).toEqual({ error: 'No llego a Jira: ¿hay conexión?', detail: expect.any(String), fix: 'retry' })
    expect(answers[3]).toEqual({ error: 'Jira no ha devuelto el comentario.' })
    for (const secret of [CREDS.token, CREDS.email, BASIC]) expect(JSON.stringify(answers)).not.toContain(secret)
    expect((await readRecords()).map((r) => r.jiraComments)).toEqual([{ 'add-x': '10' }])
  })
})
