// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FlowDocs, FlowStage } from '../../preload/api'
import { App } from '../App'
import { mockApi, mockSystemTheme, workspace } from '../mockApi'
import { findingsOf } from './findings'

const SECTION = [
  '## Review findings',
  '- fixed: W1 proof did not fail — now it does',
  '- stopped: the race in watch.ts — two tries failed',
  '- not ours: a product call on the copy — needs Pau',
  '- accepted: a rare log typo — the next run rewrites it',
  ''
].join('\n')
const docs = (text: string): FlowDocs => ({ change: 'add-x', files: [{ name: 'proposal.md', text, mtimeMs: 1 }] })
const done: FlowStage = { stage: 'terminado', change: 'add-x', others: [] }

async function boot(text: string) {
  const api = mockApi(
    { workspaces: [workspace('aaaaaaa1', 'PF-1', false)], states: { aaaaaaa1: 'needs-you' }, flow: done, docs: docs(text) },
    { tutorialSeen: true, theme: 'auto', folded: {} }
  )
  render(createElement(App))
  await userEvent.setup().click(await screen.findByRole('button', { name: /^PF-1/ }))
  await screen.findByText('add-x')
  return api
}
const section = (): Promise<HTMLElement> => screen.findByText(/hallazgos? del revisor$|El revisor no encontró nada/).then((h) => h.closest<HTMLElement>('.ffindings')!)

beforeEach(() => mockSystemTheme(false))
afterEach(cleanup)

describe('review findings', () => {
  it('the review findings section is parsed', () => {
    // W1100: one case per clause.
    expect(findingsOf('# x\n- fixed: no section')).toBeNull()
    expect(findingsOf('```\n## Review findings\n- fixed: fenced heading\n```')).toBeNull()
    const text = [
      '- fixed: before the section',
      '## Review findings   ',
      '- fixed:   one   two  ',
      '  - STOPPED: shouted',
      '- not  ours: wide gap',
      '- Accepted:  rare   one',
      '~~~',
      '- fixed: in a tilde fence',
      '```',
      '- fixed: still in the tilde fence',
      '~~~',
      '- fixed:   ',
      '- notours: glued',
      '* fixed: a star',
      'Nothing found.',
      '- fixed: one two',
      '## Approach',
      '- fixed: after the section'
    ].join('\n')
    expect(findingsOf(text)).toEqual([
      { state: 'fixed', text: 'one two' },
      { state: 'stopped', text: 'shouted' },
      { state: 'not-ours', text: 'wide gap' },
      { state: 'accepted', text: 'rare one' },
      { state: 'fixed', text: 'one two' }
    ])
    expect(findingsOf('## Review findings\n  nothing FOUND.  \n')).toEqual([])
    expect(findingsOf('## Review findings\nAll good, nothing to see.\n- fixed:\n')).toBeNull()
    // «Nothing found.» is the whole line, not part of one.
    expect(findingsOf('## Review findings\nWell, nothing found.\n')).toBeNull()
    expect(findingsOf('## Review findings\nNothing found. Except one thing\n')).toBeNull()
  })

  it('the panel lists the review findings with their state', async () => {
    // W1101: one case per clause.
    const api = await boot(`## Decision log\n- Q: Where? → A: here (assumed).\n\n${SECTION}`)
    const sec = await section()
    const title = within(sec).getByText('4 hallazgos del revisor')
    expect(title.closest('button')).toBeNull()
    const panel = document.querySelector<HTMLElement>('aside.right')!
    // The checklist row and the assumed decisions load on their own: wait for them, don't race them.
    await vi.waitFor(() => expect([panel.querySelector('.crow'), panel.querySelector('.fassumed')]).not.toContain(null))
    const after = (a: Element, b: Element): boolean => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(after(panel.querySelector('.crow')!, sec)).toBe(true)
    expect(after(panel.querySelector('.fassumed')!, sec)).toBe(true)

    const rows = [...sec.querySelectorAll('li')]
    expect(rows.map((r) => [r.querySelector('.ff-state')!.className, r.querySelector('.ff-state')!.textContent])).toEqual([
      ['ff-state ff-fixed', 'arreglado'],
      ['ff-state ff-stopped', 'parado'],
      ['ff-state ff-notours', 'no era nuestro'],
      ['ff-state ff-accepted', 'aceptado']
    ])
    const line = within(sec).getByText('W1 proof did not fail — now it does')
    expect(line.getAttribute('title')).toBe('W1 proof did not fail — now it does')
    expect(sec.querySelector('button, [aria-expanded]')).toBeNull()
    // The whole text wraps: no rule cuts it to one line with an ellipsis.
    const css = readFileSync(join(__dirname, '../styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const text = [...css.matchAll(/(?:^|\})\s*\.ff-text\s*\{([^}]*)\}/g)].map((m) => m[1]).join(';')
    expect(text).not.toMatch(/text-overflow|nowrap/)
    expect(text).toMatch(/overflow-wrap:\s*anywhere/)

    // The agent rewrites the section: the rows follow.
    vi.mocked(api.flowApi.docs).mockResolvedValue(docs('## Review findings\n- fixed: only this one\n'))
    act(() => api.pushFlow('aaaaaaa1', { ...done }))
    await within(sec).findByText('1 hallazgo del revisor')
    within(sec).getByText('only this one')
    expect(within(sec).queryByText(/race in watch/)).toBeNull()
    cleanup()

    await boot('## Checklist\n- [x] done\n')
    expect(document.querySelector('.ffindings')).toBeNull()
  })

  it('a clean review says the reviewer found nothing', async () => {
    // W1102
    await boot('## Review findings\n\nNothing found.\n')
    const sec = await section()
    expect(sec.textContent).toBe('El revisor no encontró nada')
  })

  it('the bundled review-work skill writes the section the panel reads', () => {
    // W1103: the sentence verbatim, and the example's body parsed.
    const skill = readFileSync(join(__dirname, '../../../resources/libretto/skills/review-work/SKILL.md'), 'utf8').replace(/\s+/g, ' ')
    expect(skill).toContain(
      "Once the fix pass ends, write the section `## Review findings` at the end of the change's `proposal.md`, replacing any earlier one: one line per finding, in the order they came back, starting `- fixed:`, `- stopped:`, `- not ours:` or `- accepted:`, or the single line `Nothing found.` when the reviewer returned nothing found; a reviewer that did not return twice is one `- stopped:` line; a change with no `proposal.md` gets no section."
    )
    const raw = readFileSync(join(__dirname, '../../../resources/libretto/skills/review-work/SKILL.md'), 'utf8')
    const block = /^```[^\n]*\n(## Review findings\n[\s\S]*?)^```/m.exec(raw)
    expect(block).not.toBeNull()
    expect(findingsOf(block![1]!)?.map((f) => f.state)).toEqual(['fixed', 'stopped', 'not-ours', 'accepted'])
  })
})
