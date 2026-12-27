// W1692: the worktrees an agent asks git for, by name. Never anything else of the command: it may hold a key.
const ADD = /(?:^|\n|&&|\|\||[;|(])[ \t]*git(?:[ \t]+-C[ \t]+(?:"[^"]*"|'[^']*'|\S+))?[ \t]+worktree[ \t]+add(?=[ \t])/g
/** A word as the shell takes it, with its quotes; none where the command ends, or at a quote left open. */
const WORD = /[ \t]*((?:"(?:\\.|[^"\\])*"|'[^']*'|\\.|[^\s"'\\;|&()])+)/y
const good = (name) => /^[\p{L}\p{M}\p{N}_./-]+$/u.test(name) && !/^\.*$/.test(name)

function wordsFrom(command, at) {
  const words = []
  WORD.lastIndex = at
  for (let m; (m = WORD.exec(command)); ) words.push(m[1].replace(/["']/g, ''))
  return words
}

/** The last part of each path, and the branch of `-b` or `-B`. */
export function treeNames(command) {
  const names = []
  const all = command.replace(/\\\n/g, ' ')
  for (const start of all.matchAll(ADD)) {
    const words = wordsFrom(all, start.index + start[0].length)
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

const MOST = 200
/** The lines of a session's file with those names at the end, each with when. */
export function withNames(raw, names, at) {
  const before = raw.split('\n').filter((l) => l && !names.includes(l.slice(l.indexOf(' ') + 1)))
  return [...before, ...new Set(names.map((n) => `${at} ${n}`))].slice(-MOST).join('\n') + '\n'
}
