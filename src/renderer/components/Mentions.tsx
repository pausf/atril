import { useId, useState, type ChangeEvent, type KeyboardEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react'
import { flushSync } from 'react-dom'
import type { LinkCard } from '../../preload/api'
import { ASIDES, asideOf } from '../../preload/aside'
import { matching, matchingRef, wordAt, type Named } from '../mention'
import { nameOf } from '../projects'
import { fullName } from '../skills/SkillRow'
import { useT } from '../ui'

interface Choice extends Named {
  writes: string
  /** A work's project. */
  of?: string
}
const FILES = 8
const WORKS = 4
const REFS = 5

const parent = (path: string): string => path.slice(0, path.lastIndexOf('/') + 1)
/** The folder of another work as the agent can say it from its own: they are usually side by side. */
const beside = (from: string, path: string): string => (parent(from) === parent(path) ? `../${path.slice(parent(path).length)}` : path)

/** W1611–W1613: the list an «@» opens over the message box, and what the box needs for it. */
export function useMentions(work: string, folder: string, takes: boolean, text: string, box: RefObject<HTMLTextAreaElement | null>, write: (text: string) => void) {
  const t = useT()
  const id = useId()
  /** Where the «@» typed is, while its list is open. */
  const [at, setAt] = useState<number | null>(null)
  const [word, setWord] = useState('')
  const [picked, setMarked] = useState(0)
  const [files, setFiles] = useState<Choice[]>([])
  const [works, setWorks] = useState<Choice[]>([])
  /** W1891: what a «/» at the very start can ask for. */
  const [orders, setOrders] = useState<Choice[]>([])
  /** W1929: the MRs and the tasks a «#» can name. */
  const [refs, setRefs] = useState<{ mr: Choice[]; task: Choice[] }>({ mr: [], task: [] })
  const shown = at === null || !takes ? [] : [...matching(files, word, FILES), ...matching(works, word, WORKS), ...matching(orders, word, orders.length).sort((a, b) => Number(asideOf(b.writes) === '') - Number(asideOf(a.writes) === '')), ...matchingRef(refs.mr, word, REFS), ...matchingRef(refs.task, word, REFS)]
  // The list may come back shorter.
  const marked = Math.min(picked, shown.length - 1)

  const clear = (): void => {
    setMarked(0)
    setFiles([])
    setWorks([])
    setOrders([])
    setRefs({ mr: [], task: [] })
  }
  const askNames = (): void => {
    clear()
    void window.atril.chat.names(work).then((all) => setFiles(all.map((path) => ({ name: path.slice(path.lastIndexOf('/') + 1), path, writes: `\`${path}\`` }))), () => undefined)
    void window.atril.workspaces.list().then((all) => setWorks(('problem' in all ? [] : all).filter((w) => w.id !== work).map((w) => ({ name: nameOf(w), path: w.branch, of: w.repoId, writes: `${t('“{name}”', { name: nameOf(w) })} (\`${w.branch}\`, \`${beside(folder, w.path)}\`)` }))), () => undefined)
  }
  const askRefs = (): void => {
    clear()
    const choice = (c: LinkCard): Choice => ({ name: c.title!, path: c.ref, of: c.ref, writes: `${t('“{name}”', { name: c.title! })} (${c.url})` })
    void window.atril.chat.known().then((all) => setRefs({ mr: all.filter((c) => c.kind === 'mr').map(choice), task: all.filter((c) => c.kind === 'task').map(choice) }), () => undefined)
  }
  const askOrders = (): void => {
    clear()
    void window.atril.workspaces
      .list()
      .then((all) => window.atril.skills.list('problem' in all ? undefined : all.find((w) => w.id === work)?.repoId))
      .then(({ items }) => items.filter((i) => i.userInvocable !== false && i.enabled !== false && i.state !== 'off' && !i.shadowedBy && !i.broken && !ASIDES.includes(i.name.toLowerCase())), () => [])
      .then((items) =>
        setOrders([{ name: t('aside@@command'), writes: `/${t('aside@@command')}`, of: t('A question without the agent, nor the conversation, knowing') }, { name: 'compact', writes: '/compact', of: t('Shortens the conversation to go on with room') }, ...items.map((i) => ({ name: i.name, writes: fullName(i), of: i.description ?? '' }))].map((o) => ({ ...o, path: o.writes })))
      )
  }
  /** The caret is somewhere else, or the words are others. */
  const follow = (value: string, caret: number, from: number | null): void => {
    const now = from === null ? null : wordAt(value, from, caret)
    if (now === null) return setAt(null)
    setAt(from)
    if (now !== word) {
      setWord(now)
      setMarked(0)
    }
  }
  const choose = (c: Choice): void => {
    const start = text.slice(0, at!) + c.writes
    const rest = text.slice(at! + 1 + word.length)
    flushSync(() => {
      setAt(null)
      write(start + (rest.startsWith(' ') ? rest : ` ${rest}`))
    })
    box.current!.setSelectionRange(start.length + 1, start.length + 1)
  }

  const list: ReactNode = shown.length > 0 && (
    // A press takes no focus from the box, nor one on its scroll bar.
    <ul className="mentions" id={id} role="listbox" aria-label={orders.length > 0 ? t('What can be asked for') : t('What can be named')} onMouseDown={(e) => e.preventDefault()}>
      {shown.map((c, i) => (
        <li
          key={c.writes}
          id={`${id}${i}`}
          role="option"
          aria-selected={i === marked}
          title={c.path === c.writes ? c.of : c.path}
          ref={i === marked ? (el) => void el?.scrollIntoView({ block: 'nearest' }) : undefined}
          onMouseDown={() => choose(c)}
        >
          <b>{c.path === c.writes ? c.writes : c.name}</b>
          <span>{c.of ?? c.path.slice(0, -c.name.length)}</span>
        </li>
      ))}
    </ul>
  )
  return {
    list,
    onKey(e: KeyboardEvent): void {
      if (shown.length === 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
      if (step) setMarked((marked + step + shown.length) % shown.length)
      else if (e.key === 'Enter' || e.key === 'Tab') choose(shown[marked]!)
      else if (e.key === 'Escape') setAt(null)
      else return
      e.preventDefault()
      e.stopPropagation()
    },
    onTyped(e: ChangeEvent<HTMLTextAreaElement>): void {
      const { value, selectionStart: caret } = e.target
      const before = value.slice(0, caret)
      const order = before === '/'
      const typed = takes && (e.nativeEvent as InputEvent).inputType === 'insertText' && (order || /(^|\s)[@#]$/.test(before))
      if (typed) (order ? askOrders : before.endsWith('#') ? askRefs : askNames)()
      follow(value, caret, typed ? caret - 1 : at)
    },
    props: {
      onSelect: (e: SyntheticEvent<HTMLTextAreaElement>) => follow(e.currentTarget.value, e.currentTarget.selectionStart, at),
      onBlur: () => setAt(null),
      'aria-haspopup': 'listbox' as const,
      'aria-autocomplete': 'list' as const,
      ...(shown.length > 0 && { 'aria-controls': id, 'aria-activedescendant': `${id}${marked}` })
    }
  }
}
