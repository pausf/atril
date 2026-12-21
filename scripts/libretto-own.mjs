// Atril's own edits to Libretto's payload, applied by bundle-libretto.mjs on top of upstream at every resync,
// so they never drift into frozen copies (W1405, W1412).

const TRACKER = 'skills/find-work/tracker.md'
const REVIEW_WORK = 'skills/review-work/SKILL.md'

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

export const OWN = { [TRACKER]: patchTracker, [REVIEW_WORK]: patchReviewWork }
