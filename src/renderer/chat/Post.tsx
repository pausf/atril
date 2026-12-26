import { createContext, useContext, useEffect, useReducer, useRef } from 'react'
import type { NetFix, OutPlaces } from '../../preload/api'
import { fixLabel, Problem, rejection } from '../components/Problem'
import { NavigationContext } from '../settings/navigation'
import { useT } from '../ui'

/** W1645: where the work's messages can be posted; with none, no way there is shown. */
export const Places = createContext<OutPlaces>({})

type Answer = object | { error: string; detail?: string; fix?: NetFix }

/** What there is of a message that is not posted yet. */
interface Kept {
  words?: string
  /** True once it is posted. */
  sending?: Promise<boolean>
  failed?: { error: string; detail?: string; fix?: NetFix }
  /** Where it goes, or could not go. */
  where?: string
}
/** By message, and out of the window's parts: going to another work neither stops it nor lets it be sent again. ponytail: until Atril is closed; on disk when somebody misses it. */
const kept = new Map<string, Kept>()
const of = (key: string): Kept => kept.get(key) ?? {}

/** W1645: whether there is something to tell about it, so its box is open. */
export const isPending = (key: string): boolean => (of(key).sending ?? of(key).failed) !== undefined
/** False while it is sent; closed, what failed is not told again. */
export function mayClose(key: string): boolean {
  if (of(key).sending) return false
  kept.set(key, { words: of(key).words })
  return true
}

function send(key: string, where: string, answer: Promise<Answer>): Promise<boolean> {
  const sending = answer.then((r) => {
    if ('error' in r) kept.set(key, { words: of(key).words, failed: r, where })
    else kept.delete(key)
    return !('error' in r)
  })
  kept.set(key, { words: of(key).words, sending, where })
  return sending
}

/** W1645: the words of a message, to be changed, and a button for each place. `id`: its key. */
export function Post({ work, id, text, onClose, onPosted }: { work: string; id: string; text: string; onClose: () => void; onPosted: (where: string) => void }) {
  const t = useT()
  const { task, mr } = useContext(Places)
  const nav = useContext(NavigationContext)
  const [, draw] = useReducer((n: number) => n + 1, 0)
  const { words = text, sending, failed, where } = of(id)
  const box = useRef<HTMLTextAreaElement>(null)
  const follow = async (going: Promise<boolean>, to: string): Promise<void> => {
    draw()
    if (await going) onPosted(to)
    else draw()
  }
  useEffect(() => {
    box.current!.focus()
    if (sending) void follow(sending, where!)
  }, [])
  const places = [
    ...(task === undefined ? [] : [{ name: task, ask: () => window.atril.chat.toTask(work, words) }]),
    ...(mr === undefined ? [] : [{ name: t('the MR {ref}', { ref: mr.ref }), ask: () => window.atril.mr.reply(mr.url, 'general', words) }])
  ]
  const post = (name: string | undefined): void => {
    const place = places.find((p) => p.name === name)
    if (!place || !words.trim()) return
    // The button pressed stops taking the keyboard.
    box.current!.focus()
    void follow(send(id, place.name, place.ask().catch((e: unknown) => ({ error: t('It was not posted.'), detail: rejection(e) }))), place.name)
  }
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
        readOnly={sending !== undefined}
        onChange={(e) => {
          kept.set(id, { ...of(id), words: e.target.value })
          draw()
        }}
      />
      {failed && (
        <Problem what={failed.error} cant={t('Your words are still here.')} fix={fixLabel(t, failed.fix ?? 'retry')} onFix={failed.fix === 'settings' ? nav.openSettings : () => post(where)} detail={failed.detail ?? ''} />
      )}
      <div className="ch-post-go">
        <button type="button" className="btn" disabled={sending !== undefined} onClick={onClose}>
          {t('Cancel')}
        </button>
        {places.map((p) => (
          <button key={p.name} type="button" className="btn p" disabled={sending !== undefined || !words.trim()} onClick={() => post(p.name)}>
            {t('Post on {place}', { place: p.name })}
          </button>
        ))}
      </div>
    </div>
  )
}
