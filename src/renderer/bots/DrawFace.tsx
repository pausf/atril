import { useRef, useState } from 'react'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'
import { paint } from './crop'

/** BT20, BT22: Claude draws four faces from a phrase; nothing is asked but on a press. */
export function DrawFace({ image, onWear }: { image: string | undefined; onWear: (image: string) => void }) {
  const t = useT()
  const [phrase, setPhrase] = useState('')
  const [drawn, setDrawn] = useState<{ of: string; images: string[] }>({ of: '', images: [] })
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<{ error: string; detail: string } | null>(null)
  const box = useRef<HTMLInputElement>(null)
  const of = phrase.trim()
  const off = busy || of === ''

  const draw = async (): Promise<void> => {
    if (off) return
    // The button pressed goes off, or away: without the focus, Escape would close nothing.
    box.current!.focus()
    setBusy(true)
    setFailed(null)
    try {
      const r = await window.atril.bots.draw(of)
      if ('error' in r) setFailed(r)
      else setDrawn({ of, images: r.faces.map(paint) })
    } catch (err) {
      setFailed({ error: t('Claude failed.'), detail: rejection(err) })
    }
    setBusy(false)
  }

  return (
    <>
      <div className="bot-phrase">
        <input
          ref={box}
          aria-label={t('What it is like')}
          placeholder={t('An owl with glasses that watches at night')}
          value={phrase}
          maxLength={200}
          onChange={(e) => setPhrase(e.target.value)}
          onKeyDown={(e) => {
            // The dialog is a form: Enter here would save it.
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
            e.preventDefault()
            void draw()
          }}
        />
        <button type="button" className="btn" disabled={off} onClick={() => void draw()}>
          {drawn.images.length > 0 && drawn.of === of ? t('Another four') : t('Draw')}
        </button>
      </div>
      <p role="status">{busy ? t('Claude is drawing. It takes a while…') : t('Claude draws four from your phrase. It spends a little of your plan.')}</p>
      {failed && <Problem what={failed.error} detail={failed.detail} fix={t('Try again')} busy={off} onFix={() => void draw()} />}
      {drawn.images.length > 0 && (
        <div className="bot-pick bot-drawn" role="radiogroup" aria-label={t('Drawings')}>
          {drawn.images.map((one, i) => (
            <label key={i}>
              <input type="radio" name="drawing" aria-label={t('Drawing {n}', { n: i + 1 })} checked={image === one} onChange={() => onWear(one)} />
              <img src={one} alt="" />
            </label>
          ))}
        </div>
      )}
    </>
  )
}
