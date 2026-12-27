import { useContext, useState } from 'react'
import type { MrPageLine } from '../../preload/api'
import type { PhoneAnswer, PhoneWork } from '../../preload/phone'
import { messageOf } from '../code/asks'
import { useT } from '../ui'
import { MacContext, refusal } from './mac'
import { useDraft, useGoing } from './screen'

/** PH57: what to ask the agent about a line. */
export function Note({ work: { id, wait }, path, line }: { work: PhoneWork; path: string; line: MrPageLine }) {
  const t = useT()
  const { ask, look } = useContext(MacContext)
  const n = line.new!
  const [words, setWords] = useDraft(`line ${id} ${path} ${n}`)
  const [busy, going] = useGoing(`line ${id} ${path} ${n}`)
  const [failed, setFailed] = useState('')
  const [sent, setSent] = useState(false)
  const first = wait?.kind === 'question' || wait?.kind === 'permission'
  const give = async (): Promise<void> => {
    const text = messageOf([{ id: 0, path, first: n, from: n, to: n, code: line.text, words }])
    const why = refusal(t, await going(() => ask<PhoneAnswer>('write', id, wait ?? null, text)), t('It changed while you were writing: look at what it asks now.'))
    setFailed(why)
    look()
    if (why) return
    setWords('')
    setSent(true)
  }
  if (sent)
    return (
      <p role="status" className="ph-note">
        {t('Sent')}
      </p>
    )
  return (
    <form
      className="ph-note"
      onSubmit={(e) => {
        e.preventDefault()
        void give()
      }}
    >
      <b>{t('line {n}', { n })}</b>
      <textarea autoFocus rows={2} aria-label={t('What to ask Claude')} placeholder={t('Ask Claude what to change here')} value={words} readOnly={busy} onChange={(e) => setWords(e.target.value)} />
      {first && <p>{t('It is waiting for your answer: give it first.')}</p>}
      {failed && <p role="alert">{failed}</p>}
      <button type="submit" className="ph-b main small" disabled={busy || first || !words.trim()}>
        {t('Ask Claude')}
      </button>
    </form>
  )
}
