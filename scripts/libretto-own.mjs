// Atril's own edits to Libretto's payload, applied by bundle-libretto.mjs on top of upstream at every resync,
// so they never drift into frozen copies (W1405, W1412).

const TRACKER = 'skills/find-work/tracker.md'
const REVIEW_WORK = 'skills/review-work/SKILL.md'
const CLEANUP = 'skills/record-work/worktree-cleanup'
const FORGE = 'skills/record-work/forge.md'
const BUILD = 'skills/build-and-check/SKILL.md'
const THIRD_PARTY = 'THIRD-PARTY.md'

/**
 * W1405: upstream's examples use a real project key, a work identifier the public repo must never carry. The key is
 * read from the text, never named here, and only its prefix is swapped so distinct example keys stay distinct.
 */
export function patchTracker(text) {
  const prefix = /[A-Z][A-Z0-9]+-[0-9]+/.exec(text)?.[0].split('-')[0]
  if (!prefix) throw new Error(`${TRACKER}: no issue key to swap for the example one`)
  const out = text.replace(new RegExp(`\\b${prefix}\\b`, 'g'), 'WEB')
  if (new RegExp(prefix, 'i').test(out)) throw new Error(`${TRACKER}: the upstream key still appears after the swap`)
  return out
}

const FINDINGS = `**Leave the outcome where Atril can read it.** Once the fix pass ends, write the section \`## Review findings\` at the end of the change's \`proposal.md\`, replacing any earlier one: one line per finding, in the order they came back, starting \`- fixed:\`, \`- stopped:\`, \`- not ours:\` or \`- accepted:\`, or the single line \`Nothing found.\` when the reviewer returned nothing found; a reviewer that did not return twice is one \`- stopped:\` line; a change with no \`proposal.md\` gets no section.

\`\`\`markdown
## Review findings
- fixed: W12's proof never failed on a missing row — the test now seeds one, seen red first
- stopped: the watcher race under load — two attempts, still flaky; unknown: the tmux timing
- not ours: the copy says «borrar» where the spec never chose — needs the product call
- accepted: a log line says «tarea» once — nit · rare · self-heals, the next run rewrites it
\`\`\`

Each line is the finding, a dash, and what was done about it. The panel reads this exact shape and nothing else: a tag in other words is not shown.

`

/** W1412: the section the Libretto tab reads (W1100), right before upstream's one `## Output` heading. */
export function patchReviewWork(text) {
  const at = [...text.matchAll(/^## Output$/gm)]
  if (at.length !== 1) throw new Error(`${REVIEW_WORK}: expected one \`## Output\` line, found ${at.length}`)
  const i = at[0].index
  return text.slice(0, i) + FINDINGS + text.slice(i)
}

/** Takes out the one place that `re` matches, or refuses. */
function without(file, text, re) {
  const found = text.match(new RegExp(re, 'gm')) ?? []
  if (found.length !== 1) throw new Error(`${file}: expected one place like ${re}, found ${found.length}`)
  return text.replace(found[0], () => '')
}

/** W1864: the name of the app that upstream asks for its worktrees, read from the script that asks it. */
export function otherApp(text) {
  const app = /^(\w+)_cmd\(\) \{/m.exec(text)?.[1]
  if (!app) throw new Error(`${CLEANUP}: no other app to take out`)
  return app
}

/** W1864: refuses a payload in which any file, given as [path, text], still names it. */
export function refuseApp(app, files) {
  const at = files.filter(([, text]) => new RegExp(`\\b${app}`, 'i').test(text)).map(([path]) => path)
  if (at.length > 0) throw new Error(`the other app is still named in ${at.join(', ')}`)
}

/**
 * W1864: upstream knows another app that keeps worktrees, and asks it first. Atril keeps its own, and its repository
 * names no other: the name is read from the text, as W1405 does with the key.
 */
export function patchCleanup(text) {
  const app = otherApp(text)
  const cut = (from, re) => without(CLEANUP, from, re)
  let out = cut(text, `^${app}_cmd\\(\\) \\{[\\s\\S]*?^\\}\\n\\n`)
  out = cut(out, `^${app}_knows\\(\\) \\{[\\s\\S]*?^\\}\\n\\n`)
  // Its branch of the `if` goes, and git's stays.
  out = cut(out, `^ {4}if ${app}_knows [\\s\\S]*?^ {4}else\\n`)
  out = out.replace(/^ {6}(git worktree remove "\$path" .*)\n {6}(removed_git=1)\n {4}fi\n/m, '    $1\n    $2\n')
  out = cut(out, `^ *wt via${app} .*\\n`)
  out = cut(out, ` task-${app}$`)
  out = cut(out, `^ {2}# A fake [\\s\\S]*?^ {2}export .*\\n`)
  out = cut(out, `^ {2}expect '.*via${app}.*\\n`)
  out = cut(out, `^#   branch-gone .*\\n`)
  out = out.replace(/^(# {3}removed <path>).*$/m, '$1        removed')
  if (new RegExp(app, 'i').test(out)) throw new Error(`${CLEANUP}: the other app still appears`)
  return out
}

/** W1864: the section that makes a worktree in that app. */
export const patchBuild = (text) => without(BUILD, text, "^### Inside [\\s\\S]*?worktree create[\\s\\S]*?(?=^#{2,3} )")

/** W1864: what the cleanup does, told without that app. */
export function patchForge(text) {
  let out = without(FORGE, text, " — in \\w+'s sidebar or(?= on disk)")
  out = without(FORGE, out, '(?<=^It )asks \\w+ about each path[\\s\\S]*?and (?=removes through)')
  out = without(FORGE, out, '`\\w+ worktree rm` when \\w+ knows it, through (?=`git worktree remove`\\notherwise)')
  out = out.replace('`git worktree remove`\notherwise, then', '`git worktree remove`, then')
  out = out.replace(/`, (`left <path>`) and\n`branch-gone <branch>` — [^—]*— and the report$/m, '` and $1, and the report')
  return without(FORGE, out, ' — `\\w+ worktree rm` stops the session[^.]*(?=\\.)')
}

/** W1864: what upstream names and does not bring. Nothing of it is in the bundle, so no licence asks for it. */
export const patchThirdParty = (text) => without(THIRD_PARTY, text, '^## Not vendored\\n[\\s\\S]*?(?=^## )')

export const OWN = { [TRACKER]: patchTracker, [REVIEW_WORK]: patchReviewWork, [CLEANUP]: patchCleanup, [FORGE]: patchForge, [BUILD]: patchBuild, [THIRD_PARTY]: patchThirdParty }
