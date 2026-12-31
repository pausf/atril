import type { SkillItem, StageName } from '../../preload/api'
import type { IconName } from '../components/Icon'
import type { T } from '../ui'

export type Step = 'find-work' | 'write-spec' | 'write-plan' | 'write-tasks' | 'review-spec' | 'build-and-check' | 'review-work' | 'present-work' | 'record-work' | 'create-pull-request'

/** K55: from the task to the merge request, each by its plain name and its icon. */
export const steps = (t: T): [Step, string, IconName][] => [
  ['find-work', t('Find@@phase'), 'find'],
  ['write-spec', t('Agree@@phase'), 's-spec'],
  ['write-plan', t('Plan@@phase'), 's-plan'],
  ['write-tasks', t('Split@@phase'), 'tasks'],
  ['review-spec', t('Read it fresh'), 'look'],
  ['build-and-check', t('Build@@phase'), 's-build'],
  ['review-work', t('Review@@phase'), 'shield'],
  ['present-work', t('Present@@phase'), 'a-says'],
  ['record-work', t('Save@@phase'), 'keep'],
  ['create-pull-request', t('Open the MR'), 'mr']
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
  const said = new Set(text.toLowerCase().split(/[^a-z0-9]/))
  return helps().find(([, words]) => words.split(' ').some((w) => said.has(w)))?.[0]
}

/** K54: undefined, in all. */
export const stepOf = (i: Pick<SkillItem, 'name' | 'description'>): Step | undefined => byWords(i.name) ?? byWords(i.description ?? '')
