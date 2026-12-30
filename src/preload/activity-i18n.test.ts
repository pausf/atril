import { describe, expect, it } from 'vitest'
import { claudeFailed, localiseActivity } from './activity-i18n'
import { translate } from './i18n'

describe('activity lines', () => {
  it('why Claude stopped it is said in english', () => {
    const lines = {
      'Se ha parado: has llegado al límite de Claude': "It has stopped: you have reached Claude's limit",
      'Se ha parado: Claude necesita que vuelvas a iniciar sesión': 'It has stopped: Claude needs you to sign in again',
      'Se ha parado por un error': 'It has stopped because of an error',
      'Se ha parado por un error: API Error: 500': 'It has stopped because of an error: API Error: 500'
    }
    for (const [line, english] of Object.entries(lines)) {
      expect(localiseActivity(line, (k, v) => translate('en', k, v))).toBe(english)
      expect(localiseActivity(line, (k, v) => translate('es', k, v))).toBe(line)
      expect(claudeFailed(line)).toBe(true)
    }
    expect([claudeFailed(undefined), claudeFailed('Claude dice: Se ha parado')]).toEqual([false, false])
  })

  it('what one agent tells another is said in english', () => {
    const line = 'Le dice a otro agente: Hola'
    expect(localiseActivity(line, (k, v) => translate('en', k, v))).toBe('Tells another agent: Hola')
    expect(localiseActivity(line, (k, v) => translate('es', k, v))).toBe(line)
  })

  it('the keeps-going line is said in english', () => {
    const line = 'Sigue: le quedan casillas abiertas'
    expect(localiseActivity(line, (k, v) => translate('en', k, v))).toBe('Keeps going: boxes still open')
    expect(localiseActivity(line, (k, v) => translate('es', k, v))).toBe(line)
  })
})
