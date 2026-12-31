/** K55: the ten steps of a task, by the skill of Libretto that is each. */
export const SKILL_STEPS = ['find-work', 'write-spec', 'write-plan', 'write-tasks', 'review-spec', 'build-and-check', 'review-work', 'present-work', 'record-work', 'create-pull-request'] as const
export type SkillStep = (typeof SKILL_STEPS)[number]
/** Where a skill helps: a step, or all. */
export type SkillPlace = SkillStep | 'all'
