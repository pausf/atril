import { expect, it } from 'vitest'
import type { JiraIssue, LinkCard, MrItem, MrLists } from '../preload/api'
import { cardsOf, namedOf, serveLinks, type Known } from './links'

const mr = (url: string, title: string, more: Partial<MrItem> = {}): MrItem => ({ forge: 'github', url, title, project: 'acme/shop', author: 'ana', updatedAt: '', ...more })
const lists = (more: Partial<MrLists>): MrLists => ({ connected: [], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [], ...more })
const GH = 'https://github.com/acme/shop/pull/'
const LAB = 'https://git.acme.dev/web/shop/-/merge_requests/'
const known: Known = {
  mrs: lists({ mine: [mr(`${GH}1`, 'Cupones', { conflict: true, ci: 'fail' }), mr(`${GH}2`, 'Tazas', { ci: 'fail', mergeable: true })], review: [mr(`${LAB}3`, 'Pagos', { mergeable: true, ci: 'pass' })], following: [mr(`${GH}4`, 'Fotos')] }),
  issues: [{ key: 'WEB-7', summary: 'El carrito', status: 'En curso' } as JiraIssue],
  jira: 'https://acme.atlassian.net',
  gitlab: 'https://git.acme.dev'
}
const NONE: Known = { mrs: null, issues: [], jira: undefined, gitlab: undefined }
const one = (url: string, k = known): LinkCard | undefined => cardsOf([url], k)[0]

it('each address says what it is without asking anybody', async () => {
  expect(one(`${GH}1/files?w=1#diff`)).toEqual({ url: `${GH}1`, kind: 'mr', ref: 'acme/shop#1', title: 'Cupones', state: 'En conflicto', tone: 'bad', here: true })
  expect(one(`${GH}2`)).toMatchObject({ state: 'La CI falla', tone: 'bad' })
  expect(one(`${LAB}3/diffs`)).toEqual({ url: `${LAB}3`, kind: 'mr', ref: 'web/shop!3', title: 'Pagos', state: 'Lista para fusionar', tone: 'ok', here: true })
  expect(one(`${GH}4`)).toEqual({ url: `${GH}4`, kind: 'mr', ref: 'acme/shop#4', title: 'Fotos', here: true })
  // Capitals do not make another one; its screen knows it by the address of the list.
  expect(one('https://github.com/Acme/SHOP/pull/4')).toMatchObject({ url: `${GH}4`, title: 'Fotos', here: true })
  expect(cardsOf(['https://github.com/Acme/shop/pull/9', `${GH}9`], known)).toEqual([{ url: 'https://github.com/Acme/shop/pull/9', kind: 'mr', ref: 'Acme/shop#9' }])
  expect(cardsOf(['https://figma.com/file/a/X', 'https://figma.com/file/A/X'], known)).toHaveLength(2)
  // In no list: what its address says.
  expect(one(`${GH}9`)).toEqual({ url: `${GH}9`, kind: 'mr', ref: 'acme/shop#9' })
  expect(one('https://gitlab.com/a/b/c/-/merge_requests/12', NONE)).toEqual({ url: 'https://gitlab.com/a/b/c/-/merge_requests/12', kind: 'mr', ref: 'a/b/c!12' })
  expect(one('https://acme.atlassian.net/browse/WEB-7?focusedId=1')).toEqual({ url: 'https://acme.atlassian.net/browse/WEB-7', kind: 'task', ref: 'WEB-7', title: 'El carrito', state: 'En curso' })
  expect(one('https://acme.atlassian.net/browse/OPS2-81/')).toEqual({ url: 'https://acme.atlassian.net/browse/OPS2-81', kind: 'task', ref: 'OPS2-81' })
  const file = 'https://www.figma.com/design/AbC1/Ficha-de-la-taza-%C3%A1?node-id=1-2'
  expect(one(file, NONE)).toEqual({ url: file, kind: 'figma', ref: 'Figma', title: 'Ficha de la taza á' })
  for (const at of ['file', 'board', 'proto', 'slides']) expect(one(`https://figma.com/${at}/AbC1/Uno`)).toMatchObject({ title: 'Uno' })
  for (const bare of ['AbC1', 'AbC1/', 'AbC1/--', 'AbC1/%E0%A4%A']) expect(one(`https://figma.com/file/${bare}`)).toEqual({ url: `https://figma.com/file/${bare}`, kind: 'figma', ref: 'Figma' })

  // Another host, another scheme, another page, or no address.
  const not = ['http://github.com/a/b/pull/1', 'https://github.com:444/a/b/pull/1', 'https://github.com.evil.dev/a/b/pull/1', 'https://evil.dev/github.com/a/b/pull/1', 'https://github.com@evil.dev/a/b/pull/1',
    'https://github.com/a/b/pull/1x', 'https://github.com/a/b/pull/', 'https://github.com/a/b/issues/1', 'https://github.com/a/pull/1', 'https://github.com/x/a/b/pull/1', 'https://gitlab.com/shop/-/merge_requests/1', 'https://gitlab.com//a/b/-/merge_requests/1', 'https://gitlab.com/a/b/-/issues/1', 'https://gitlab.com/a/b/-/merge_requests/1x', 'https://git.other.dev/a/b/-/merge_requests/1',
    'https://other.atlassian.net/browse/WEB-7', 'https://acme.atlassian.net/browse/web', 'https://acme.atlassian.net/x/browse/WEB-7', 'https://acme.atlassian.net/browse/WEB-7x', 'https://figma.com/community/AbC1', 'https://figma.com/x/file/AbC1/Uno', 'https://notfigma.com/file/AbC1/Uno', 'github.com/a/b/pull/1', '']
  expect(cardsOf(not, known)).toEqual([])
  expect(one('https://git.acme.dev/web/shop/-/merge_requests/3', NONE)).toBeUndefined()
  expect(one('https://acme.atlassian.net/browse/WEB-7', NONE)).toBeUndefined()

  // The first six different ones that are something, in their order.
  const many = [...not, `${GH}5`, `${GH}5/files`, ...[6, 7, 8, 9, 10, 11].map((n) => `${GH}${n}`)]
  expect(cardsOf(many, NONE).map((c) => c.ref)).toEqual([5, 6, 7, 8, 9, 10].map((n) => `acme/shop#${n}`))

  let ask: (e: unknown, urls: unknown) => Promise<unknown> = async () => null
  let asked = 0
  serveLinks({ handle: (ch: string, h: never) => void (ch === 'atril:chat:links' && (ask = h)) }, async () => (asked++, known))
  expect(await ask(null, [5, [`${GH}1`], `${GH}4`, null])).toMatchObject([{ title: 'Fotos' }])
  expect([await ask(null, 'https://github.com/a/b/pull/1'), await ask(null, undefined), await ask(null, {})]).toEqual([[], [], []])
  expect(asked).toBe(1)
})

it('what was read can be named without asking anybody', async () => {
  const refs = (k: Known): string[] => namedOf(k).map((c) => c.ref)
  const mine = known.mrs!.mine
  expect(refs({ ...known, mrs: { ...known.mrs!, review: [...known.mrs!.review, mine[0]!] } })).toEqual(['acme/shop#1', 'acme/shop#2', 'web/shop!3', 'acme/shop#4', 'WEB-7'])
  expect(namedOf(known)[0]).toMatchObject({ url: `${GH}1`, kind: 'mr', title: 'Cupones' })
  expect(namedOf(known)[4]).toEqual({ url: 'https://acme.atlassian.net/browse/WEB-7', kind: 'task', ref: 'WEB-7', title: 'El carrito', state: 'En curso' })
  // More than the cards of a message.
  expect(namedOf({ ...NONE, mrs: lists({ mine: Array.from({ length: 9 }, (_, i) => mr(`${GH}${i}`, 'x')) }) })).toHaveLength(9)
  expect(refs({ ...known, jira: undefined })).toEqual(['acme/shop#1', 'acme/shop#2', 'web/shop!3', 'acme/shop#4'])
  expect([refs(NONE), refs({ ...known, mrs: null })]).toEqual([[], ['WEB-7']])
  let ask: () => Promise<unknown> = async () => null
  serveLinks({ handle: (ch: string, h: never) => void (ch === 'atril:chat:known' && (ask = h)) }, async () => known)
  expect(await ask()).toEqual(namedOf(known))
})
