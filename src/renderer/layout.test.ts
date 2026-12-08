import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// jsdom lays nothing out and loads no stylesheet: these tests read the rules from styles.css as text
// (the way W337's does); what the rules produce is watched in the real-app drive.
const css = readFileSync(join(__dirname, 'styles.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

interface Rule {
  media: string | null
  selectors: string[]
  body: string
}

function parse(text: string, media: string | null = null): Rule[] {
  const out: Rule[] = []
  let i = 0
  while (i < text.length) {
    const open = text.indexOf('{', i)
    if (open < 0) break
    let depth = 1
    let j = open + 1
    while (j < text.length && depth > 0) {
      depth += text[j] === '{' ? 1 : text[j] === '}' ? -1 : 0
      j++
    }
    const head = text.slice(i, open).trim()
    const inner = text.slice(open + 1, j - 1)
    if (head.startsWith('@media')) out.push(...parse(inner, head.slice(6).trim()))
    else if (!head.startsWith('@')) out.push({ media, selectors: head.split(',').map((s) => s.trim()), body: inner })
    i = j
  }
  return out
}

const rules = parse(css)

/** The declarations of `selector` inside `media` (null: outside any @media), later rules winning. */
function decl(selector: string, media: string | null = null): Record<string, string> {
  const merged: Record<string, string> = {}
  for (const r of rules) {
    if (r.media !== media || !r.selectors.includes(selector)) continue
    for (const m of r.body.matchAll(/([a-z-]+)\s*:\s*([^;]+);?/g)) merged[m[1]!] = m[2]!.trim()
  }
  return merged
}

describe('the work screen layout (responsive-work-layout)', () => {
  it('the right panel grows with the window from a floor of 330 px', () => {
    // W520: the last track is clamp(330px, 26vw, 560px) in the normal grid and in focus mode.
    expect(decl('.body')['grid-template-columns']).toBe('300px 1fr clamp(330px, 26vw, 560px)')
    expect(decl('.body.focus')['grid-template-columns']).toBe('1fr clamp(330px, 26vw, 560px)')
  })

  it('the work header keeps its tools on one line', () => {
    // W524: the id ends in an ellipsis, the tools never shrink or wrap, the terminal header stays on one line.
    expect(decl('.whead h1')).toMatchObject({ 'white-space': 'nowrap', overflow: 'hidden', 'text-overflow': 'ellipsis', 'min-width': '0' })
    expect(decl('.whead > div:first-child')['min-width']).toBe('0')
    expect(decl('.wtools').flex).toBe('none')
    expect(decl('.wtools')['flex-wrap']).not.toBe('wrap')
    expect(decl('.ph')['white-space']).toBe('nowrap')
    expect(decl('.ph span')).toMatchObject({ overflow: 'hidden', 'text-overflow': 'ellipsis', 'min-width': '0' })
  })
})
