import { describe, expect, it } from 'vitest'
import { OWN, patchReviewWork, patchTracker } from './libretto-own.mjs'

describe('libretto own patches', () => {
  it('the tracker patch swaps the upstream prefix for WEB', () => {
    // W1405: the first key's prefix, whole words only; the numbers stay, so distinct keys stay distinct.
    const up = '| `SHOP-1234` | the key |\n`.../projects/SHOP/boards/5` and SHOP\nparent = SHOP-3494\n'
    expect(patchTracker(up)).toBe('| `WEB-1234` | the key |\n`.../projects/WEB/boards/5` and WEB\nparent = WEB-3494\n')
    expect(() => patchTracker('no key here')).toThrow(/tracker\.md/)
    // A leftover the whole-word swap cannot reach refuses instead of shipping it.
    expect(() => patchTracker('SHOP-1 and SHOPPING')).toThrow(/tracker\.md/)
    expect(() => patchTracker('SHOP-1 and shop')).toThrow(/tracker\.md/)
    expect(OWN['skills/find-work/tracker.md']).toBe(patchTracker)
  })

  it('the review-work patch adds the findings section or refuses', () => {
    // W1412: before the one `## Output` line, nothing else moved.
    const up = '# s\n\n## Step 4\nfix\n\n## Output\nreport\n'
    const out = patchReviewWork(up)
    expect(out.startsWith('# s\n\n## Step 4\nfix\n\n**Leave the outcome where Atril can read it.**')).toBe(true)
    expect(out.endsWith('\n\n## Output\nreport\n')).toBe(true)
    expect(out.replace(/\*\*Leave the outcome[\s\S]*?(?=## Output)/, '')).toBe(up)
    for (const tag of ['- fixed:', '- stopped:', '- not ours:', '- accepted:', 'Nothing found.']) expect(out).toContain(tag)
    expect(() => patchReviewWork('# none\n')).toThrow(/review-work\/SKILL\.md/)
    expect(() => patchReviewWork('## Output\nx\n## Output\n')).toThrow(/review-work\/SKILL\.md/)
    expect(OWN['skills/review-work/SKILL.md']).toBe(patchReviewWork)
  })
})
