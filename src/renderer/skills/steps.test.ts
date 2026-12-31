import { expect, it } from 'vitest'
import { stepOf } from './steps'

it('the step of a skill comes from its name, then from its description', () => {
  const of = (name: string, description?: string) => stepOf({ name, ...(description && { description }) })
  expect(of('react-review')).toBe('review-work')
  // It speaks of requests, tests and design too: the first list wins.
  expect(of('gitlab-mr-review')).toBe('review-work')
  expect(of('review-tests')).toBe('review-work')
  expect(of('mr-description')).toBe('create-pull-request')
  expect(of('git-commit')).toBe('record-work')
  expect(of('go-testing')).toBe('build-and-check')
  expect(of('jira-cli')).toBe('find-work')
  expect(of('figma-design')).toBe('write-spec')
  expect(of('architecture')).toBe('write-plan')
  expect(of('split')).toBe('write-tasks')
  expect(of('readme')).toBe('present-work')
  // The name goes before whatever it is said to do.
  expect(of('jira-cli', 'Review and test your issues')).toBe('find-work')
  expect(of('helper', 'Writes the README and the Docs.')).toBe('present-work')
  expect(of('helper', 'DEBUG: finds the cause')).toBe('build-and-check')
  // Whole words only.
  expect(of('contest', 'Greatest latest preview of planets')).toBeUndefined()
  expect(of('caveman')).toBeUndefined()
})
