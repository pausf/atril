import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { composerId } from '../components/AgentCard'
import { Icon } from '../components/Icon'
import { addWords, filesIn } from '../given'
import { useT } from '../ui'

/** W1619: whether the message box takes a message now. By context: the messages are not drawn again for it. */
export const BoxTakes = createContext(true)
const SAID_MS = 2000

/** W1617: what is selected inside the message before `row`, whole; '' when it goes out of it. */
function selectedBefore(row: Element): string {
  const s = window.getSelection()
  if (!s?.rangeCount) return ''
  const range = s.getRangeAt(0)
  if (!row.previousElementSibling!.contains(range.startContainer)) return ''
  // Three clicks on the last paragraph end at the start of what comes next, with nothing of it.
  const past = range.cloneRange()
  past.setStartAfter(row)
  return past.toString().trim() ? '' : s.toString().replace(/^\n+|\s+$/g, '')
}
const quoted = (text: string): string => `${text.replace(/^/gm, '> ')}\n\n`

/** W1616–W1618: what can be done with a message already said. `answer`: the person's to a question. */
export function Again({ work, who, text }: { work: string; who: 'agent' | 'person' | 'answer'; text: string }) {
  const t = useT()
  const takes = useContext(BoxTakes)
  const row = useRef<HTMLDivElement>(null)
  const [said, setSaid] = useState<{ text: string } | null>(null)
  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(null), SAID_MS)
    return () => clearTimeout(timer)
  }, [said])
  const { words, paths } = who === 'agent' ? { words: text, paths: [] } : filesIn(text)
  const copy = (): void => void navigator.clipboard.writeText(words).then(() => setSaid({ text: t('Copied') }), () => setSaid({ text: t('It was not copied') }))
  const toBox = (more: string): void => {
    flushSync(() => addWords(work, more, paths, t))
    const box = document.getElementById(composerId(work)) as HTMLTextAreaElement
    box.focus()
    box.setSelectionRange(box.value.length, box.value.length)
    box.scrollTop = box.scrollHeight
  }
  return (
    // A press would take away what is selected before it is quoted.
    <div className="ch-acts" ref={row} onMouseDown={(e) => e.preventDefault()}>
      <button type="button" aria-label={t('Copy the message')} title={t('Copy the message')} onClick={copy}>
        <Icon name="copy" size={15} />
      </button>
      {who === 'agent' && (
        <button type="button" aria-label={t('Quote')} title={t('Quote')} disabled={!takes} onClick={() => toBox(quoted(selectedBefore(row.current!) || text))}>
          <Icon name="quote" size={15} />
        </button>
      )}
      {who === 'person' && (
        <button type="button" aria-label={t('Write it again')} title={t('Write it again')} disabled={!takes} onClick={() => toBox(words)}>
          <Icon name="again" size={15} />
        </button>
      )}
      <span role="status">{said?.text}</span>
    </div>
  )
}
