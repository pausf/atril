import { useContext, useEffect, useId, useState } from 'react'
import type { AgentState, BackgroundTask, ChatMessage, ChatStep } from '../../preload/api'
import { Icon } from '../components/Icon'
import { useDraft } from '../given'
import { NavigationContext } from '../settings/navigation'
import { useT } from '../ui'
import { goalOf } from './goal'
import { writeInBox } from './Next'

/** By work: a long goal leaves its own words behind, out of what the chat reads. */
const kept = new Map<string, string | null>()

/** W1934: over the message box, while the agent is after it. */
export function GoalLine({ work, messages, state, takes }: { work: string; messages: ChatMessage[]; state: AgentState | undefined; takes: boolean }) {
  const t = useT()
  /** Of one goal: the next has nothing to do with it. */
  const [refused, setRefused] = useState<{ goal: string; why: string }>()
  const [busy, setBusy] = useState(false)
  const said = goalOf(messages)
  if (said !== undefined) kept.set(work, said)
  const goal = kept.get(work)
  if (!goal || !['working', 'needs-you', 'paused'].includes(state!)) return null
  const remove = (): void => {
    setBusy(true)
    window.atril.status
      .compose(work, '/goal clear')
      .then((r) => setRefused('error' in r ? { goal, why: r.error } : undefined), () => setRefused({ goal, why: t('I could not write to the agent.') }))
      .finally(() => setBusy(false))
  }
  return (
    <div className="ch-on" role="group" aria-label={t('Goal')}>
      <Icon name="goal" size={16} />
      <b>{t('Goal')}</b>
      <span title={goal}>{goal}</span>
      {/* What is sent while a permission waits refuses it. */}
      {takes && state !== 'needs-you' && (
        <button type="button" className="btn" disabled={busy} onClick={remove}>
          {t('Remove goal')}
        </button>
      )}
      {refused?.goal === goal && <small role="alert">{refused.why}</small>}
    </div>
  )
}

const READ_MS = 5000

/** W1936: what the agent left running. `last`: read again when something new is said, and every little while: the hook writes after that, and says nothing. */
export function Background({ work, last, state, takes }: { work: string; last: string | undefined; state: AgentState | undefined; takes: boolean }) {
  const t = useT()
  const [tasks, setTasks] = useState<BackgroundTask[]>([])
  const { text, files } = useDraft(work)
  const id = useId()
  useEffect(() => {
    let live = true
    const read = (): void => void window.atril.status.background(work).then((b) => live && setTasks((was) => (JSON.stringify(was) === JSON.stringify(b) ? was : b)), () => undefined)
    read()
    const again = setInterval(read, READ_MS)
    return () => {
      live = false
      clearInterval(again)
    }
  }, [work, last, state])
  if (tasks.length === 0) return null
  const asks = takes && !text.trim() && files.length === 0
  return (
    <details className="ch-on">
      <summary>
        <i className="ch-runs" aria-hidden="true" />
        <b>{tasks.length === 1 ? t('1 thing in the background') : t('{n} things in the background', { n: tasks.length })}</b>
        <span>{tasks[0]!.text}</span>
      </summary>
      <ul>
        {tasks.map((b, i) => (
          <li key={b.id}>
            <span id={`${id}${i}`} title={b.text}>{b.text}</span>
            {asks && (
              <button type="button" aria-describedby={`${id}${i}`} className="btn" onClick={() => writeInBox(work, t('Stop what you have in the background: “{what}” ({id})', { what: b.text, id: b.id }))}>
                {t('Ask it to stop')}
              </button>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

/** W1937: the automations a run of steps kept. */
export function Made({ steps }: { steps: ChatStep[] }) {
  const t = useT()
  const { openAutomations } = useContext(NavigationContext)
  return steps.flatMap((s, i) =>
    s.automation === undefined ? [] : (
      <div key={i} className="ch-made" role="group" aria-label={t('Automation')}>
        <Icon name="automations" size={18} />
        <span>
          <b>{t('It has kept an automation')}</b>
          <small>{s.automation}</small>
        </span>
        <button type="button" className="btn" onClick={openAutomations}>
          {t('See it in Automations')}
        </button>
      </div>
    )
  )
}
