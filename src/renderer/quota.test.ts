import { expect, it } from 'vitest'
import { translate } from '../preload/i18n'
import { resetLabel } from './quota'

it('when it fills up again is said as near as it is', () => {
  const now = new Date('2026-12-28T23:00:00')
  const say = (day: string): string | null => resetLabel((k, p) => translate('es', k, p), 'es-ES', new Date(day).toISOString(), now)
  expect([say('2026-12-28T23:59:59'), say('2026-12-29T02:00:00'), say('2026-12-31T09:00:00')]).toEqual(['mañana 00:00', 'mañana 02:00', 'el jueves 09:00'])
  expect([resetLabel(String, 'es-ES', null, now), resetLabel(String, 'es-ES', 'soon', now)]).toEqual([null, null])
})
