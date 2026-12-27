import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useModalKeys } from '../flow/modalKeys'
import { StateLabel } from '../components/StateLabel'
import { useT } from '../ui'
import type { ChatSaid } from '../../preload/api'
import { flat } from '../../preload/words'
import { filterItems, saidItems, type ItemKind, type PaletteItem } from './items'

const PAUSE_MS = 400
/** How much of what is before the words fits in the row. */
const BEFORE = 30

interface Props {
  items: PaletteItem[]
  onClose: () => void
  /** W1668: a message was chosen, by these words. */
  onSaid: (m: ChatSaid, words: string) => void
  /** Empty but in a dev snapshot, which has a query already typed. */
  initialQuery: string
}

export function Palette({ items, onClose, onSaid, initialQuery }: Props) {
  const t = useT()
  const kinds: Record<ItemKind, string> = { screen: t('Screen'), action: t('Action'), workspace: t('Work'), mr: t('MR'), task: t('Task'), message: t('Message') }
  const dialog = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState(initialQuery)
  const [at, setAt] = useState(0)
  const words = flat(query)
  const [got, setGot] = useState<{ of: string; said: ChatSaid[] } | null>(null)
  const wanted = words.length > 2
  useEffect(() => {
    if (!wanted) return
    let live = true
    const timer = setTimeout(() => {
      void window.atril.chat
        .findAll(words)
        .catch(() => undefined)
        .then((said) => live && setGot({ of: words, said: said ?? [] }))
    }, PAUSE_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [words, wanted])
  const said = wanted && got?.of === words ? got.said : null
  const shown = [...filterItems(items, query), ...saidItems(items, said ?? [], (m) => onSaid(m, words))]
  const current = shown[Math.min(at, shown.length - 1)]
  const optionId = (i: PaletteItem): string => `pl-${shown.indexOf(i)}`

  const keys = useModalKeys(dialog, onClose)
  // After useModalKeys: it remembers the opener first, then the box takes the focus.
  useEffect(() => {
    input.current?.focus()
  }, [])
  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [at, query])

  const run = (item: PaletteItem | undefined): void => {
    if (!item) return
    onClose()
    item.run()
  }

  const onKeyDown = (e: KeyboardEvent): void => {
    if (keys(e)) return
    const n = shown.length
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (n > 0) setAt((a) => (Math.min(a, n - 1) + (e.key === 'ArrowDown' ? 1 : n - 1)) % n)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(current)
    }
  }

  const active = current ? optionId(current) : undefined
  return (
    <div className="modal palette-scrim" onKeyDown={onKeyDown} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="dlg palette" role="dialog" aria-modal="true" aria-label={t('Search')} ref={dialog} tabIndex={-1}>
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={t('Search Atril')}
          aria-controls="pl-list"
          aria-expanded="true"
          aria-autocomplete="list"
          aria-activedescendant={active}
          placeholder={t('Screens, works, messages, MRs, tasks or actions')}
          value={query}
          spellCheck={false}
          onChange={(e) => {
            setQuery(e.target.value)
            setAt(0)
          }}
        />
        <div id="pl-list" className="pl-list" role="listbox" aria-label={t('Results')} aria-activedescendant={active} ref={listRef}>
          {shown.map((i) => (
            <div
              key={i.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === current}
              className="pl-item"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => run(i)}
            >
              {i.said ? (
                <span className="pl-label">
                  <b>{i.said.who === 'agent' ? 'Claude' : t('You@@speaker')}:</b> {i.said.before.length > BEFORE ? `…${i.said.before.slice(1 - BEFORE)}` : i.said.before}
                  <mark>{i.said.match}</mark>
                  {i.said.after}
                  <small>{i.label}</small>
                </span>
              ) : (
                <span className="pl-label">{i.label}</span>
              )}
              {i.state && <StateLabel state={i.state} merged={i.merged} />}
              <span className="pl-kind">{kinds[i.kind]}</span>
            </div>
          ))}
        </div>
        <p className="pl-empty" role="status">
          {shown.length > 0 ? '' : wanted && said === null ? t('Searching the conversations…') : t('Nothing matches “{query}”', { query })}
        </p>
      </div>
    </div>
  )
}
