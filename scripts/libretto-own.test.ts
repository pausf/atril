import { describe, expect, it } from 'vitest'
import { otherApp, OWN, patchBuild, patchCleanup, patchForge, patchReviewWork, patchThirdParty, patchTracker, refuseApp } from './libretto-own.mjs'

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

  it('the other app that upstream knows is taken out whole or refused', () => {
    // W1864: the name is read from the text; what is left is what git does.
    const script = [
      '#   removed <path>        removed (through Tidy, else git)', '#   branch-gone <branch>  Tidy took it', 'set -u', '',
      'tidy_cmd() {', '  echo tidy', '}', '',
      'tidy_knows() {', '  $(tidy_cmd) show', '}', '',
      'cleanup() {',
      '    if tidy_knows "$path"; then', '      "$(tidy_cmd)" rm || continue', '    else', '      git worktree remove "$path" || { status=1; continue; }', '      removed_git=1', '    fi',
      '    echo done', '}',
      '    wt safe task-safe', '    wt viatidy task-tidy; c viatidy', '    git merge task-safe task-tidy',
      '  # A fake Tidy', '  cat > tidy', '  export TIDY=1', '  out=1',
      "  expect 'one' '[ x ]'", "  expect 'Tidy removes' '[ ! -d viatidy ]'", ''
    ].join('\n')
    expect(patchCleanup(script)).toBe(
      ['#   removed <path>        removed', 'set -u', '', 'cleanup() {', '    git worktree remove "$path" || { status=1; continue; }', '    removed_git=1', '    echo done', '}', '    wt safe task-safe', '    git merge task-safe', '  out=1', "  expect 'one' '[ x ]'", ''].join('\n')
    )
    expect(() => patchCleanup('cleanup() {\n}\n')).toThrow('worktree-cleanup: no other app')
    expect(() => patchCleanup(script.replace('tidy_knows() {', 'knows() {'))).toThrow('worktree-cleanup: expected one place')
    expect(() => patchCleanup(script + 'ask Tidy\n')).toThrow('worktree-cleanup: the other app still appears')

    const build = '## Isolate\ntext\n\n### Inside Tidy, ask it\n\n   tidy worktree create --name x\n\nmore\n\n## Commit\n'
    expect(patchBuild(build)).toBe('## Isolate\ntext\n\n## Commit\n')
    expect(() => patchBuild('## Isolate\n\n## Commit\n')).toThrow('build-and-check/SKILL.md: expected one place')
    expect(() => patchBuild(build + build)).toThrow('found 2')

    const forge = [
      'so they do not pile up — in Tidy\'s sidebar or on disk. A worktree is safe when', '',
      'It asks Tidy about each path — never bare `tidy` on Linux, and never Tidy\'s capped list —', 'and removes through `tidy worktree rm` when Tidy knows it, through `git worktree remove`', 'otherwise, then prunes once. It prints `removed <path>`, `left <path>` and',
      '`branch-gone <branch>` — an older Tidy host may follow its own branch policy — and the report', 'carries those lines.', '',
      'is never a candidate — `tidy worktree rm` stops the session inside the workspace it removes.', ''
    ].join('\n')
    expect(patchForge(forge)).toBe(
      ['so they do not pile up on disk. A worktree is safe when', '', 'It removes through `git worktree remove`, then prunes once. It prints `removed <path>` and `left <path>`, and the report', 'carries those lines.', '', 'is never a candidate.', ''].join('\n')
    )
    expect(() => patchForge('nothing\n')).toThrow('forge.md: expected one place')

    const third = '## Current\nx\n\n## Not vendored\n\n| a | b |\n\n## Naming\ny\n'
    expect(patchThirdParty(third)).toBe('## Current\nx\n\n## Naming\ny\n')
    expect(() => patchThirdParty('## Naming\n')).toThrow('THIRD-PARTY.md: expected one place')
    expect([OWN['skills/record-work/worktree-cleanup'], OWN['skills/build-and-check/SKILL.md'], OWN['THIRD-PARTY.md'], OWN['skills/record-work/forge.md']]).toEqual([patchCleanup, patchBuild, patchThirdParty, patchForge])
  })

  it('a bundle that still names the other app is refused', () => {
    expect(otherApp('set -u\ntidy_cmd() {\n}\n')).toBe('tidy')
    expect(() => otherApp('set -u\n')).toThrow('worktree-cleanup: no other app')
    expect(() => refuseApp('tidy', [['a.md', 'an untidy desk'], ['b.md', 'git']])).not.toThrow()
    // Every one, whatever its case.
    expect(() => refuseApp('tidy', [['a.md', 'ask Tidy'], ['b.md', 'git'], ['c/d.md', '`tidy rm`']])).toThrow('the other app is still named in a.md, c/d.md')
  })
})
