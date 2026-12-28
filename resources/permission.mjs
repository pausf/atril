// W1714: what a command does, by fixed rules over its text; the hook and Atril read the same ones.
// ponytail: no shell parser. What it does not surely know is never «safe»; a word of the dangerous ones in a place where
// it is only text (a search, a file's name) says «careful», which costs one question.

const has = (list, ...some) => some.some((w) => list.includes(w))
/** In lower case: the Mac's disk finds `rm` by `RM`. */
const base = (word) => word.split('/').at(-1).toLowerCase()

/** The kind of a command that only tests or looks; nothing for any that has something not in these lists. */
function kindOf(command) {
  // Anything a shell reads as more than words: quotes, chains, redirections, substitutions, globs, line breaks.
  if (/[^A-Za-z0-9_@%+=:,./ -]/.test(command)) return undefined
  const words = command.split(' ')
  const [first, second] = words
  const at = first === 'pnpm' && second === 'exec' ? 2 : 0
  const tsc = words[at] === 'tsc'
  let names
  let taken
  if (tsc || has(['vitest', 'jest', 'eslint', 'pytest'], words[at])) names = words.slice(0, at + 1)
  else if (has(['npm', 'pnpm', 'yarn', 'bun'], first)) {
    taken = second === 'run' ? 3 : 2
    const script = words[taken - 1]
    if (has(['test', 'lint', 'typecheck'], script)) names = [first, script]
  } else if (has(['go', 'cargo'], first) && second === 'test') names = [first, second]
  else if (first === 'git' && has(['status', 'log', 'diff', 'show'], second)) names = [first, second]
  if (!names) return undefined

  const rest = words.slice(taken ?? names.length)
  const known = ['--', '--run', '--coverage', '--silent', '--verbose', '--ci', '--bail', '--watch=false', '--noEmit', '--stat', '--oneline', '--cached', '--staged', '--name-only', '-v', '-x', '-q']
  // `@file` brings options of its own, and `init` writes.
  const good = (w) => (w.startsWith('-') ? known.includes(w) : w !== '' && w !== 'init' && !w.startsWith('@') && !w.startsWith('/') && !w.includes('..') && !/\.env|key|secret|token|credential/i.test(w))
  if (!rest.every(good)) return undefined
  // `--noEmit false` writes.
  if (tsc && (!rest.includes('--noEmit') || rest.includes('false'))) return undefined
  return names.join(' ')
}

/** The message of a commit or an MR is text while nothing in it runs. Read from the start: a quote opens nothing inside another, nor in a comment. */
function withoutMessages(command) {
  // ponytail: a heredoc with no end is looked for again from each start, which grows with the square. Nobody reads one this long.
  if (command.length > 50_000) return command
  const pieces = /\\[\s\S]|(?<=^|[\s;|&()])#[^\n]*|"\$\(cat <<(['"])(\w+)\1\n([\s\S]*?)\n\2\n?\)"|"(?:\\[\s\S]|[^"\\])*"|'[^']*'/g
  const out = command.replace(pieces, (piece, _quote, end, body, at) => {
    if (!/\s(?:-a?m|--message|--body|--title)[ =]$/.test(command.slice(Math.max(0, at - 12), at))) return piece
    // The shell ends the text at the first line that is only its word.
    const plain = end ? !body.split('\n').includes(end) : piece[0] === "'" || (piece[0] === '"' && !/[`$\\]/.test(piece))
    return plain ? '_' : piece
  })
  // What nests quotes of its own is not read well enough to take anything out.
  return /`|<<|\$[({'"]/.test(out) ? command : out
}

/** Each command of a longer one, whatever the quotes, as plain words; and what stands between each two. */
function commandsOf(text) {
  const cut = text.replace(/\\\n/g, ' ').split(/((?:[;|\n(){}`]|(?<!>)&)+)/)
  const words = (part) => part.split(/\s+/).map((w) => w.replace(/["'\\$]/g, '').replace(/[<>].*$/, '')).filter(Boolean)
  return { parts: cut.filter((_, i) => i % 2 === 0).map(words), between: cut.filter((_, i) => i % 2 === 1) }
}

function touchesCluster(words) {
  const at = words.findIndex((w) => base(w) === 'kubectl')
  if (at < 0) return false
  let i = at + 1
  while (words[i]?.startsWith('-')) i += has(['-n', '--namespace', '--context', '--cluster', '--kubeconfig', '-s', '--server', '--user'], words[i]) ? 2 : 1
  return i < words.length && !has(['get', 'describe', 'logs', 'top', 'explain', 'events', 'version', 'api-resources', 'api-versions', 'cluster-info'], words[i])
}

/** What is downloaded reaches a shell: through a pipe, inside what the shell is given, or by the name of its file. */
function runsDownload({ parts, between }) {
  const downloads = (p) => has(p.map(base), 'curl', 'wget')
  // Read once, forwards: what each download named so far, and whether one still flows into this command.
  const named = new Set()
  let flows = ''
  return parts.some((p, i) => {
    const way = between[i - 1] ?? ''
    if (!/^[(){}\n]*(?:\|&?)?[(){}\n]*$/.test(way)) flows = ''
    else if (flows && way.includes('|')) flows = 'piped'
    const shell = p.findIndex((w) => has(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'eval', 'source'], base(w)))
    if (shell >= 0 || p[0] === '.') {
      if (flows === 'piped' || p.slice(shell + 1).some((w) => !w.startsWith('-') && named.has(base(w)))) return true
      if (/[(`]$/.test(between[i] ?? '') && downloads(parts[i + 1] ?? [])) return true
    }
    if (downloads(p)) {
      flows ||= 'here'
      for (const w of p) named.add(base(w))
    }
    return false
  })
}

function goesOut(words) {
  const names = words.map(base)
  if (has(names, 'npx', 'pnpx', 'bunx')) return true
  if (names[0] === 'yarn' && names.length === 1) return true
  return has(names, 'npm', 'pnpm', 'yarn', 'bun', 'pip', 'pip3', 'brew', 'cargo', 'gem', 'go', 'composer', 'apt', 'apt-get', 'poetry', 'uv') && !words.includes('run') && has(words, 'install', 'i', 'add', 'ci', 'dlx', 'get', 'require')
}

/** `{ verdict, facts, kind? }`: what the person is told of a command, and the kind «always» would keep of it. */
export function judge(command) {
  const all = commandsOf(withoutMessages(command))
  const { parts } = all
  const some = (test) => parts.some((words) => test(words, words.map(base)))
  const git = (words, names) => (names.includes('git') ? words : [])
  const pushes = (words, names) => git(words, names).some((w, i) => w === 'push' && words[i - 1] !== 'stash')
  const bad = [
    some(pushes) && 'Goes to the internet: it uploads your commits',
    some((w, n) => pushes(w, n) && w.some((x) => /^(?:--force|--mirror|\+|-[a-z]*f)/i.test(x))) && 'Overwrites what is there, and it cannot be undone',
    some((w, n) => n.includes('rm') || git(w, n).includes('clean') || (git(w, n).includes('reset') && w.includes('--hard'))) && 'Deletes files or changes that do not come back',
    runsDownload(all) && 'Runs what it downloads, and nobody has read it',
    some((w, n) => n.includes('sudo')) && 'Runs as the administrator of the Mac',
    some((w, n) => (has(n, 'npm', 'pnpm', 'yarn', 'bun', 'npx', 'cargo', 'poetry', 'uv') && w.includes('publish')) || (n.includes('twine') && w.includes('upload')) || (n.includes('gem') && w.includes('push'))) && 'Publishes a package',
    some((w, n) => has(n, 'gh', 'glab') && w.some((x, i) => has(['pr', 'mr'], x) && has(['create', 'new', 'merge', 'accept'], w[i + 1]))) && 'Creates or merges an MR',
    some(touchesCluster) && 'Touches a Kubernetes cluster'
  ].filter(Boolean)
  const facts = [...bad.map((say) => ({ sort: 'bad', say })), ...(some(goesOut) ? [{ sort: 'neutral', say: 'Goes to the internet' }] : [])].slice(0, 3)
  if (bad.length) return { verdict: 'careful', facts }
  const kind = kindOf(command)
  if (!kind) return { verdict: 'unknown', facts }
  const safe = [
    { sort: 'good', say: 'It should not change your code' },
    { sort: 'good', say: 'It should not go to the internet' }
  ]
  return { verdict: 'safe', facts: command.split(' ').includes('--coverage') ? [...safe, { sort: 'neutral', say: 'Writes in the coverage folder' }] : safe, kind }
}

/** What there is to say of a request; nothing for a tool of which only the name is known. */
export function judgeTool(tool, summary) {
  if (!summary) return undefined
  if (tool === 'Bash') return judge(summary)
  return has(['Edit', 'Write', 'MultiEdit'], tool) ? { verdict: 'unknown', facts: [{ sort: 'neutral', say: 'Changes {file}', with: { file: base(summary) } }] } : undefined
}
