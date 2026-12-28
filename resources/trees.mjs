// W1692: the worktrees an agent asks git for, by name. Never anything else of the command: it may hold a key.
const GIT = `(?:^|\\n|&&|\\|\\||[;|(])[ \\t]*git(?:[ \\t]+-C[ \\t]+(?:"[^"]*"|'[^']*'|\\S+))?[ \\t]+`
const ADD = new RegExp(`${GIT}worktree[ \\t]+add(?=[ \\t])`, 'g')
const MAKE = new RegExp(`${GIT}(worktree[ \\t]+add|checkout|switch)(?=[ \\t])`, 'g')
/** A word as the shell takes it, with its quotes; none where the command ends, or at a quote left open. */
const WORD = /[ \t]*(?!#)((?:"(?:\\.|[^"\\])*"|'[^']*'|\\.|[^\s"'\\;|&()])+)/y
const good = (name) => /^[\p{L}\p{M}\p{N}_./-]+$/u.test(name) && !/^\.*$/.test(name)

// W420: a heredoc body is text, not commands; an opener with no delimiter line strips nothing.
const OPENER = /(?<!<)<<(-?)[ \t]*(['"]?)([A-Za-z_]\w*)\2/
export function withoutHeredocs(command) {
  const lines = command.split('\n')
  const kept = []
  for (let i = 0; i < lines.length; i++) {
    kept.push(lines[i])
    const m = OPENER.exec(lines[i])
    if (!m) continue
    const end = lines.findIndex((l, j) => j > i && (m[1] ? l.replace(/^\t+/, '') : l) === m[3])
    if (end > 0) i = end
  }
  return kept.join('\n')
}
/** What is quoted or commented starts no command: blanked, each thing where it was. */
const bare = (text) => text.replace(/\\.|'[^']*'|"(?:\\.|[^"\\])*"|(?<=^|\s)#.*/gm, (q) => (/^['"]/.test(q) ? q[0] + '_'.repeat(q.length - 2) + q[0] : q[0] === '#' ? '_'.repeat(q.length) : q))

/** Each time it is asked for: what was asked, and its words. */
function* asked(command, what) {
  const all = withoutHeredocs(command.replace(/\\\n/g, ' '))
  for (const start of bare(all).matchAll(what)) yield [start[1], wordsFrom(all, start.index + start[0].length)]
}

function wordsFrom(command, at) {
  const words = []
  WORD.lastIndex = at
  for (let m; (m = WORD.exec(command)); ) words.push(m[1].replace(/["']/g, ''))
  return words
}

/** The last part of each path, and the branch of `-b` or `-B`. */
export function treeNames(command) {
  const names = []
  for (const [, words] of asked(command, ADD)) {
    let path
    for (let i = 0; i < words.length; i++) {
      if (words[i] === '-b' || words[i] === '-B') names.push(words[++i] ?? '')
      else if (words[i] === '--reason' || /^\d*[<>]+$/.test(words[i])) i++
      else if (!/^(-|\d*[<>])/.test(words[i])) path ??= words[i].replace(/\/+$/, '').split('/').at(-1)
    }
    names.push(path ?? '')
  }
  return names.filter(good)
}

/** W1707: the branches it makes, in their order. */
export function branchesMade(command) {
  const names = []
  for (const [verb, words] of asked(command, MAKE)) {
    const option = verb === 'switch' ? /^(?:-[cC]|--(?:force-)?create(?:=|$))(.*)/ : /^-[bB](.*)/
    const at = words.findIndex((w) => option.test(w))
    if (at >= 0) names.push(option.exec(words[at])[1] || (words[at + 1] ?? ''))
  }
  return names.filter(good)
}

const MOST = 200
/** The lines of a session's file with those names at the end, each with when. */
export function withNames(raw, names, at) {
  const before = raw.split('\n').filter((l) => l && !names.includes(l.slice(l.indexOf(' ') + 1)))
  return [...before, ...new Set(names.map((n) => `${at} ${n}`))].slice(-MOST).join('\n') + '\n'
}
