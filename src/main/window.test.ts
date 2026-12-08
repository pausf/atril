import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('the main window', () => {
  it('the window can shrink to 900 px', () => {
    // W526: createWindow needs Electron and no test starts it, so the options are read as text, comments dropped,
    // and only the object of `new BrowserWindow({...})` inside createWindow counts.
    const source = readFileSync(join(__dirname, 'index.ts'), 'utf8')
    const fn = source.slice(source.indexOf('function createWindow'))
    const options = /new BrowserWindow\(\{([\s\S]*?)\n {2}\}\)/.exec(fn)?.[1]
    expect(options, 'createWindow builds its BrowserWindow').toBeDefined()
    const code = options!.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    expect(code).toMatch(/\bminWidth:\s*900\b/)
    expect(code).not.toMatch(/\bminWidth:\s*(?!900\b)\d+/)
  })
})
