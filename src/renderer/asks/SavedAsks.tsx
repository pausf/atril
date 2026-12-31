import { useEffect, useRef, useState } from 'react'
import { MAX_ASK } from '../../preload/asks'
import { keyIn } from '../../preload/key'
import { Icon } from '../components/Icon'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'

const MAX_NAME = 60
/** Words, never `{{ item.name }}`: that is somebody's template. */
const BLANK = /\{\{([\p{L}\p{N}_ -]+)\}\}/gu
/** W1553: its different blanks, in order. */
const blanksOf = (text: string): string[] => [...new Set([...text.matchAll(BLANK)].map((m) => m[1]!.trim()).filter(Boolean))]

interface Props {
  /** What the box holds now. */
  text: string
  disabled?: boolean
  onText: (text: string) => void
  box: () => HTMLTextAreaElement
}

/** W1552–W1555: the requests the person keeps, at hand in every box where one is written. */
export function SavedAsks({ text, disabled, onText, box }: Props) {
  const t = useT()
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const card = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  const [asks, setAsks] = useState<Record<string, string> | null>(null)
  const [filling, setFilling] = useState<{ text: string; answers: Map<string, string> } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [failed, setFailed] = useState<{ what: string; detail: string; retry: () => void } | null>(null)

  const close = (): void => {
    setOpen(false)
    setFilling(null)
    setDeleting(null)
  }
  /** The button that was pressed goes away or off: the keyboard stays in the panel, where Escape is heard. */
  const begin = (): void => {
    setFailed(null)
    card.current!.focus()
  }
  const read = (): void => {
    begin()
    window.atril.ui.get().then(
      (u) => setAsks(u.asks ?? {}),
      (e: unknown) => setFailed({ what: t('I could not read your saved requests.'), detail: rejection(e), retry: read })
    )
  }
  const keep = (key: string, value: string): void => {
    begin()
    window.atril.ui.set({ asks: { [key]: value } }).then(
      (u) => {
        setAsks(u.asks ?? {})
        setDeleting(null)
        setName('')
      },
      (e: unknown) => setFailed({ what: t('I could not save the change.'), detail: rejection(e), retry: () => keep(key, value) })
    )
  }
  const put = (more: string): void => {
    onText(text.trim() === '' ? more : `${text.trimEnd()}\n${more}`)
    close()
    box().focus()
  }

  useEffect(() => {
    if (!open) return
    read()
    const onDown = (e: MouseEvent): void => {
      if (!root.current!.contains(e.target as Node)) close()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // The same when its view changes.
  useEffect(() => {
    if (open && !filling && !deleting) card.current!.focus()
  }, [open, filling, deleting])

  useEffect(close, [disabled])

  const written = name.trim()
  const long = text.trim().length > MAX_ASK
  // W1941: what is saved is a file of Atril's.
  const secret = keyIn(text) !== undefined
  const names = Object.keys(asks ?? {}).sort((a, b) => a.localeCompare(b))
  const blanks = filling ? blanksOf(filling.text) : []
  const filled = blanks.every((b) => filling!.answers.get(b)?.trim())
  const useFilled = (): void => {
    if (filling && filled) put(filling.text.replace(BLANK, (whole, b: string) => filling.answers.get(b.trim()) ?? whole))
  }
  const save = (): void => {
    if (written) keep(written, text.trim())
  }

  return (
    <div
      className="asks"
      ref={root}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) close()
      }}
      onKeyDown={(e) => {
        if (!open) return
        const enter = e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT'
        if (e.key !== 'Escape' && !enter) return
        // The box around it would send, start or close with the same key.
        e.preventDefault()
        e.stopPropagation()
        if (enter) return filling ? useFilled() : save()
        close()
        button.current!.focus()
      }}
    >
      <button ref={button} type="button" className="eff-chip" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} title={t('Requests you keep to use again')} onClick={() => (open ? close() : setOpen(true))}>
        <Icon name="bookmark" size={14} />
        <span>{t('Saved@@asks')}</span>
      </button>
      {open && (
        <div className="asks-card" ref={card} tabIndex={-1} role="dialog" aria-label={t('Saved requests')}>
          {failed && <Problem what={failed.what} fix={t('Try again')} onFix={failed.retry} detail={failed.detail} />}
          {filling ? (
            <>
              {blanks.map((b, i) => (
                <label key={b}>
                  {b}
                  <input autoFocus={i === 0} value={filling.answers.get(b) ?? ''} onChange={(e) => setFilling({ ...filling, answers: new Map(filling.answers).set(b, e.target.value) })} />
                </label>
              ))}
              <div className="asks-acts">
                <button type="button" className="btn" onClick={() => setFilling(null)}>
                  {t('Back')}
                </button>
                <button type="button" className="btn p" disabled={!filled} onClick={useFilled}>
                  {t('Use')}
                </button>
              </div>
            </>
          ) : (
            <>
              {asks && names.length === 0 && <p>{t('You have none yet. Write in the box what you ask for often and save it here.')}</p>}
              {names.length > 0 && (
                <ul>
                  {names.map((n) =>
                    deleting === n ? (
                      <li key={`delete ${n}`}>
                        <span>{t('Delete «{name}»?', { name: n })}</span>
                        <button type="button" className="btn" autoFocus onClick={() => setDeleting(null)}>
                          {t('No, keep it')}
                        </button>
                        <button type="button" className="btn p" onClick={() => keep(n, '')}>
                          {t('Delete')}
                        </button>
                      </li>
                    ) : (
                      <li key={n}>
                        <button type="button" className="asks-use" title={asks![n]} onClick={() => (blanksOf(asks![n]!).length > 0 ? setFilling({ text: asks![n]!, answers: new Map() }) : put(asks![n]!))}>
                          <b>{n}</b>
                          <small>{asks![n]}</small>
                        </button>
                        <button type="button" className="ibtn" aria-label={t('Delete «{name}»', { name: n })} onClick={() => setDeleting(n)}>
                          <Icon name="close" size={14} />
                        </button>
                      </li>
                    )
                  )}
                </ul>
              )}
              {long && <p>{t('What is in the box is too long to save: {n} characters at most.', { n: MAX_ASK })}</p>}
              {secret && <p>{t('There is a key in the box: it is not saved.')}</p>}
              {text.trim() !== '' && !long && !secret && (
                <>
                  <label>
                    {t('Save what is in the box as')}
                    <input value={name} maxLength={MAX_NAME} onChange={(e) => setName(e.target.value)} />
                  </label>
                  <p>{t('Write {blank} where something changes each time: I will ask you for it.', { blank: `{{${t('customer')}}}` })}</p>
                  <div className="asks-acts">
                    <button type="button" className="btn p" disabled={!written} onClick={save}>
                      {asks && Object.hasOwn(asks, written) ? t('Replace') : t('Save')}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
