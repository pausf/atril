import { useContext, useState, type ReactNode } from 'react'
import type { ChatMessage, ChatStep } from '../../preload/api'
import { isKeyName, keyAsked, keyIn, readKey } from '../../preload/key'
import { composerId, tellAnswered } from '../components/AgentCard'
import { Icon } from '../components/Icon'
import { draftOf, useDraft } from '../given'
import { useT } from '../ui'
import { OpenWeb } from './Markdown'
import { writeInBox } from './Next'

/** By work, the message whose key was given or not wanted: coming back to the work does not ask again. */
const settled = new Map<string, string>()

/** A press that keeps a key: said when it was not, and when there was one with that name. */
function useKeep(name: string, key: string, onKept: () => void): { button: (label: string) => ReactNode; said: ReactNode; again: () => void } {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [went, setWent] = useState<'taken' | 'refused' | 'failed'>()
  const keep = (): void => {
    setBusy(true)
    window.atril.chat
      .key(name, key, went === 'taken')
      .catch(() => 'failed' as const)
      .then((r) => {
        setBusy(false)
        if (r === 'kept') onKept()
        else setWent(r)
      })
  }
  const why = { taken: t('There is already a key with that name.'), refused: t('That is not a key I can keep: up to 1,000 characters, without spaces.'), failed: t('I could not keep it in the Keychain.') }
  return {
    button: (label) => (
      <button type="button" className="btn p" disabled={busy || key.trim() === '' || !isKeyName(name)} onClick={keep}>
        {went === 'taken' ? t('Replace it') : label}
      </button>
    ),
    said: went && <small role="alert">{why[went]}</small>,
    again: () => setWent(undefined)
  }
}

/** W1938, W1940: the key the agent has just asked for. `quiet`: it neither works nor waits for an answer. */
export function KeyCard({ work, messages, quiet }: { work: string; messages: ChatMessage[]; quiet: boolean }) {
  const { text, files } = useDraft(work)
  const last = messages.findLast((m) => m.kind === 'agent' || m.kind === 'person')
  const name = last?.kind === 'agent' ? keyAsked(last.text) : undefined
  const [, setGone] = useState<string>()
  if (!name || !quiet || text.trim() || files.length > 0 || settled.get(work) === last!.id) return null
  const settle = (): void => {
    settled.set(work, last!.id)
    setGone(last!.id)
    // Keeping it takes its time, and another work may be seen by now.
    document.getElementById(composerId(work))?.focus()
  }
  return <KeyForm key={last!.id} work={work} name={name} onSettled={settle} />
}

function KeyForm({ work, name, onSettled }: { work: string; name: string; onSettled: () => void }) {
  const t = useT()
  const [key, setKey] = useState('')
  const { button, said, again } = useKeep(name, key.trim(), () => {
    onSettled()
    const line = t('I have kept {name} in the Mac’s Keychain. Read it inside the command that needs it, with {command}, and neither print it nor write it in a file.', { name, command: readKey(name) })
    // After what was written meanwhile.
    const wait = (): void => writeInBox(work, [draftOf(work).text.trim(), line].filter(Boolean).join('\n\n'))
    window.atril.status.compose(work, line).then((r) => ('error' in r ? wait() : tellAnswered(work)), wait)
  })
  return (
    <div className="ch-on ch-key" role="group" aria-label={t('A key')}>
      <Icon name="lock" size={16} />
      <label>
        <b>{name}</b>
        <input
          type="password"
          autoComplete="off"
          value={key}
          onChange={(e) => {
            setKey(e.target.value)
            again()
          }}
        />
      </label>
      {button(t('Save'))}
      <button type="button" className="btn" onClick={onSettled}>
        {t('Not now')}
      </button>
      {said}
      <small>{t('It is kept in the Mac’s Keychain and is not in the chat.')}</small>
    </div>
  )
}

/** W1941: over the box, while there is a key in its words. `onText`: how they change, whatever they are by then. */
export function KeyLine({ text, onText }: { text: string; onText: (to: (now: string) => string) => void }) {
  const found = keyIn(text)
  // As it was typed or pasted: another key is another name.
  return found ? <Noticed key={found.name} {...found} onKept={(name) => onText((now) => now.replace(found.secret, () => readKey(name)))} /> : null
}

function Noticed({ secret, name: first, onKept }: { secret: string; name: string; onKept: (name: string) => void }) {
  const t = useT()
  const [name, setName] = useState(first)
  const { button, said, again } = useKeep(name, secret, () => onKept(name))
  return (
    <div className="ch-on ch-key" role="group" aria-label={t('A key')}>
      <Icon name="lock" size={16} />
      <b>{t('This looks like a key')}</b>
      <label>
        <span>{t('Name')}</span>
        <input
          value={name}
          onChange={(e) => {
            setName(e.target.value.toUpperCase())
            again()
          }}
          onKeyDown={(e) => {
            // The form around it would send the message with the key in it.
            if (e.key === 'Enter') e.preventDefault()
          }}
        />
      </label>
      {button(t('Keep it in the Keychain'))}
      {said}
      <small>{t('If you send it, it stays in the conversation. In the Keychain, Claude gets only how to read it.')}</small>
    </div>
  )
}

/** The last sign-in a service asked for, until the person says something or that service is used. */
function signInOf(messages: ChatMessage[]): ChatStep['signIn'] {
  const steps = messages.slice(messages.findLastIndex((m) => m.kind === 'person') + 1).flatMap((m) => (m.kind === 'did' ? m.steps : []))
  const at = steps.findLastIndex((s) => s.signIn)
  const asked = steps[at]
  return asked && !steps.slice(at + 1).some((s) => s.name.startsWith(asked.name.replace('authenticate', ''))) ? asked.signIn : undefined
}

/** W1942 */
export function SignIn({ work, messages, quiet }: { work: string; messages: ChatMessage[]; quiet: boolean }) {
  const t = useT()
  const open = useContext(OpenWeb)
  const [refused, setRefused] = useState<string>()
  const [busy, setBusy] = useState(false)
  /** The one the agent was told to go on without: its line takes a moment to come. */
  const [told, setTold] = useState<string>()
  const asked = signInOf(messages)
  if (!asked || asked.url === told) return null
  const without = (): void => {
    setBusy(true)
    window.atril.status
      .compose(work, t('Go on without {server}: I am not signing in.', asked))
      .then(
        (r) => {
          if ('error' in r) return setRefused(r.error)
          setTold(asked.url)
          tellAnswered(work)
        },
        () => setRefused(t('I could not write to the agent.'))
      )
      .finally(() => setBusy(false))
  }
  return (
    <div className="ch-on ch-key" role="group" aria-label={t('Sign in')}>
      <Icon name="lock" size={16} />
      <b>{t('{server} asks you to sign in', asked)}</b>
      <span>{new URL(asked.url).host}</span>
      <button type="button" className="btn p" onClick={() => open(asked.url)}>
        {t('Sign in')}
      </button>
      {quiet && (
        <button type="button" className="btn" disabled={busy} onClick={without}>
          {t('Go on without it')}
        </button>
      )}
      {refused && <small role="alert">{refused}</small>}
    </div>
  )
}
