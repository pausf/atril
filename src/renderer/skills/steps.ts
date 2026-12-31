import type { SkillItem, StageName } from '../../preload/api'
import type { T } from '../ui'

export type Step = 'find-work' | 'write-spec' | 'write-plan' | 'write-tasks' | 'review-spec' | 'build-and-check' | 'review-work' | 'present-work' | 'record-work' | 'create-pull-request'

/** K55: from the task to the merge request, each by its plain name. */
export const steps = (t: T): [Step, string][] => [
  ['find-work', t('Find@@phase')],
  ['write-spec', t('Agree@@phase')],
  ['write-plan', t('Plan@@phase')],
  ['write-tasks', t('Split@@phase')],
  ['review-spec', t('Read it fresh')],
  ['build-and-check', t('Build@@phase')],
  ['review-work', t('Review@@phase')],
  ['present-work', t('Present@@phase')],
  ['record-work', t('Save@@phase')],
  ['create-pull-request', t('Open the MR')]
]

/** K57: where a work is by its stage. */
export const STAGES: Partial<Record<StageName, Step>> = { intake: 'find-work', spec: 'write-spec', plan: 'write-plan', build: 'build-and-check', done: 'review-work', landed: 'create-pull-request' }

/** K54: read by a helper's words, in this order: «gitlab-mr-review» reviews. */
const helps = (): [Step, string][] => [
  ['review-work', 'review audit lint'],
  ['create-pull-request', 'pr mr pull merge changelog release'],
  ['record-work', 'commit commits git worktree worktrees'],
  ['build-and-check', 'test tests testing debug debugging build implement refactor simplify migration'],
  ['find-work', 'jira issue issues ticket tickets backlog'],
  ['write-spec', 'spec specs design figma requirements interview'],
  ['write-plan', 'plan architecture'],
  ['write-tasks', 'tasks checklist split'],
  ['present-work', 'doc docs document readme slides report video']
]

const byWords = (text: string): Step | undefined => {
  const said = new Set(text.toLowerCase().split(/[^a-z0-9]+/))
  return helps().find(([, words]) => words.split(' ').some((w) => said.has(w)))?.[0]
}

/** K54: undefined, in all. */
export const stepOf = (i: Pick<SkillItem, 'name' | 'description'>): Step | undefined => byWords(i.name) ?? byWords(i.description ?? '')
