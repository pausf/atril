import { useEffect, useRef, type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { draftOf, messageOf, setDraft, take, useDraft, type Draft } from '../given'
import { useT, useUi } from '../ui'
import { SavedAsks } from '../asks/SavedAsks'
import { askedApart } from '../chat/Aside'
import { KeyLine } from '../chat/Asks'
import { useDictate } from '../dictation/Dictate'
import { type Asks, composerId, tellAnswered } from './AgentCard'
import { AddFiles, Given } from './Given'
import { Icon } from './Icon'
import { useMentions } from './Mentions'
import { ReplyProblem } from './Problem'

/** W1605: whether the box takes files: not for an answer, nor when it takes nothing. */
export const takesFiles = (stopped: boolean, asks: Asks): boolean => !stopped && (asks === null || asks === 'instead')

/** W204: everything the person says to the agent goes through here; the terminal above only shows. */
export function Composer({ workspaceId, folder, over, stopped, tools, asks = null, onSending }: { workspaceId: string; /** The work's, left out of its files' paths. */ folder: string; /** Files are being held over the column. */ over?: boolean; stopped: boolean; /** W1568: the question on the card right above that takes what is written here. */ asks?: Asks; /** W1485: in the line under the box, after the saved requests. */ tools?: ReactNode; /** W1474: told as it leaves; what it answers is called if it did not. */ onSending?: (text: string) => () => void }) {
  const t = useT()
  const { own } = useUi()
  const keys = own.send === 'enter' ? '↩' : '⌘↩'
  const { text, files, busy, problem, note, said } = useDraft(workspaceId)
  const box = useRef<HTMLTextAreaElement>(null)
  /** Which of what was said is in the box. */
  const back = useRef(-1)
  const set = (to: Partial<Draft>): void => setDraft(workspaceId, to)

  // A failed answer belongs to its question: nothing offers to send it as the next one's.
  useEffect(() => {
    if (draftOf(workspaceId).problem?.answer) setDraft(workspaceId, { problem: null })
  }, [workspaceId, asks])
  // W1567: only an option will do; the box takes nothing.
  const pick = asks === 'pick'
  const question = typeof asks === 'number' ? asks : null
  const takes = takesFiles(stopped, asks)
  // W1608: an answer goes without them, and a picture still being kept has nowhere to be told.
  const going = question === null ? files : []
  const blank = (text.trim() === '' && going.length === 0) || going.some((f) => !f.path)
  const send = (): void => {
    if (stopped || pick) return
    // W1944: it answers nothing of the agent's, nor waits for what is on its way to it.
    const apart = askedApart(workspaceId, text, t)
    if (apart !== undefined) return set({ note: apart, ...(apart === '' && { text: '' }) })
    if (blank || busy) return
    const line = messageOf(text, going, folder, t)
    set({ busy: true })
    const undo = question === null ? onSending?.(line) : undefined
    void (question === null ? window.atril.status.compose(workspaceId, line) : window.atril.status.answer(workspaceId, { question, other: line }))
      .catch(() => ({ error: t('Atril could not do it. Try again.') }))
      .then((r) => {
        if ('ok' in r) {
          const now = draftOf(workspaceId)
          // What was typed or added meanwhile stays; what was added took its last spaces away.
          const gone = text.trimEnd()
          set({ busy: false, problem: null, note: now.note === note ? '' : now.note, text: now.text.startsWith(gone) ? now.text.slice(gone.length).trimStart() : now.text, files: now.files.filter((f) => !going.some((g) => g.id === f.id)) })
          tellAnswered(workspaceId)
        } else {
          undo?.()
          set({ busy: false, problem: { ...r, answer: question !== null } })
        }
      })
  }
  const dictate = useDictate(workspaceId, !stopped && !pick, box)
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    send()
  }
  const mentions = useMentions(workspaceId, folder, takes, text, box, (all) => set({ text: all }))
  const onKey = (e: KeyboardEvent): void => {
    mentions.onKey(e)
    const step = { ArrowUp: -1, ArrowDown: 1 }[e.key]
    if (step && takes && !e.defaultPrevented && !e.shiftKey && !e.metaKey && !e.altKey && !e.ctrlKey && !e.nativeEvent.isComposing) {
      // W1893: only from an empty box or from one of those as it came, so nothing being written is lost; inside one of several lines the arrow is the box's.
      const at = text === '' ? said.length : text === said[back.current] ? back.current : -1
      const to = at + step
      const el = box.current!
      const between = step < 0 ? text.slice(0, el.selectionStart) : text.slice(el.selectionEnd)
      if (at < 0 || to < 0 || (text === '' && step > 0) || between.includes('\n')) return
      e.preventDefault()
      back.current = to
      const now = said[to] ?? ''
      flushSync(() => set({ text: now }))
      const caret = step < 0 && now.includes('\n') ? 0 : now.length
      el.setSelectionRange(caret, caret)
      return
    }
    // W1897: with ↩ alone, the one that chooses in a list or ends an accent is not a sending.
    const alone = own.send === 'enter' && !e.shiftKey && !e.altKey && !e.defaultPrevented && !e.nativeEvent.isComposing
    if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey || alone)) return
    e.preventDefault()
    send()
  }

  const onPaste = (e: ClipboardEvent): void => {
    const pasted = [...e.clipboardData.files]
    if (!takes || pasted.length === 0) return
    // Text copied from a spreadsheet brings its picture along: the text is what was meant.
    if (e.clipboardData.types.includes('text/plain') && !pasted.some((f) => window.atril.chat.pathOf(f))) return
    e.preventDefault()
    take(workspaceId, pasted, t)
  }

  return (
    <form className="composer" onSubmit={submit}>
      {mentions.list}
      <KeyLine text={text} onText={(to) => {
        // Keeping it takes its time, and another work may be seen by now.
        box.current?.focus()
        set({ text: to(draftOf(workspaceId).text) })
      }} />
      <div className={over ? 'composer-row over' : 'composer-row'}>
        <Given work={workspaceId} files={files} onGone={() => box.current!.focus()} />
        {over && <p className="given-drop">{t('Drop it to give it to Claude')}</p>}
        {dictate.instead}
        <textarea
          ref={box}
          hidden={dictate.instead !== null}
          id={composerId(workspaceId)}
          rows={2}
          aria-label={t('Write to the agent')}
          placeholder={(stopped ? t('The agent is stopped.') : pick ? t('Pick one of the options above') : asks === 'instead' ? t('Or say what to do instead…  ⌘↩ sends') : asks !== null ? t('Or write your answer…  ⌘↩ sends') : t('Write to the agent…  ⌘↩ sends')).replace('⌘↩', keys)}
          value={text}
          disabled={stopped || pick}
          {...mentions.props}
          onChange={(e) => {
            back.current = -1
            set({ text: e.target.value })
            mentions.onTyped(e)
          }}
          onPaste={onPaste}
          onKeyDown={onKey}
        />
        {dictate.under}
        <div className="composer-tools" hidden={dictate.instead !== null}>
          <AddFiles work={workspaceId} disabled={!takes} />
          {dictate.mic}
          <button type="submit" className="send" aria-label={t('Send')} title={`${t('Send')} ${keys}`} disabled={stopped || pick || busy || blank}>
            <Icon name="send" size={16} />
          </button>
        </div>
      </div>
      <div className="composer-under">
        <SavedAsks text={text} disabled={stopped || pick} onText={(to) => set({ text: to })} box={() => box.current!} />
        {tools}
      </div>
      {note && <p className="given-note" role="status">{note}</p>}
      {problem && problem.answer === (question !== null) && <ReplyProblem key={problem.error} workspaceId={workspaceId} what={problem.error} gone={problem.fix === 'reopen'} cant={t('Your message is still in the box.')} onRetry={send} onReopened={() => set({ problem: null })} />}
    </form>
  )
}
