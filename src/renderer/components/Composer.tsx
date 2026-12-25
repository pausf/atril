import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useT } from '../ui'
import { type Asks, composerId, tellAnswered } from './AgentCard'
import { Icon } from './Icon'
import { ReplyProblem } from './Problem'

const boxes = new Map<string, (text: string) => void>()
/** W1503: puts a text at the end of what a work's message box holds, and the person in it. */
export const addToMessage = (workspaceId: string, text: string): void => boxes.get(workspaceId)?.(text)

/** W204: everything the person says to the agent goes through here; the terminal above only shows. */
export function Composer({ workspaceId, stopped, tools, asks = null, onSending }: { workspaceId: string; stopped: boolean; /** W1568: the question on the card right above that takes what is written here. */ asks?: Asks; /** At the foot of the box, beside «Send». */ tools?: ReactNode; /** W1474: told as it leaves; what it answers is called if it did not. */ onSending?: (text: string) => () => void }) {
  const t = useT()
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const added = useRef(false)
  useEffect(() => {
    boxes.set(workspaceId, (more) => {
      added.current = true
      setText((was) => (was === '' || /\s$/.test(was) ? was : `${was} `) + more)
    })
    return () => void boxes.delete(workspaceId)
  }, [workspaceId])
  useLayoutEffect(() => {
    if (!added.current) return
    added.current = false
    box.current?.focus()
    box.current?.setSelectionRange(text.length, text.length)
  }, [text])
  const [problem, setProblem] = useState<{ error: string; fix?: 'reopen' } | null>(null)

  // A failed answer belongs to its question: nothing offers to send it as the next one's.
  useEffect(() => setProblem(null), [asks])
  // W1567: only an option will do; the box takes nothing.
  const pick = asks === 'pick'
  const send = (): void => {
    const line = text.trim()
    if (!line || stopped || busy || pick) return
    setBusy(true)
    const question = typeof asks === 'number' ? asks : null
    const undo = question === null ? onSending?.(line) : undefined
    void (question === null ? window.atril.status.compose(workspaceId, line) : window.atril.status.answer(workspaceId, { question, other: line })).then((r) => {
      setBusy(false)
      if (!('ok' in r)) undo?.()
      if ('ok' in r) {
        // What was typed meanwhile stays.
        setText((now) => (now.startsWith(text) ? now.slice(text.length).trimStart() : now))
        setProblem(null)
        if (question !== null) tellAnswered(workspaceId)
      } else setProblem(r)
    })
  }
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    send()
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return
    e.preventDefault()
    send()
  }

  return (
    <form className="composer" onSubmit={submit}>
      <div className="composer-row">
        <textarea
          ref={box}
          id={composerId(workspaceId)}
          rows={2}
          aria-label={t('Write to the agent')}
          placeholder={stopped ? t('The agent is stopped.') : pick ? t('Pick one of the options above') : asks === 'instead' ? t('Or say what to do instead…  ⌘↩ sends') : asks !== null ? t('Or write your answer…  ⌘↩ sends') : t('Write to the agent…  ⌘↩ sends')}
          value={text}
          disabled={stopped || pick}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKey}
        />
        <div className="composer-tools">
          {tools}
          <button type="submit" className="send" aria-label={t('Send')} title={`${t('Send')} ⌘↩`} disabled={stopped || pick || busy || text.trim() === ''}>
            <Icon name="send" size={16} />
          </button>
        </div>
      </div>
      {problem && <ReplyProblem key={problem.error + (problem.fix ?? '')} workspaceId={workspaceId} what={problem.error} gone={problem.fix === 'reopen'} cant={t('Your message is still in the box.')} onRetry={send} onReopened={() => setProblem(null)} />}
    </form>
  )
}
