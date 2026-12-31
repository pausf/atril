import { expect, it } from 'vitest'
import { scheduleOf } from '../main/bots'
import { botTemplates, NEEDS } from './bot-templates'
import { toFace } from './bot-faces'
import { toLabel } from './bot-labels'
import { translate } from './i18n'

// Made in each test: the mutation gate blames nobody for what is made while a file loads.
const made = () => {
  const es = botTemplates((k) => translate('es', k))
  const en = botTemplates((k) => translate('en', k))
  return { es, en, all: es.flatMap((g) => g.items) }
}

it('every template is whole and can be made', () => {
  const { es, all } = made()
  expect(es.map((g) => [g.title, g.items.map((x) => x.name)])).toEqual([
    ['Código', ['Revisor de MR', 'Detective de fallos', 'Dependencias', 'Sin revisar', 'Recoge trabajos', 'Seguridad', 'Pruebas que faltan']],
    ['Versiones y CI', ['Próxima versión', 'Notas de versión', 'CI en rojo', 'Despliegues']],
    ['Pods', ['Guardia de pods', 'Consumo de los pods', 'Errores en los registros']],
    ['Planificar', ['La semana', 'Documentación al día', 'Escribe specs', 'Limpia el Jira', 'Parte tareas', 'Orden en las issues']],
    ['Para ti', ['La daily', 'Correo importante', 'Antes de la reunión', 'Tu gasto de IA']],
    ['Tienda y web', ['Tienda abierta', 'Traducciones', 'Web rápida', 'Accesible']]
  ])
  expect([all.length, new Set(all.map((x) => x.id)).size, new Set(all.map((x) => x.name)).size]).toEqual([28, 28, 28])
  for (const x of all) {
    expect(x.id).toMatch(/^[a-z-]+$/)
    expect(toFace(x.face)).toEqual(x.face)
    expect(toLabel({ label: x.label, icon: x.icon })).toEqual({ label: x.label, icon: x.icon })
    expect(x.schedule && scheduleOf(x.schedule)).toEqual(x.schedule)
    expect(x.text.length).toBeLessThanOrEqual(600)
    expect(x.name.length).toBeLessThanOrEqual(80)
  }
  // Neighbours never share a colour.
  for (const { items } of es) items.slice(1).forEach((x, i) => expect(x.face.colour).not.toBe(items[i]!.face.colour))
  expect(all.filter((x) => !x.schedule).map((x) => x.id)).toEqual(['bug-detective', 'specs', 'splits'])
  expect(all.flatMap((x) => (x.needs ? [[x.id, x.needs]] : []))).toEqual([['jira', 'jira'], ['splits', 'jira'], ['issues', 'github'], ['mail', 'mail'], ['meeting', 'calendar']])
  expect(NEEDS).toEqual(['mail', 'calendar', 'jira', 'github'])
  const when = (id: string): unknown => all.find((x) => x.id === id)!.schedule
  expect([when('mr-reviewer'), when('dependencies'), when('not-reviewed'), when('red-ci')]).toEqual([{ kind: 'weekdays', time: '09:00' }, { kind: 'weekly', weekday: 1, time: '10:00' }, { kind: 'daily', time: '18:00' }, { kind: 'hourly', minute: 0 }])
})

it('every template reads in both languages', () => {
  const { es, en } = made()
  const texts = (gs: typeof es): string[][] => gs.map((g) => [g.title, ...g.items.flatMap((x) => [x.name, x.about, x.text])])
  const same = texts(es).flatMap((row, i) => row.filter((s, j) => s === texts(en)[i]![j]))
  expect(same).toEqual(['Pods'])
  expect(texts(en).flat().filter((s) => /[áéíóúñ¿¡]|@@/.test(s))).toEqual([])
})

it('every template says what it leaves to the person', () => {
  for (const x of made().all) expect(x.text).toMatch(/\. Solo mira y cuéntamelo: no escribas a nadie, publiques, fusiones, borres ni cambies archivos por tu cuenta\.$/)
})
