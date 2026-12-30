import { expect, it } from 'vitest'
import type { FlowStage, StageName, WorkspaceView } from '../../preload/api'
import { workspace } from '../mockApi'
import { first } from './order'

const work = (id: string, more: Partial<WorkspaceView> = {}): WorkspaceView => ({ ...workspace(id, `b-${id}`, true), ...more })
const at = (stage: StageName, closed?: number, total = 4): FlowStage => ({ stage, change: 'x', others: [], ...(closed !== undefined && { checklist: { file: 'p', total, closed } }) })

it('the one further on goes first', () => {
  const goes = (a: WorkspaceView, b: WorkspaceView, flows: Record<string, FlowStage | null> = {}, others: WorkspaceView[] = []): string => {
    const works = [a, b, ...others]
    const one = first(a, b, works, flows)
    // The same whichever is asked first.
    expect(Math.sign(first(b, a, works, flows))).toBe(-Math.sign(one))
    return one < 0 ? a.id : b.id
  }
  const on = (id: string): Partial<WorkspaceView> => ({ on: { key: 'K-1', branch: `b-${id}` } })
  // The one the other started from, straight or through others, however far the other is.
  expect(goes(work('a', on('z')), work('z'), { a: at('landed') })).toBe('z')
  const middle = work('m', on('z'))
  expect(goes(work('a', on('m')), work('z'), { a: at('landed') }, [middle])).toBe('z')
  // Branches that sit on each other do not go round for ever.
  expect(goes(work('a', on('m')), work('b'), {}, [work('m', on('a'))])).toBe('a')
  // Nor a ring that it only leads to.
  expect(goes(work('a', on('m')), work('b'), {}, [work('m', on('n')), work('n', on('m'))])).toBe('a')
  // Nor say of both that they go after the other.
  expect(goes(work('a', on('b')), work('b', on('a')))).toBe('a')
  // By the step, in the order of the bar.
  const steps: StageName[] = ['intake', 'spec', 'plan', 'build', 'done', 'landed']
  steps.slice(1).forEach((s, i) => expect(goes(work('a'), work('z'), { a: at(steps[i]!), z: at(s) })).toBe('z'))
  // Then by the share of the boxes closed, not by their number.
  expect(goes(work('a'), work('z'), { a: at('build', 3, 10), z: at('build', 2, 4) })).toBe('z')
  expect(goes(work('a'), work('z'), { a: at('build'), z: at('build', 1) })).toBe('z')
  expect(goes(work('a'), work('z'), { a: at('build', 0, 0), z: at('build', 1) })).toBe('z')
  // A flow not known is the least.
  expect(goes(work('a'), work('z'), { z: at('intake') })).toBe('z')
  expect(goes(work('a'), work('z'), { a: null, z: at('intake') })).toBe('z')
  expect(goes(work('a'), work('z'), { a: at('no-libretto'), z: at('intake') })).toBe('z')
  // On a draw the older one, one with no date before any, then the id.
  expect(goes(work('a', { createdAt: 9 }), work('z', { createdAt: 5 }))).toBe('z')
  expect(goes(work('a', { createdAt: 5 }), work('z'))).toBe('z')
  expect(goes(work('z', { createdAt: 5 }), work('a', { createdAt: 5 }))).toBe('a')
  expect(goes(work('z'), work('a'))).toBe('a')
})
