import { globSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// W1302: the map a drive reads (.agents/user-map.md) cannot drift from the screens, views and shortcuts in the code.
const read = (f: string): string => readFileSync(f, 'utf8')
const all = (text: string, re: RegExp): string[] => [...text.matchAll(re)].map((m) => m[1]!)

describe('user map', () => {
  it('the user map names every screen, view and shortcut', () => {
    const map = read('.agents/user-map.md')
    const screens = all(read('src/renderer/components/Rail.tsx'), /\{ id: '([\w-]+)'/g)
    const viewers = globSync('src/renderer/**/*.tsx').filter((f) => !/\.test\.tsx$/.test(f) && read(f).includes('snapshotView()'))
    const views = viewers.flatMap((f) => all(read(f), /\bv === '([\w-]+)'/g))
    const keys = all(read('src/main/menu.ts'), /accelerator: '([^']+)'/g)
    expect(screens.length).toBeGreaterThanOrEqual(8)
    expect(views.length).toBeGreaterThan(10)
    expect(keys.length).toBeGreaterThan(5)
    const missing = [...new Set([...screens, ...views, ...keys])].filter((x) => !map.includes(`\`${x}\``))
    expect(missing, 'add each to .agents/user-map.md in backticks').toEqual([])
  })
})
