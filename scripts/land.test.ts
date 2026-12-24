import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const SPEC = `# cap

Governs: src/**

## Scope boundaries

## Constraints

## Prior decisions

## Task breakdown

## Verification criteria

- **W1** The old one.
  Proof: a.test.ts old
`

const PROPOSAL = `# c

Targets: cap

## Outcomes

- It lands.

## Verification criteria

- **W1** (amended) The new one.
  Proof: a.test.ts new
- **W2** A new criterion that says «(amended» in its prose.
  Proof: a.test.ts two
`

describe('land.py', () => {
  it('a criterion that mentions the word is new, a marked one replaces', () => {
    const dir = mkdtempSync(join(tmpdir(), 'atril-land-'))
    mkdirSync(join(dir, '.agents/specs/cap'), { recursive: true })
    mkdirSync(join(dir, '.agents/changes/c'), { recursive: true })
    writeFileSync(join(dir, '.agents/specs/cap/spec.md'), SPEC)
    writeFileSync(join(dir, '.agents/changes/c/proposal.md'), PROPOSAL)
    // Throws on a non-zero exit, so a crash fails the test.
    execFileSync('python3', [resolve(__dirname, 'land.py'), 'c', 'Topic'], { cwd: dir, stdio: 'pipe' })
    const out = readFileSync(join(dir, '.agents/specs/cap/spec.md'), 'utf8')
    expect(out).toContain('- **W1** The new one.')
    expect(out).not.toContain('The old one.')
    expect(out.match(/\*\*W1\*\*/g)).toHaveLength(1)
    expect(out).toContain('- **W2** A new criterion that says «(amended» in its prose.')
    // An id that already exists is a clash, not an amendment.
    writeFileSync(join(dir, '.agents/changes/c/proposal.md'), PROPOSAL.replace('**W1** (amended)', '**W1** Mentions «(amended» only.').replace('**W2**', '**W3**'))
    expect(() => execFileSync('python3', [resolve(__dirname, 'land.py'), 'c', 'Topic'], { cwd: dir, stdio: 'pipe' })).toThrow(/W1 already in cap/)
    // A note about the old text would take its place.
    writeFileSync(join(dir, '.agents/changes/c/proposal.md'), PROPOSAL.replace('**W1** (amended', '**W1** (amended: drops a clause'))
    expect(() => execFileSync('python3', [resolve(__dirname, 'land.py'), 'c', 'Topic'], { cwd: dir, stdio: 'pipe' })).toThrow(/W1: an amended criterion is its whole new text/)
  })
})
