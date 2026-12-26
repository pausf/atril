import { useId, useState, type ChangeEvent, type KeyboardEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react'
import { flushSync } from 'react-dom'
import { matching, wordAt, type Named } from '../mention'
import { nameOf } from '../projects'
import { useT } from '../ui'

interface Choice extends Named {
  writes: string
  /** A work's project. */
  of?: string
}
const FILES = 8
const WORKS = 4

const parent = (path: string): string => path.slice(0, path.lastIndexOf('/') + 1)
/** The folder of another work as the agent can say it from its own: they are usually side by side. */
const beside = (from: string | undefined, path: string): string => (from !== undefined && parent(from) === parent(path) ? `../${path.slice(parent(path).length)}` : path)

/** W1611–W1613: the list an «@» opens over the message box, and what the box needs for it. */
export function useMentions(work: string, folder: string | undefined, takes: boolean, text: string, box: RefObject<HTMLTextAreaElement | null>, write: (text: string) => void) {
  const t = useT()
  const id = useId()
  /** Where the «@» typed is, while its list is open. */
  const [at, setAt] = useState<number | null>(null)
  const [word, setWord] = useState('')
  const [picked, setMarked] = useState(0)
  const [files, setFiles] = useState<Choice[]>([])
  const [works, setWorks] = useState<Choice[]>([])
  const shown = at === null || !takes ? [] : [...matching(files, word, FILES), ...matching(works, word, WORKS)]
  // The list may come back shorter.
  const marked = Math.min(picked, shown.length - 1)

  const ask = (): void => {
    setMarked(0)
    setFiles([])
    setWorks([])
    void window.atril.chat.names(work).then((all) => setFiles(all.map((path) => ({ name: path.slice(path.lastIndexOf('/') + 1), path, writes: `\`${path}\`` }))), () => setFiles([]))
    void window.atril.workspaces.list().then((all) => setWorks(('problem' in all ? [] : all).filter((w) => w.id !== work).map((w) => ({ name: nameOf(w), path: w.branch, of: w.repoId, writes: `${t('“{name}”', { name: nameOf(w) })} (\`${w.branch}\`, \`${beside(folder, w.path)}\`)` }))), () => setWorks([]))
  }
  /** The caret is somewhere else, or the words are others. */
  const follow = (value: string, caret: number, from: number | null): void => {
    const now = from === null ? null : wordAt(value, from, caret)
    setAt(now === null ? null : from)
    if (now !== null && now !== word) {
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
    <ul className="mentions" id={id} role="listbox" aria-label={t('What can be named')} onMouseDown={(e) => e.preventDefault()}>
      {shown.map((c, i) => (
        <li
          key={c.writes}
          id={`${id}${i}`}
          role="option"
          aria-selected={i === marked}
          title={c.path}
          ref={i === marked ? (el) => void el?.scrollIntoView({ block: 'nearest' }) : undefined}
          onMouseDown={() => choose(c)}
        >
          <b>{c.name}</b>
          <span>{c.of ?? c.path.slice(0, -c.name.length)}</span>
        </li>
      ))}
    </ul>
  )
  return {
    list,
    /** Whether the key was for the list. */
    onKey(e: KeyboardEvent): boolean {
      if (shown.length === 0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.nativeEvent.isComposing) return false
      const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
      if (step) setMarked((marked + step + shown.length) % shown.length)
      else if (e.key === 'Enter' || e.key === 'Tab') choose(shown[marked]!)
      else if (e.key === 'Escape') setAt(null)
      else return false
      e.preventDefault()
      e.stopPropagation()
      return true
    },
    onTyped(e: ChangeEvent<HTMLTextAreaElement>): void {
      const { value, selectionStart: caret } = e.target
      const { data, inputType } = e.nativeEvent as InputEvent
      const typed = takes && inputType === 'insertText' && data === '@' && /(^|\s)@$/.test(value.slice(0, caret))
      if (typed) ask()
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
