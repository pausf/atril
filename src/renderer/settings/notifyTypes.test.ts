import { expect, it } from 'vitest'
import { translate } from '../../preload/i18n'
import type { T } from '../ui'
import { example, typeGroups } from './notifyTypes'

const t: T = (key, vars) => translate('es', key, vars)

it('the notice of an automation has its row and its example', () => {
  const rows = typeGroups(t, 15)[0]!.rows
  expect(rows.at(-4)).toEqual({ k: 'auto', label: 'Una automatización ha encontrado algo', ex: 'Salud del repo · 1 dependencia tiene un fallo de seguridad grave (pnpm-lock.yaml)', fresh: true })
  expect(rows.at(-3)).toEqual({ k: 'bot', label: 'Un bot te necesita o ha contestado', ex: 'Ada · Te pide permiso: pnpm install', fresh: true })
  expect(rows.at(-5)).toMatchObject({ k: 'qa', ex: 'WEB-3535 · 5 pasan, 1 falla. Ver informe ›' })
  expect(rows.at(-2)).toEqual({ k: 'leave', label: 'Otra IA pide permiso', ex: 'Fusionar una MR', fresh: true })
  expect(example(t, 'leave', 15)).toEqual({ title: 'Otra IA pide permiso', body: 'Fusionar una MR', actions: [] })
  expect(example(t, 'bot', 15)).toEqual({ title: 'Ada', body: 'Te pide permiso: pnpm install', actions: [] })
  expect(example(t, 'auto', 15)).toEqual({ title: 'Salud del repo', body: '1 dependencia tiene un fallo de seguridad grave (pnpm-lock.yaml)', actions: [] })
})

it('the notice of a fallen pod has its row and its example', () => {
  expect(typeGroups(t, 15)[0]!.rows.at(-1)).toEqual({ k: 'pod', label: 'Se cae un pod que vigilas', ex: 'payments se ha caído · Se reinicia sin parar · pay · shop', fresh: true })
  expect(example(t, 'pod', 15)).toEqual({ title: 'payments se ha caído', body: 'Se reinicia sin parar · pay · shop', actions: [] })
})
