import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { byText, filled, iconFor, iconNames, ICONS, labelFor, searched, toLabel } from './bot-labels'
import { translate, type Lang } from './i18n'

const says = (lang: Lang) => (text: string): string => translate(lang, text)
const [es, en] = [says('es'), says('en')]

it('each icon is found by its name, in both languages', () => {
  expect([ICONS.length, new Set(ICONS.map((i) => i.id)).size]).toEqual([67, 67])
  expect(readFileSync('src/preload/bot-icons.LICENSE', 'utf8')).toContain('ISC License')
  // Only shapes: they are painted as they come.
  expect(ICONS.filter((i) => !/^(<(path|circle|rect|line|ellipse|polyline|polygon)( [a-z\d]+="[\w\s.,-]+")+\/>)+$/.test(i.draw)).map((i) => i.id)).toEqual([])
  const about = ICONS.filter((i) => i.id !== 'bot').map((i) => i.id)
  for (const t of [es, en]) {
    const names = iconNames(t)
    expect(Object.keys(names)).toEqual(ICONS.map((i) => i.id))
    expect(about.filter((id) => iconFor(names[id]!) !== id)).toEqual([])
    expect(Object.values(names).filter((n) => n.length > 24)).toEqual([])
  }
  expect([iconNames(es)['bot'], iconNames(en)['bot']]).toEqual(['Otro', 'Other'])
  expect([iconFor('Otro'), iconFor('Other'), iconFor('')]).toEqual([undefined, undefined, undefined])
})

it('what a text is about is known by its words', () => {
  const about: [string, string | undefined][] = [
    ['Avísame si falla un pago', 'credit-card'],
    ['Tell me each day if a PAYMENT fails', 'credit-card'],
    ['Avisos de cada día', 'clock'],
    ['Traducción de los textos', 'languages'],
    ['pide cita', 'calendar'],
    ['mira los PRs', 'git-pull-request'],
    // How it is told says less than what it is about.
    ['Vigila la basura', 'trash-2'],
    ['Resumen del correo', 'mail'],
    ['El correo de cada mañana', 'mail'],
    ['Ideas para el café', 'coffee'],
    ['Ada', undefined],
    ['circo', undefined]
  ]
  expect(about.map(([text]) => [text, iconFor(text)])).toEqual(about)
  expect([labelFor(es, 'un pago'), labelFor(en, 'un pago'), labelFor(es, 'Ada')]).toEqual([{ label: 'Pagos', icon: 'credit-card' }, { label: 'Payments', icon: 'credit-card' }, undefined])
  const order = ICONS.map((i) => i.id)
  expect(byText('')).toEqual(order)
  expect(byText('seguridad de los pagos')).toEqual(['shield', 'credit-card', ...order.filter((i) => i !== 'shield' && i !== 'credit-card')])
  expect([searched(es, ' PAGO '), searched(es, 'pay'), searched(en, 'segur'), searched(es, 'del equipo'), searched(es, 'zzz')]).toEqual([['credit-card'], ['credit-card'], ['shield'], ['heart'], []])
  // By how a word begins, in the other language too.
  expect(searched(en, 'cob')).toEqual(['credit-card'])
  expect(searched(es, '')).toEqual(order)
})

it('only a label that fits and an icon there is', () => {
  expect(toLabel({ label: ` ${'x'.repeat(24)}\n`, icon: 'bug', more: 1 })).toEqual({ label: 'x'.repeat(24), icon: 'bug' })
  expect([toLabel({ label: 'Mis\n  pagos' }), toLabel({ label: 'Ada' }), toLabel({ label: ' ', icon: 'bug' })]).toEqual([{ label: 'Mis pagos', icon: 'credit-card' }, { label: 'Ada', icon: 'bot' }, { label: '', icon: 'bug' }])
  for (const bad of [undefined, null, 'x', {}, { icon: 'bug' }, { label: 7, icon: 'bug' }, { label: 'x'.repeat(25), icon: 'bug' }, { label: 'x', icon: 'nope' }, { label: 'x', icon: null }]) expect([bad, toLabel(bad)]).toEqual([bad, undefined])
})

it('what the person chose goes first, then what Claude said', () => {
  const guess = { label: 'Cobros', icon: 'coins' }
  expect(filled(es, {}, undefined, 'un pago')).toEqual({ label: 'Pagos', icon: 'credit-card' })
  expect(filled(es, {}, guess, 'un pago')).toEqual(guess)
  expect(filled(es, { label: '' }, guess, 'un pago')).toEqual({ label: '', icon: 'coins' })
  expect(filled(es, { icon: 'bug' }, guess, 'un pago')).toEqual({ label: 'Cobros', icon: 'bug' })
  expect(filled(es, {}, undefined, 'Ada')).toEqual({ label: '', icon: 'bot' })
  // An icon by itself brings its name, unless the person wants none.
  expect(filled(es, { icon: 'bug' }, undefined, 'Ada')).toEqual({ label: 'Errores', icon: 'bug' })
  expect(filled(es, { label: '', icon: 'bug' }, undefined, 'Ada')).toEqual({ label: '', icon: 'bug' })
})
