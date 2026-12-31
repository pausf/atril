import { cloneElement, createContext, Fragment, isValidElement, memo, useContext, useEffect, useId, useState, type CSSProperties, type ReactElement, type ReactNode } from 'react'
import { CodeLinks, named, NO_LINKS } from '../code/useCode'
import type { FileWay, FoundFile } from '../../preload/api'
import { useT } from '../ui'
import { readFlow } from './diagram'
import { Bars, Diagram, parts, Trial } from './Figures'
import { FilesOf, whereIs } from './files'

/** W1472: only a web address is a link; main checks it again. */
const isWeb = (url: string): boolean => URL.canParse(url) && ['http:', 'https:'].includes(new URL(url).protocol)

/** PH18: how a web address is opened, where the page is not Atril's window. */
export const OpenWeb = createContext((url: string): void => void window.atril.chat.open(url))

function Link({ url, children }: { url: string; children: ReactNode }) {
  const open = useContext(OpenWeb)
  return (
    <button type="button" className="md-a" role="link" title={url} onClick={() => open(url)}>
      <CodeLinks.Provider value={NO_LINKS}>{children}</CodeLinks.Provider>
    </button>
  )
}

// Code · image · link · bold · italics · struck · bare address · escaped mark.
// Every open part is bounded and none can match the same text two ways, so loose marks cost no more than plain text.
const INLINE =
  /(?<!`)(`{1,20})(?!`)([\s\S]{0,4000}?[^`])\1(?!`)|!\[([^\]\n]{0,500})\]\(((?:[^()\s]|\([^()\s]{0,500}\)){1,2000})(?:\s[^)\n]{0,500})?\)|\[([^\]\n]{1,300})\]\(((?:[^()\s]|\([^()\s]{0,500}\)){1,2000})(?:\s[^)\n]{0,500})?\)|(\*\*|(?<!\w)__)(?=\S)([\s\S]{0,1000}?\S)\7(?![\w*])|(?<![\w*])\*(?![\s*])([^*\n]{0,1000}[^*\s])\*(?![\w*])|(?<!\w)_(?![\s_])([^_\n]{0,1000}[^_\s])_(?!\w)|~~(?=\S)([^~\n]{1,500})~~|(https?:\/\/[^\s<>()[\]`*]{0,2000}[^\s<>()[\]`*.,;:!?'"])|\\([\\`*_{}[\]()#+\-.!|~>])/g

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  let at = 0
  for (const m of text.matchAll(INLINE)) {
    out.push(text.slice(at, m.index))
    at = m.index + m[0].length
    const key = m.index
    const [all, , code, alt, src, label, href, , bold, em, em2, struck, bare, mark] = m
    if (code !== undefined) out.push(<Named key={key} name={code.trim()}>{code.trim() || code}</Named>)
    else if (src !== undefined) out.push(isWeb(src) ? <Link key={key} url={src}>{alt || src}</Link> : all)
    else if (href !== undefined) out.push(isWeb(href) ? <Link key={key} url={href}>{inline(label!)}</Link> : <Named key={key} name={href} none={all}>{label}</Named>)
    else if (bold !== undefined) out.push(<strong key={key}>{inline(bold)}</strong>)
    else if (em !== undefined || em2 !== undefined) out.push(<em key={key}>{inline((em ?? em2)!)}</em>)
    else if (struck !== undefined) out.push(<s key={key}>{inline(struck)}</s>)
    else if (bare !== undefined) out.push(<Link key={key} url={bare}>{bare}</Link>)
    else out.push(mark)
  }
  out.push(text.slice(at))
  return out
}

/** W1499: inline code; a button when it names one of the files the work has changed. */
function Named({ name, none, children }: { name: string; /** What is said when it is no file. */ none?: string; children?: ReactNode }) {
  const t = useT()
  const id = useId()
  const links = useContext(CodeLinks)
  const { files, open } = links
  const inLink = links === NO_LINKS
  const work = useContext(FilesOf)
  const [found, setFound] = useState<FoundFile | null>(null)
  useEffect(() => {
    if (work === null || inLink) return
    let live = true
    void whereIs(work, name).then((f) => live && setFound(f))
    return () => {
      live = false
    }
  }, [work, name, inLink])
  const to = named(files, name)
  const code = <code>{children}</code>
  if (!to && !found) return none ?? code
  return (
    <span className="code-at">
      {to ? (
        <button type="button" className="code-name" title={t('See its code')} onClick={() => open(to.file, to.line)}>
          {code}
        </button>
      ) : (
        <button type="button" className="code-name" title={t('What to do with this file')} popoverTarget={id}>
          {code}
        </button>
      )}
      {found && to && (
        <button type="button" className="code-more" aria-label={t('What to do with {name}', { name })} popoverTarget={id}>
          ▾
        </button>
      )}
      {found && <FileMenu id={id} work={work!} name={name} found={found} />}
    </span>
  )
}

/** W1892: the browser places it, closes it and gives the focus back. */
function FileMenu({ id, work, name, found }: { id: string; work: string; name: string; found: FoundFile }) {
  const t = useT()
  const [said, setSaid] = useState('')
  const act = (way: FileWay): void => {
    void window.atril.chat
      .file(work, name, way)
      .catch(() => false)
      .then((ok) => {
        if (!ok) setSaid(t('It could not be done: the file may have gone.'))
        else if (way === 'copy') setSaid(t('Copied'))
        else document.getElementById(id)?.hidePopover()
      })
  }
  return (
    <span id={id} className="code-menu" popover="auto" role="group" aria-label={name} onToggle={() => setSaid('')}>
      <button type="button" onClick={() => act('finder')}>{t('Show in Finder')}</button>
      {found.opens && <button type="button" onClick={() => act('open')}>{t('Open with its program')}</button>}
      <button type="button" onClick={() => act('copy')}>{t('Copy its path')}</button>
      <span role="status">{said}</span>
    </span>
  )
}

function Code({ lang, text }: { lang: string; text: string }) {
  const t = useT()
  const [copied, setCopied] = useState(false)
  return (
    <div className="md-code">
      <div className="md-code-h">
        <span>{lang}</span>
        <button type="button" onClick={() => void navigator.clipboard.writeText(text).then(() => setCopied(true), () => setCopied(false))}>
          {copied ? t('Copied') : t('Copy')}
        </button>
      </div>
      {/* Focusable so a long line scrolls by keyboard. */}
      <pre tabIndex={0}>
        <code>{text}</code>
      </pre>
    </div>
  )
}

// A transcript is text from anywhere: no pattern here may match the same spaces two ways, or one line freezes the window.
const FENCE = /^ {0,3}(`{3,}|~{3,})([^`]*)$/
const HEAD = /^ {0,3}(#{1,6})\s+(\S.*)$/
const RULE = /^ {0,3}([-*_])(\s*\1){2,}\s*$/
const QUOTE = /^ {0,3}> ?(.*)$/
const ITEM = /^( *)([-*+]|\d{1,9}[.)])\s+(.*)$/
const cells = (line: string): string[] => line.trim().replace(/^\||(?<!\\)\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replaceAll('\\|', '|'))
const isTable = (lines: string[], i: number): boolean => lines[i]!.includes('|') && lines[i + 1] !== undefined && cells(lines[i + 1]!).every((c) => /^:?-+:?$/.test(c)) && cells(lines[i]!).length === cells(lines[i + 1]!).length
/** A heading may close with its own marks: «## Title ##». */
const untailed = (text: string): string => {
  const all = text.trimEnd()
  let end = all.length
  while (all[end - 1] === '#') end--
  return !/\s/.test(all[end - 1] ?? ' ') ? all : all.slice(0, end).trimEnd()
}
const starts = (lines: string[], i: number): boolean => [FENCE, HEAD, RULE, QUOTE, ITEM].some((r) => r.test(lines[i]!)) || isTable(lines, i)

/** Quotes and lists inside one another; deeper ones show as the text they are. */
const DEEP = 12

function blocks(lines: string[], depth = 0): ReactNode[] {
  if (depth > DEEP) return [<p key={0}>{lines.join('\n')}</p>]
  const out: ReactNode[] = []
  for (let i = 0; i < lines.length; ) {
    const key = i
    const line = lines[i]!
    const fence = FENCE.exec(line)
    const head = HEAD.exec(line)
    if (!line.trim()) i++
    else if (fence) {
      const body: string[] = []
      const mark = fence[1]!
      const end = new RegExp(`^\\s*${mark[0]}{${mark.length},}\\s*$`)
      for (i++; i < lines.length && !end.test(lines[i]!); i++) body.push(lines[i]!)
      i++
      const lang = fence[2]!.trim().split(/\s/)[0]!
      const text = body.join('\n')
      const code = <Code key={key} lang={lang} text={text} />
      const flow = lang === 'mermaid' && readFlow(text)
      out.push(flow ? <Diagram key={key} flow={flow} code={code} /> : lang === 'html' ? <Trial key={key} page={text} code={code} /> : code)
    } else if (head) {
      // The work's own title is the page's h1.
      const H = `h${Math.min(6, head[1]!.length + 1)}` as 'h2'
      out.push(<H key={key}>{inline(untailed(head[2]!))}</H>)
      i++
    } else if (RULE.test(line)) {
      out.push(<hr key={key} />)
      i++
    } else if (QUOTE.test(line)) {
      const body: string[] = []
      for (; i < lines.length && QUOTE.test(lines[i]!); i++) body.push(QUOTE.exec(lines[i]!)![1]!)
      out.push(<blockquote key={key}>{blocks(body, depth + 1)}</blockquote>)
    } else if (ITEM.test(line)) {
      const [, indent, mark] = ITEM.exec(line)!
      const ordered = /\d/.test(mark!)
      const items: string[][] = []
      for (; i < lines.length; i++) {
        const l = lines[i]!
        const m = ITEM.exec(l)
        if (m && m[1]!.length <= indent!.length) {
          if (/\d/.test(m[2]!) !== ordered) break
          items.push([m[3]!])
        } else if (l.search(/\S/) > indent!.length) items.at(-1)!.push(l.slice(Math.min(l.search(/\S/), indent!.length + mark!.length + 1)))
        else if (!l.trim()) items.at(-1)!.push('')
        else break
      }
      const li = items.map((it, n) => <li key={n}>{blocks(it, depth + 1)}</li>)
      out.push(ordered ? <ol key={key} start={parseInt(mark!, 10)}>{li}</ol> : <ul key={key}>{li}</ul>)
    } else if (isTable(lines, i)) {
      const heads = cells(line)
      const rows: string[][] = []
      for (i += 2; i < lines.length && lines[i]!.includes('|'); i++) rows.push(cells(lines[i]!))
      const lengths = heads.length === 2 && parts(rows)
      const table = (
        <div key={key} className="md-table" tabIndex={0}>
          <table>
            <thead>
              <tr>{heads.map((c, n) => <th key={n}>{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {rows.map((r, n) => (
                <tr key={n}>{heads.map((_, c) => <td key={c}>{inline(r[c] ?? '')}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      out.push(lengths ? <Bars key={key} bars={rows.map(([name, said], n) => ({ name: inline(name!), said: inline(said!), part: lengths[n]! }))}>{table}</Bars> : table)
    } else {
      const body = [line]
      for (i++; i < lines.length && lines[i]!.trim() && !starts(lines, i); i++) body.push(lines[i]!)
      out.push(<p key={key}>{inline(body.join('\n'))}</p>)
    }
  }
  return out
}

/** W1642: the addresses of the links a text draws, in their order. */
export function linksIn(text: string): string[] {
  const out: string[] = []
  const walk = (node: ReactNode): void => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!isValidElement<{ url?: string; children?: ReactNode }>(node)) return
    if (node.type === Link) out.push(node.props.url!)
    else walk(node.props.children)
  }
  walk(parse(text))
  return out
}

const INLINES = new Set<unknown>(['strong', 'em', 's', Named, Link])
/** W1920: what a text says to who listens: a paragraph a line, no code between fences nor bare addresses. */
export function saidIn(text: string): string[] {
  let out = ''
  const walk = (node: ReactNode): void => {
    if (typeof node === 'string') out += node.replaceAll('\n', ' ')
    else if (Array.isArray(node)) node.forEach(walk)
    else if (isValidElement<{ url?: string; children?: ReactNode }>(node)) {
      const { url, children } = node.props
      if (String(children) !== url) walk(children)
      if (!INLINES.has(node.type)) out += '\n'
    }
  }
  walk(parse(text))
  return out.split('\n').map((l) => l.trim()).filter(Boolean)
}

const WORD_MS = 400
/** Past this many words a message arrives by blocks. */
const MANY = 600
/** `n` words so far, `k` stretches of text: a blank one has no word, and still needs its own key. */
type Counter = { n: number; k: number }
const nth = (i: number): CSSProperties => ({ '--i': i }) as CSSProperties
type Drawn = ReactElement<{ className?: string; children?: ReactNode }>
const isWhole = (e: Drawn): boolean => e.type === Code || e.type === Diagram || e.type === Trial || e.type === Bars || e.type === 'hr' || e.props.className === 'md-table'

/** W1486: each word of the text in a span with its number; code and tables stay whole. */
function byWord(node: ReactNode, c: Counter): ReactNode {
  if (typeof node === 'string') {
    return <Fragment key={`t${c.k++}`}>{node.split(/(\s+)/).map((w, i) => (w.trim() ? <span key={i} className="w" style={nth(c.n++)}>{w}</span> : w))}</Fragment>
  }
  if (Array.isArray(node)) return node.map((x: ReactNode) => byWord(x, c))
  if (!isValidElement(node) || isWhole(node as Drawn)) return node
  return cloneElement(node as Drawn, {}, byWord((node as Drawn).props.children, c))
}
const byBlock = (nodes: ReactNode[]): ReactNode[] => nodes.map((x, i) => (isWhole(x as Drawn) ? x : cloneElement(x as Drawn, { className: 'w', style: nth(i) } as object)))

const parse = (text: string): ReactNode[] => blocks(text.replaceAll('\r\n', '\n').split('\n'))

/** How a message arrives: by what, how far apart, and how long all of it takes. */
export function pace(text: string): { words: boolean; gap: number; ms: number } {
  const words = text.split(/\s+/).length
  const byWords = words <= MANY
  const parts = byWords ? words : parse(text).length
  const gap = Math.min(40, 1600 / parts)
  return { words: byWords, gap, ms: parts * gap + WORD_MS }
}

/** W1472: what agents write, as React elements: no text ever becomes HTML. `live`: W1486, it is arriving now. `plain`: not an agent's message, with no name of its own (M63). */
export const Markdown = memo(function Markdown({ text, live = false, plain = false }: { text: string; live?: boolean; plain?: boolean }) {
  const t = useT()
  const drawn = parse(text)
  const { words, gap } = pace(text)
  return (
    <div className="md" {...(!plain && { role: 'article', 'aria-label': t('The agent') })} style={live ? ({ '--gap': `${gap}ms` } as CSSProperties) : undefined}>
      {!live ? drawn : words ? byWord(drawn, { n: 0, k: 0 }) : byBlock(drawn)}
    </div>
  )
})
