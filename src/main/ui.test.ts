import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanTmp, tmp } from './test-helpers'
import { PALETTES } from '../preload/themes'
import { patchUi, readUi } from './ui'

beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
})
afterEach(() => {
  cleanTmp()
  delete process.env['ATRIL_HOME']
})

describe('ui store', () => {
  it('starts with the tutorial pending and the automatic theme', async () => {
    expect(await readUi()).toEqual({ tutorialSeen: false, theme: 'auto', folded: {}, language: 'system', palette: 'original' })
  })

  it('persists patches and merges folded sections key by key', async () => {
    await patchUi({ theme: 'dark', folded: { repos: true } })
    await Promise.all([patchUi({ folded: { work: true } }), patchUi({ tutorialSeen: true })])
    expect(await readUi()).toEqual({ tutorialSeen: true, theme: 'dark', folded: { repos: true, work: true }, language: 'system', palette: 'original' })
    await patchUi({ folded: { repos: false } })
    expect((await readUi()).folded).toEqual({ repos: false, work: true })
  })

  it('drops invalid values and survives a corrupt file', async () => {
    await patchUi({ theme: 'neon', tutorialSeen: 'yes', folded: { a: 1 } })
    expect(await readUi()).toEqual({ tutorialSeen: false, theme: 'auto', folded: {}, language: 'system', palette: 'original' })
    writeFileSync(join(process.env['ATRIL_HOME']!, 'ui.json'), '{nope')
    expect((await readUi()).theme).toBe('auto')
  })
  it('saved requests merge by name and an empty one goes', async () => {
    await patchUi({ theme: 'dark', asks: { Revisar: 'Mira {{fichero}}' } })
    await Promise.all([patchUi({ asks: { Subir: 'Sube la rama' } }), patchUi({ asks: { Otra: 'x' } })])
    expect(await readUi()).toMatchObject({ theme: 'dark', asks: { Revisar: 'Mira {{fichero}}', Subir: 'Sube la rama', Otra: 'x' } })
    await patchUi({ asks: { Revisar: 'Otro texto', Subir: '', Otra: '' } })
    await patchUi({ asks: { '': 'x', ' a': 'x', largo: 'y'.repeat(4001), ['n'.repeat(61)]: 'x', num: 3, blank: '   ' } })
    // Too long to keep is not a way to delete.
    await patchUi({ asks: { Revisar: 'y'.repeat(4001) } })
    expect((await readUi()).asks).toEqual({ Revisar: 'Otro texto' })
    await patchUi({ asks: { ['n'.repeat(60)]: 'y'.repeat(4000), Revisar: '' } })
    await patchUi({ theme: 'light' })
    expect(Object.entries((await readUi()).asks!).map(([k, v]) => [k.length, v.length])).toEqual([[60, 4000]])
    await patchUi({ asks: { ['n'.repeat(60)]: '' } })
    expect((await readUi()).asks).toBeUndefined()
  })

  it('a damaged file is kept before it is written over', async () => {
    const home = process.env['ATRIL_HOME']!
    await patchUi({ theme: 'dark' })
    expect(readdirSync(home)).toEqual(['ui.json'])
    writeFileSync(join(home, 'ui.json'), '{"asks": {"a": "b"')
    await patchUi({ theme: 'light' })
    const kept = readdirSync(home).filter((f) => /^ui\.damaged-\d+\.json$/.test(f))
    expect(kept).toHaveLength(1)
    expect(readFileSync(join(home, kept[0]!), 'utf8')).toBe('{"asks": {"a": "b"')
    expect((await readUi()).theme).toBe('light')
    // There and not readable: nothing is written.
    process.env['ATRIL_HOME'] = tmp()
    mkdirSync(join(process.env['ATRIL_HOME'], 'ui.json'))
    await expect(patchUi({ theme: 'dark' })).rejects.toThrow('EISDIR')
    expect(readdirSync(process.env['ATRIL_HOME'])).toEqual(['ui.json'])
  })

  it('what new works start with is kept only when both parts are known', async () => {
    const kept = async (startWith: unknown): Promise<unknown> => (await patchUi({ startWith }), (await readUi()).startWith)
    expect(await kept({ model: 'opus', effort: 'default' })).toEqual({ model: 'opus', effort: 'default' })
    expect(await kept({ model: 'haiku', effort: 'xhigh' })).toEqual({ model: 'haiku', effort: 'xhigh' })
    expect(await kept({ model: 'gpt', effort: 'low' })).toBeUndefined()
    expect(await kept({ model: 'opus', effort: 'huge' })).toBeUndefined()
  })

  it('remembers each branch-size threshold left as it is, per work', async () => {
    // F25: «Dejarla así» stores the threshold per workspace; patches merge key by key; nonsense is dropped.
    await patchUi({ bigDismissed: { aaaaaaa1: 1 } })
    await patchUi({ bigDismissed: { aaaaaaa2: 2, bad: 'x', zero: 0 } })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).bigDismissed).toEqual({ aaaaaaa1: 1, aaaaaaa2: 2 })
  })
  it('remembers reviewed assumed decisions key by key', async () => {
    // W854: only true under a non-empty string key survives; patches merge with what is stored.
    await patchUi({ assumedOk: { 'add-x\nQ one': true } })
    await patchUi({ assumedOk: { 'add-y\nQ two': true, bad: 'yes', '': true, off: false } })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).assumedOk).toEqual({ 'add-x\nQ one': true, 'add-y\nQ two': true })
  })
  it('the seen files are kept for the last 200 mrs', async () => {
    for (let i = 0; i < 200; i++) await patchUi({ seen: { [`u${i}`]: { 'a.ts': 'd' } } })
    // One MR's files replace each other, and touching it makes it the newest.
    await patchUi({ seen: { u0: { 'b.ts': 'e', bad: 3 }, u1: 'x' } })
    await patchUi({ seen: { u200: { 'a.ts': 'f' } } })
    const seen = (await readUi()).seen!
    expect([Object.keys(seen).length, seen['u0'], seen['u1'], seen['u2'], seen['u200']]).toEqual([200, { 'b.ts': 'e' }, undefined, { 'a.ts': 'd' }, { 'a.ts': 'f' }])
    // One more: the oldest goes, and not the one touched since.
    await patchUi({ seen: { u201: { 'a.ts': 'g' }, nada: null } })
    const next = (await readUi()).seen!
    expect([Object.keys(next).length, next['u2'], next['u0'], Object.keys(next).slice(-3)]).toEqual([200, undefined, { 'b.ts': 'e' }, ['u0', 'u200', 'u201']])
    await patchUi({ seen: { u0: {} } })
    expect((await readUi()).seen).not.toHaveProperty('u0')
  })
  it('reviewed commits merge per work', async () => {
    const [a, b] = ['a'.repeat(40), 'b'.repeat(64)]
    await patchUi({ reviewed: { aaaaaaa1: a } })
    await patchUi({ reviewed: { aaaaaaa2: b, short: 'a'.repeat(39), long: 'a'.repeat(65), upper: 'A'.repeat(40), num: 7, list: ['a'.repeat(40)] } })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).reviewed).toEqual({ aaaaaaa1: a, aaaaaaa2: b })
    await patchUi({ reviewed: { aaaaaaa1: 'c'.repeat(40) } })
    await patchUi({ reviewed: 'x' })
    expect((await readUi()).reviewed).toEqual({ aaaaaaa1: 'c'.repeat(40), aaaaaaa2: b })
  })
  it('every field survives a round trip and an invalid one falls back', async () => {
    // The lists of valid values are built at import: a fresh import runs them inside this test.
    vi.resetModules()
    const { patchUi, readUi } = await import('./ui')
    expect(await readUi()).toEqual({ tutorialSeen: false, theme: 'auto', folded: {}, language: 'system', palette: 'original' })
    const good = {
      tutorialSeen: true, theme: 'light', folded: { a: true, b: false }, language: 'en', palette: 'graphite', setupDismissed: true, skillsWriteOk: true,
      librettoRepo: 'shop-web', bigDismissed: { a: 3 }, assumedOk: { q: true }, reviewed: { a: 'a'.repeat(40) }, crashReports: 'on', crashLast: { at: 1, url: 'u' }
    }
    expect(await patchUi(good)).toEqual(good)
    // Neither an empty patch nor one that is no object changes anything.
    for (const nothing of [null, undefined, {}, 'x', 7]) expect(await patchUi(nothing)).toEqual(good)
    expect(await readUi()).toEqual(good)
    expect(await patchUi({ reviewed: { b: `x${'a'.repeat(40)}`, c: `${'a'.repeat(64)}b`, d: `${'a'.repeat(40)}x` } })).toEqual(good)
    for (const theme of ['dark', 'auto']) expect((await patchUi({ theme })).theme).toBe(theme)
    expect((await patchUi({ palette: 'original' })).palette).toBe('original')
    writeFileSync(join(process.env['ATRIL_HOME']!, 'ui.json'), JSON.stringify(Object.fromEntries(Object.keys(good).map((k) => [k, 7]))))
    const fallback = { tutorialSeen: false, theme: 'auto', folded: {}, language: 'system', palette: 'original' }
    expect(await readUi()).toEqual(fallback)
    writeFileSync(join(process.env['ATRIL_HOME']!, 'ui.json'), JSON.stringify({ librettoRepo: '', folded: null, bigDismissed: { a: 0, b: 1.5 }, crashLast: { at: 2, error: 'e' } }))
    expect(await readUi()).toEqual({ ...fallback, crashLast: { at: 2, error: 'e' } })
  })
  it('keeps how wide each project of Batuta was left', async () => {
    await patchUi({ batutaWidths: { shop: 150, api: 900 } })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).batutaWidths).toEqual({ shop: 150, api: 900 })
    // One without it shares the room again; what is no width is dropped.
    await patchUi({ batutaWidths: { shop: 300, api: 149, a: 901, b: 300.5, c: '300' } })
    expect((await readUi()).batutaWidths).toEqual({ shop: 300 })
    await patchUi({ batutaWidths: {} })
    expect('batutaWidths' in (await readUi())).toBe(false)
  })
  it('keeps the chosen cluster and drops what is not a name', async () => {
    await patchUi({ podsCluster: 'shop' })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).podsCluster).toBe('shop')
    await patchUi({ podsCluster: 7 })
    expect((await readUi()).podsCluster).toBeUndefined()
  })

  it('the design is kept only when it is Batuta', async () => {
    expect((await patchUi({ view: 'batuta' })).view).toBe('batuta')
    await patchUi({ theme: 'dark' })
    expect((await readUi()).view).toBe('batuta')
    for (const other of ['usual', undefined, 7]) {
      await patchUi({ view: 'batuta' })
      expect(await patchUi({ view: other })).not.toHaveProperty('view')
    }
  })

  it('the look is kept only when it is the dock', async () => {
    expect((await patchUi({ look: 'dock' })).look).toBe('dock')
    await patchUi({ theme: 'dark' })
    expect((await readUi()).look).toBe('dock')
    for (const other of ['usual', undefined, 7]) {
      await patchUi({ look: 'dock' })
      expect(await patchUi({ look: other })).not.toHaveProperty('look')
    }
  })

  it('what is to their taste stays key by key', async () => {
    await patchUi({ own: { accent: 'pink', you: 'Ana' } })
    await patchUi({ theme: 'dark' })
    expect((await patchUi({ own: { font: 'serif' } })).own).toEqual({ accent: 'pink', font: 'serif', you: 'Ana' })
    expect((await patchUi({ own: { accent: undefined, font: 'comic' } })).own).toEqual({ you: 'Ana' })
    expect(await patchUi({ own: { you: '' } })).not.toHaveProperty('own')
    expect((await patchUi({ own: 7 })).own).toBeUndefined()
  })

  it('up to forty looks are kept with their names', async () => {
    const styles = { Mine: { theme: 'dark', palette: 'fog', own: { accent: 'teal', other: 1 } }, Odd: { theme: 'x', palette: 'y' }, ' ': { own: {} }, [`${'n'.repeat(41)}`]: { own: {} }, No: 7, Null: null }
    expect((await patchUi({ styles })).styles).toEqual({ Mine: { theme: 'dark', palette: 'fog', own: { accent: 'teal' } }, Odd: { own: {} } })
    await patchUi({ theme: 'light' })
    expect(Object.keys((await readUi()).styles!)).toEqual(['Mine', 'Odd'])
    const many = Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`s${i}`, { own: {} }]))
    expect(Object.keys((await patchUi({ styles: many })).styles!)).toEqual(Object.keys(many).slice(0, 40))
    expect(await patchUi({ styles: {} })).not.toHaveProperty('styles')
    expect(Object.keys((await patchUi({ styles: { ['n'.repeat(40)]: { own: {} } } })).styles!)).toEqual(['n'.repeat(40)])
  })

  it('a palette kept under its old name is read under the new one', async () => {
    writeFileSync(join(process.env['ATRIL_HOME']!, 'ui.json'), JSON.stringify({ palette: 'grafito' }))
    expect((await readUi()).palette).toBe('graphite')
  })

  it('the forge the mrs open on is kept', async () => {
    for (const forge of ['github', 'gitlab'] as const) {
      await patchUi({ mrForge: forge })
      await patchUi({ theme: 'dark' })
      expect((await readUi()).mrForge).toBe(forge)
    }
    // «All» is the absence of it.
    await patchUi({ mrForge: undefined })
    expect('mrForge' in (await readUi())).toBe(false)
    writeFileSync(join(process.env['ATRIL_HOME']!, 'ui.json'), '{"mrForge":"bitbucket"}')
    expect('mrForge' in (await readUi())).toBe(false)
  })

  it('the environments compared are kept', async () => {
    const podsCompare = { from: { cluster: 'test', ns: 'pay' }, to: { cluster: 'live' } }
    await patchUi({ podsCompare })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).podsCompare).toEqual(podsCompare)
    await patchUi({ podsCompare: { from: { cluster: 'test', ns: 7, x: 1 }, to: { cluster: 'live' } } })
    expect((await readUi()).podsCompare).toEqual({ from: { cluster: 'test' }, to: { cluster: 'live' } })
    for (const bad of [7, null, {}, { from: podsCompare.from }, { ...podsCompare, to: null }, { ...podsCompare, from: { cluster: 7 } }]) {
      await patchUi({ podsCompare: bad })
      expect((await readUi()).podsCompare).toBeUndefined()
    }
  })

  it('keeps the palette and reads an unknown one as the original', async () => {
    for (const palette of PALETTES) {
      await patchUi({ palette })
      expect((await readUi()).palette).toBe(palette)
    }
    writeFileSync(join(process.env['ATRIL_HOME']!, 'ui.json'), JSON.stringify({ palette: 'neon' }))
    expect((await readUi()).palette).toBe('original')
  })

  it('remembers «Ya lo tengo» and drops anything but true', async () => {
    await patchUi({ setupDismissed: 'yes' })
    expect((await readUi()).setupDismissed).toBeUndefined()
    await patchUi({ setupDismissed: true })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).setupDismissed).toBe(true)
  })

  it('remembers skills write consent and drops anything but true', async () => {
    await patchUi({ skillsWriteOk: 'yes' })
    expect((await readUi()).skillsWriteOk).toBeUndefined()
    await patchUi({ skillsWriteOk: true })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).skillsWriteOk).toBe(true)
    await patchUi({ skillsWriteOk: 1 })
    expect((await readUi()).skillsWriteOk).toBeUndefined()
  })

  it('the steps chosen and the skills seen are kept clean', async () => {
    await patchUi({ skillSteps: { '/a': 'write-plan', '/b': 'all', '/c': 'dance', '': 'all', ['x'.repeat(201)]: 'all', ['y'.repeat(200)]: 'all' }, skillsSeen: { '*': ['/a', 3, ['/a'], '', 'x'.repeat(201), 'y'.repeat(200)], web: [], bad: 'x', '': ['/a'] } })
    await patchUi({ theme: 'dark' })
    expect(await readUi()).toMatchObject({ skillSteps: { '/a': 'write-plan', '/b': 'all', ['y'.repeat(200)]: 'all' }, skillsSeen: { '*': ['/a', 'y'.repeat(200)], web: [] } })
    expect(Object.keys((await readUi()).skillSteps!)).toHaveLength(3)
    // By name and by repo; what cannot be kept changes nothing, and null forgets.
    await patchUi({ skillSteps: { '/a': 'dance', '/b': null, '/d': 'find-work' }, skillsSeen: { web: ['/w'] } })
    expect((await readUi()).skillSteps).toEqual({ '/a': 'write-plan', ['y'.repeat(200)]: 'all', '/d': 'find-work' })
    expect((await readUi()).skillsSeen).toEqual({ '*': ['/a', 'y'.repeat(200)], web: ['/w'] })
    const many = (n: number): string[] => Array.from({ length: n }, (_, i) => `/n${i}`)
    await patchUi({ skillSteps: Object.fromEntries(many(1001).map((n) => [n, 'all'])), skillsSeen: { ...Object.fromEntries(many(101).map((n) => [n, []])), web: many(2001) } })
    const kept = await readUi()
    expect([Object.keys(kept.skillSteps!).length, kept.skillSteps!['/a'], kept.skillSteps!['/n0']]).toEqual([1000, undefined, undefined])
    expect([kept.skillsSeen!['web']!.length, kept.skillsSeen!['web']![0]]).toEqual([2000, '/n1'])
    expect([Object.keys(kept.skillsSeen!).length, kept.skillsSeen!['*'], kept.skillsSeen!['/n100']]).toEqual([100, undefined, []])
  })

  it("remembers crash report consent and the last send", async () => {
    await patchUi({ crashReports: 'on' })
    await patchUi({ theme: 'dark' })
    expect((await readUi()).crashReports).toBe('on')
    await patchUi({ crashReports: 'yes' })
    expect((await readUi()).crashReports).toBeUndefined()
    writeFileSync(join(process.env['ATRIL_HOME']!, 'ui.json'), JSON.stringify({ crashReports: true }))
    expect((await readUi()).crashReports).toBeUndefined()

    await patchUi({ crashLast: { at: 5, url: 'https://github.com/pausf/atril/pull/7' } })
    await patchUi({ theme: 'light' })
    expect((await readUi()).crashLast).toEqual({ at: 5, url: 'https://github.com/pausf/atril/pull/7' })
    await patchUi({ crashLast: { at: 6, error: 'Not Found' } })
    expect((await readUi()).crashLast).toEqual({ at: 6, error: 'Not Found' })
    for (const bad of ['x', { at: '6', url: 'u' }, { at: 6 }, { at: 6, url: 7 }, { url: 'u' }, null]) {
      await patchUi({ crashLast: { at: 6, error: 'Not Found' } })
      await patchUi({ crashLast: bad })
      expect((await readUi()).crashLast, JSON.stringify(bad)).toBeUndefined()
    }
  })
})
