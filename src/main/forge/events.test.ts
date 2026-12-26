import { describe, expect, it } from 'vitest'
import { githubEvents, gitlabEvents } from './events'

const at = (m: number): string => new Date(Date.UTC(2026, 11, 8, 13, m)).toISOString()

describe('what happened in an mr', () => {
  it('what happened on github is told in one shape', () => {
    const by = (event: string, id: number, m: number, o: object = {}) => ({ event, id, actor: { login: 'eva' }, created_at: at(m), ...o })
    const review = (id: number, state: string, body: string | null, o: object = {}) => ({ event: 'reviewed', id, user: { login: 'leo' }, submitted_at: at(id), state, body, ...o })
    // The shapes are those of four open requests of a public repository, 2026-12-26.
    expect(
      githubEvents([
        { event: 'committed', sha: 'ddceeb', author: { name: 'Eva Ruiz', date: at(0) }, committer: { name: 'GitHub', date: at(1) } },
        by('review_requested', 2, 2, { requested_reviewer: { login: 'leo' } }),
        by('review_requested', 3, 3, { requested_team: { name: 'Pagos' } }),
        by('review_requested', 4, 4),
        review(5, 'commented', ''),
        review(6, 'commented', 'Lo miro mañana'),
        review(7, 'changes_requested', '<!-- bot -->\n<!-- v2 -->\nFalta una prueba\n\n```html\n<!-- esto se ve -->\n```'),
        review(8, 'approved', 'Bien <!-- y esto se queda -->'),
        review(18, 'approved', null),
        review(9, 'dismissed', 'Ya no aplica'),
        review(10, 'dismissed', ' \n'),
        review(11, 'pending', 'a medias', { submitted_at: undefined }),
        by('head_ref_force_pushed', 12, 12),
        by('convert_to_draft', 13, 13),
        by('ready_for_review', 14, 14, { actor: null }),
        by('labeled', 15, 15),
        by('merged', 16, 16),
        by('toString', 17, 17),
        { event: 'committed', sha: 'sinfecha', author: { name: 'Eva Ruiz' } }
      ])
    ).toEqual([
      { id: 'ddceeb', kind: 'commits', who: 'Eva Ruiz', at: at(1), n: 1 },
      { id: '2', kind: 'asked', who: 'eva', at: at(2), people: ['leo'] },
      { id: '3', kind: 'asked', who: 'eva', at: at(3), people: ['Pagos'] },
      { id: '6', kind: 'reviewed', who: 'leo', at: at(6), body: 'Lo miro mañana' },
      { id: '7', kind: 'changes', who: 'leo', at: at(7), body: 'Falta una prueba\n\n```html\n<!-- esto se ve -->\n```' },
      { id: '8', kind: 'approved', who: 'leo', at: at(8), body: 'Bien <!-- y esto se queda -->' },
      { id: '18', kind: 'approved', who: 'leo', at: at(18) },
      { id: '9', kind: 'reviewed', who: 'leo', at: at(9), body: 'Ya no aplica' },
      { id: '12', kind: 'forced', who: 'eva', at: at(12) },
      { id: '13', kind: 'draft', who: 'eva', at: at(13) },
      { id: '14', kind: 'ready', who: 'ghost', at: at(14) }
    ])
  })

  it('what happened on gitlab is read from its notes', () => {
    const note = (id: number, body: string | undefined, o: object = {}) => ({ id, system: true, author: { username: 'eva' }, created_at: at(id), body, ...o })
    const told = (body: string) => gitlabEvents([note(1, body)]).map((e) => ({ ...e, id: undefined, who: undefined, at: undefined }))
    expect(gitlabEvents([note(1, 'added 1 commit\n\n<ul><li>d6cd1e2b - algo</li></ul>\n\n[Compare with previous version](/x)'), note(2, 'added 9 commits', { system: false }), note(3, undefined), note(4, 'approved this merge request', { author: null })])).toEqual([
      { id: '1', kind: 'commits', who: 'eva', at: at(1), n: 1 },
      { id: '4', kind: 'approved', who: 'ghost', at: at(4) }
    ])
    expect(told('added 12 commits\n\n<ul>…')).toEqual([{ kind: 'commits', n: 12 }])
    expect(told('requested review from @ana, @leo.m, and @max-1 and removed review request for @eva')).toEqual([{ kind: 'asked', people: ['ana', 'leo.m', 'max-1'] }])
    expect(told('requested review from @ana and removed approval')).toEqual([{ kind: 'asked', people: ['ana'] }])
    expect(told('unapproved this merge request')).toEqual([{ kind: 'unapproved' }])
    expect(told('requested changes')).toEqual([{ kind: 'changes' }])
    expect(told('marked this merge request as **draft** from d6cd1e2b')).toEqual([{ kind: 'draft' }])
    expect(told('marked this merge request as **ready**')).toEqual([{ kind: 'ready' }])
    for (const other of ['removed review request for @eva', 'left review comments', 'changed the description', 'mentioned in issue #3: added 2 commits', 'added ~bug label', 'he approved this merge request', 'and requested review from @ana', 'was unapproved this merge request', 'not requested changes', 'was marked this merge request as **draft**']) expect(told(other), other).toEqual([])
  })
})
