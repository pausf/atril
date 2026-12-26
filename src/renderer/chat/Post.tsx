import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { NetFix, OutPlaces } from '../../preload/api'
import { fixLabel, Problem, rejection } from '../components/Problem'
import { NavigationContext } from '../settings/navigation'
import { useT } from '../ui'

/** W1645: where the work's messages can be posted; with none, no way there is shown. */
export const Places = createContext<OutPlaces>({})

/** What was changed and not posted yet, by its message. ponytail: until Atril is closed; on disk when somebody misses it. */
const drafts = new Map<string, string>()

type Answer = object | { error: string; detail?: string; fix?: NetFix }

/** W1645: the words of a message, to be changed, and a button for each place. */
export function Post({ work, text, onClose, onPosted }: { work: string; text: string; onClose: () => void; onPosted: (where: string) => void }) {
  const t = useT()
  const { task, mr } = useContext(Places)
  const nav = useContext(NavigationContext)
  const key = `${work} ${text}`
  const [words, setWords] = useState(drafts.get(key) ?? text)
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState<{ error: string; detail?: string; fix?: NetFix; again: () => void } | null>(null)
  const box = useRef<HTMLTextAreaElement>(null)
  useEffect(() => box.current!.focus(), [])
  const post = async (where: string, send: () => Promise<Answer>): Promise<void> => {
    setSending(true)
    setFailed(null)
    const r = await send().catch((e: unknown) => ({ error: t('It was not posted.'), detail: rejection(e) }))
    setSending(false)
    if ('error' in r) return setFailed({ ...r, again: () => void post(where, send) })
    drafts.delete(key)
    onPosted(where)
  }
  const places = [
    ...(task === undefined ? [] : [{ name: task, send: () => window.atril.chat.toTask(work, words) }]),
    ...(mr === undefined ? [] : [{ name: t('the MR {ref}', { ref: mr.ref }), send: () => window.atril.mr.reply(mr.url, 'general', words) }])
  ]
  return (
    <div
      className="ch-post"
      role="group"
      aria-label={t('Post this message')}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return
        e.stopPropagation()
        onClose()
      }}
    >
      <textarea
        ref={box}
        aria-label={t('What will be posted')}
        value={words}
        readOnly={sending}
        onChange={(e) => {
          setWords(e.target.value)
          drafts.set(key, e.target.value)
        }}
      />
      {failed && (
        <Problem what={failed.error} cant={t('Your words are still here.')} fix={fixLabel(t, failed.fix ?? 'retry')} onFix={failed.fix === 'settings' ? nav.openSettings : failed.again} detail={failed.detail ?? ''} />
      )}
      <div className="ch-post-go">
        <button type="button" className="btn" onClick={onClose}>
          {t('Cancel')}
        </button>
        {places.map((p) => (
          <button key={p.name} type="button" className="btn p" disabled={sending || !words.trim()} onClick={() => void post(p.name, p.send)}>
            {t('Post on {place}', { place: p.name })}
          </button>
        ))}
      </div>
    </div>
  )
}
