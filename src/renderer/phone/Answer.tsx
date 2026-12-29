import { useContext, useId, useState, type ReactNode } from 'react'
import type { AgentWait, BotQuestion, BotResult, BotWait, ChatEvent, QuickChoice, WaitQuestion } from '../../preload/api'
import { canAllow, type PhoneAnswer, type PhoneBot } from '../../preload/phone'
import { isRecommended, unmarked } from '../../preload/recommended'
import { permissionKind } from '../../preload/standing'
import { takesText } from '../../preload/takes-text'
import { Permission as What, permissionNote } from '../components/Permission'
import { bare } from '../components/wireframe'
import { haltWords, refills } from '../chat/Happened'
import { turnWords } from '../components/turnWords'
import { useLocale, useT } from '../ui'
import type { Said } from './ask'
import { copied } from './copied'
import { MacContext, whyNot } from './mac'
import { useDraft, useGoing } from './screen'

/** PH16, PH17: what a work waits for, answered where it is read. */
export const Answer = ({ id, wait, until }: { id: string; wait: AgentWait; until?: string | undefined }) => (
  <>
    <Changed id={id} waits />
    {/* Another wait starts afresh: nothing picked for the one before counts for it. */}
    <Waiting key={JSON.stringify({ ...wait, idle: 0 })} id={id} wait={wait} until={until} />
  </>
)

/** PH17: that it was answered when it no longer waited for that. */
export function Changed({ id, waits }: { id: string; waits?: boolean }) {
  const t = useT()
  if (useContext(MacContext).changed !== id) return null
  return (
    <p role="status" className="ph-changed">
      {waits ? t('It changed while you were looking: this is what it asks now.') : t('It changed while you were looking: it waits for nothing now.')}
    </p>
  )
}

/** One of the choices, or words for a question that gives none. */
type Given = QuickChoice | { words: string }

/** PH17: gives something to the Mac, and says it when it does not land. `changed`, when it no longer waited for it. */
function Giving<C>({ name, send, changed, children }: { name: string; send: (choice: C) => Promise<Said<PhoneAnswer | BotResult>>; changed?: () => void; children: (busy: boolean, give: (choice: C) => Promise<boolean>) => ReactNode }) {
  const t = useT()
  const { look, setChanged } = useContext(MacContext)
  const [busy, going] = useGoing(name)
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState<{ why: string; choice: C } | null>(null)
  const give = async (choice: C): Promise<boolean> => {
    setFailed(null)
    setChanged('')
    const r = await going(() => send(choice))
    const said = 'ok' in r ? r.ok : r
    const ok = 'ok' in said
    if (ok) setSent(true)
    else if ('changed' in said) changed!()
    else setFailed({ why: whyNot(t, said, t('Your Mac did not answer: I do not know whether it arrived.')), choice })
    look()
    return ok
  }
  if (sent) return <p className="ph-asks">{t('Sent')}</p>
  return (
    <div role="group" aria-label={t('What the agent is waiting for')} aria-busy={busy}>
      {children(busy, give)}
      {failed && (
        <div role="alert" className="ph-failed">
          <p>{failed.why}</p>
          <button type="button" className="ph-b" onClick={() => void give(failed.choice)}>
            {t('Try again')}
          </button>
        </div>
      )}
    </div>
  )
}

function Waiting({ id, wait, until }: { id: string; wait: AgentWait; until: string | undefined }) {
  const t = useT()
  const { ask, setChanged } = useContext(MacContext)
  const question = wait.questions[wait.next]
  if (!question && wait.questions.length > 0) return <p className="ph-asks">{t('Sent')}</p>
  return (
    <Giving<Given> name={`answer ${id}`} send={(choice) => ('words' in choice ? ask<PhoneAnswer>('write', id, wait, choice.words) : ask<PhoneAnswer>('answer', id, wait, choice))} changed={() => setChanged(id)}>
      {(busy, give) =>
        question ? (
          <Question draft={`answer ${id} ${question.question}`} question={question} at={wait.next} other={takesText(question)} busy={busy} onGive={give} />
        ) : wait.kind === 'permission' ? (
          <WorkPermission wait={wait} busy={busy} onGive={give} />
        ) : (
          <TurnEnd wait={wait} until={until} busy={busy} onGive={give} />
        )
      }
    </Giving>
  )
}

/** PH51, PH52: what a bot waits for. */
export function BotAnswer({ bot, wait, around = (send) => send() }: { bot: PhoneBot; wait: BotWait; /** Around what is given to the Mac. */ around?: (send: () => Promise<Said<BotResult>>) => Promise<Said<BotResult>> }) {
  const t = useT()
  const { ask } = useContext(MacContext)
  const name = `answer ${bot.id} ${wait.id}`
  if (wait.kind === 'there') return <p className="ph-asks">{t('This one is only answered in OpenBot: it can be a password or something in its browser.')}</p>
  if (wait.kind === 'ask') return <Giving<Record<string, string[]>> name={name} send={(answers) => around(() => ask<BotResult>('bot-answer', answers, bot.id, wait.id))}>{(busy, give) => <Asked name={name} questions={wait.questions} busy={busy} onGive={give} />}</Giving>
  const more = [
    [t('Folder'), wait.cwd],
    [t('Writes in'), wait.writes],
    [t('Why@@permission'), wait.reason],
    [t('Permissions'), wait.permissions]
  ].flatMap(([k, v]) => (v ? [`${k}: ${v}`] : []))
  return (
    <Giving<Given> name={name} send={(choice) => around(() => ask<BotResult>('bot-allow', 'allow' in choice, bot.id, wait.id))}>
      {(busy, give) => <Permission head={t('{name} asks for your permission', { name: bot.name })} summary={[wait.command ?? permissionKind(t, wait.what), ...more].join('\n')} sure={canAllow(wait)} busy={busy} onGive={give} />}
    </Giving>
  )
}

/** One question at a time; the last one gives them all. */
function Asked({ name, questions, busy, onGive }: { name: string; questions: BotQuestion[]; busy: boolean; onGive: (answers: Record<string, string[]>) => Promise<boolean> }) {
  const t = useT()
  const [kept, keep] = useDraft(`given ${name}`, '{}')
  const given = JSON.parse(kept) as Record<string, string[]>
  const at = questions.findIndex((q) => !given[q.id])
  const { id, question, detail, options } = questions[at]!
  if (questions.some((q) => q.several))
    return (
      <>
        <p className="ph-asks">{question}</p>
        <p>{t('This one is answered on your Mac.')}</p>
      </>
    )
  const give = async (choice: Given): Promise<boolean> => {
    const said = 'words' in choice ? choice.words : options[(choice as { option: number }).option]!.label
    const all = { ...given, [id]: [said] }
    if (at === questions.length - 1) {
      const ok = await onGive(all)
      if (ok) keep('')
      return ok
    }
    // Out of the press that gave it: for `useStill`, the next question is something that moved under the finger.
    await new Promise((next) => setTimeout(next))
    keep(JSON.stringify(all))
    return true
  }
  return (
    <Question
      key={id}
      draft={`${name} ${id}`}
      question={{ question: detail ? `${question}\n${detail}` : question, header: '', multiSelect: false, options: options.map((o) => ({ label: o.label, description: o.description ?? '' })) }}
      at={at}
      other={false}
      busy={busy}
      onGive={give}
    />
  )
}

interface Piece {
  busy: boolean
  onGive: (choice: Given) => Promise<boolean>
}

/** `other`: it also takes words of the person's own. */
function Question({ draft, question, at, other, busy, onGive }: Piece & { draft: string; question: WaitQuestion; at: number; other: boolean }) {
  const t = useT()
  const name = useId()
  const { options, multiSelect } = question
  const best = options.findIndex((o) => isRecommended(o.label))
  const [words, setWords] = useDraft(draft)
  /** Asked in prose, it has nothing to pick. */
  const prose = !options.length
  /** With sketches to compare, a press is how each one is seen: it is picked, and given with «Answer». */
  const sketches = options.some((o) => o.preview)
  const [picked, setPicked] = useState(best)
  const [writing, setWriting] = useState(prose || (other && !!words))
  const give = (choice: Given): void => void onGive(choice).then((ok) => ok && setWords(''))
  if (multiSelect)
    return (
      <>
        <p className="ph-asks">{question.question}</p>
        <p>{t('This one is answered on your Mac.')}</p>
      </>
    )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const said = words.trim()
        give(prose ? { words: said } : writing ? { question: at, other: said } : { question: at, option: picked })
      }}
    >
      <fieldset disabled={busy}>
        <legend className="ph-asks">{question.question}</legend>
        {options.map((o, n) => {
          const says = (
            <span>
              {unmarked(o.label)}
              {n === best && <em>{t('Recommended')}</em>}
              {o.description && <small>{o.description}</small>}
              {sketches && picked === n && o.preview && <pre>{bare(o.preview)}</pre>}
            </span>
          )
          return sketches ? (
            <label key={n} className="ph-opt">
              <input type="radio" name={name} checked={picked === n} onChange={() => setPicked(n)} />
              {says}
            </label>
          ) : (
            <button key={n} type="button" className={n === best ? 'ph-opt best' : 'ph-opt'} onClick={() => give({ question: at, option: n })}>
              {says}
            </button>
          )
        })}
        {!writing && other && (
          <button type="button" className="ph-opt" onClick={() => setWriting(true)}>
            {t('Other…')}
          </button>
        )}
        {writing && <textarea aria-label={t('Your answer')} rows={3} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} />}
        {(writing || sketches) && (
          <button type="submit" className="ph-b main" disabled={writing ? !words.trim() : picked < 0}>
            {busy ? t('Sending…') : t('Answer')}
          </button>
        )}
      </fieldset>
    </form>
  )
}

/** PH62: that of a work, judged by the Mac. Of several at once (W1713) nothing is known here. */
function WorkPermission({ wait, busy, onGive }: Piece & { wait: AgentWait }) {
  const t = useT()
  const { permission, judged } = wait
  const summary = permission?.summary
  const careful = judged?.verdict === 'careful'
  const note = permissionNote(t, judged)
  const allow = (label: string, main: boolean) => (
    <button type="button" className={main ? 'ph-b main' : 'ph-b'} disabled={busy} onClick={() => void onGive({ allow: true })}>
      {label}
    </button>
  )
  return (
    <>
      <What wait={{ permission, judged }} copy={copied} />
      {!summary && <p>{t('Atril knows no more of it: look at it on your Mac to allow it.')}</p>}
      {summary && !careful && allow(t('Allow'), true)}
      <div className="ph-two">
        <button type="button" className="ph-b" disabled={busy} onClick={() => void onGive({ deny: true })}>
          {t('Deny')}
        </button>
        {careful && allow(t('Allow this time'), false)}
        {summary && judged?.kind && (
          <button type="button" className="ph-b also" disabled={busy} onClick={() => void onGive({ always: summary })}>
            {t('Always allow')}
          </button>
        )}
      </div>
      {note && <p className="perm-note">{note}</p>}
    </>
  )
}

/** That of a bot. `sure`: enough is known of it to allow it. */
function Permission({ head, summary, sure, busy, onGive }: Piece & { head: string; summary: string | undefined; sure: boolean }) {
  const t = useT()
  return (
    <>
      <p className="ph-asks">{head}</p>
      {summary && <pre>{summary}</pre>}
      {!sure && <p>{t('Atril knows no more of it: look at it on your Mac to allow it.')}</p>}
      <div className="ph-two">
        <button type="button" className="ph-b" disabled={busy} onClick={() => void onGive({ deny: true })}>
          {t('Deny')}
        </button>
        {sure && (
          <button type="button" className="ph-b main" disabled={busy} onClick={() => void onGive({ allow: true })}>
            {t('Allow')}
          </button>
        )}
      </div>
    </>
  )
}

function TurnEnd({ wait, until, busy, onGive }: Piece & { wait: AgentWait; until: string | undefined }) {
  const t = useT()
  const locale = useLocale()
  // PH68: until the plan refills there is nothing to go on with.
  const limit: ChatEvent | undefined = wait.why === 'limit' && until ? { what: 'limit', text: '', until } : undefined
  return (
    <>
      <p className="ph-asks">{turnWords(t, wait)}</p>
      {wait.why === 'login' ? (
        <p>{t('It cannot go on until you do: sign in from Atril, on your Mac.')}</p>
      ) : limit && refills(limit) ? (
        <p>{haltWords(t, locale, limit)}</p>
      ) : (
        <button type="button" className="ph-b main" disabled={busy} onClick={() => void onGive({ continue: true })}>
          {t('Go on')}
        </button>
      )}
    </>
  )
}
