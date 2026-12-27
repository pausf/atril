// W1692: the worktrees an agent asks git for, by name. Never anything else of the command: it may hold a key.
const ADD = /(?:^|\n|&&|\|\||[;|(])[ \t]*git(?:[ \t]+-C[ \t]+(?:"[^"]*"|'[^']*'|\S+))?[ \t]+worktree[ \t]+add[ \t]+([^\n;&|)]*)/g
const plain = (word) => word.replace(/["']/g, '')
const good = (name) => /^[\w./-]+$/.test(name) && !/^\.*$/.test(name)

/** The last part of each path, and the branch of `-b` or `-B`. */
export function treeNames(command) {
  const names = []
  for (const [, rest] of command.replace(/\\\n/g, ' ').matchAll(ADD)) {
    const words = rest.match(/(?:"[^"]*"|'[^']*'|[^\s"'])+/g) ?? []
    let path
    for (let i = 0; i < words.length; i++) {
      if (words[i] === '-b' || words[i] === '-B') names.push(plain(words[++i] ?? ''))
      else if (words[i] === '--reason') i++
      else if (!words[i].startsWith('-')) path ??= plain(words[i]).replace(/\/+$/, '').split('/').at(-1)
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
