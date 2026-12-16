import { describe, expect, it } from 'vitest'
import { localiseActivity } from './activity-i18n'
import { translate } from './i18n'

describe('activity lines', () => {
  it('the keeps-going line is said in english', () => {
    const line = 'Sigue: le quedan casillas abiertas'
    expect(localiseActivity(line, (k, v) => translate('en', k, v))).toBe('Keeps going: boxes still open')
    expect(localiseActivity(line, (k, v) => translate('es', k, v))).toBe(line)
  })
})
