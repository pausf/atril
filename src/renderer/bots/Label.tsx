import { useId, useRef, useState, type ReactNode } from 'react'
import type { Bot } from '../../preload/api'
import { faceOf, type FaceColour } from '../../preload/bot-faces'
import { byText, iconFor, iconNames, ICONS, LABEL_MOST, searched, type BotLabel, type OwnLabel } from '../../preload/bot-labels'
import { useT } from '../ui'

export function LabelIcon({ icon, size }: { icon: string; size: number }) {
  return (
    <svg
      className="bot-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      // Static strings of bot-icons.json only; never user input.
      dangerouslySetInnerHTML={{ __html: ICONS.find((i) => i.id === icon)!.draw }}
    />
  )
}

/** BT23: what a bot takes care of, for under its name. */
export function Cares({ bot }: { bot: Pick<Bot, 'id' | 'face' | 'label' | 'icon'> }) {
  if (!bot.label) return null
  return (
    <small className={`bot-cares face-${(bot.face ?? faceOf(bot.id)).colour}`} title={bot.label}>
      <LabelIcon icon={bot.icon!} size={13} />
      <span>{bot.label}</span>
    </small>
  )
}

const IN_SIGHT = 5
/** What the person has chosen; `picked`, the icon by itself, that no label changes. */
export type Chosen = OwnLabel & { picked?: true }

/** BT23: `of`, the text whose words bring their labels first; `note`, beside the name of the field. */
export function Label({ shown, chosen, of, colour, note, onChoose }: { shown: BotLabel; chosen: Chosen; of: string; colour: FaceColour; note?: ReactNode; onChoose: (to: Chosen) => void }) {
  const t = useT()
  const id = useId()
  const opener = useRef<HTMLButtonElement>(null)
  const [typed, setTyped] = useState('')
  const [all, setAll] = useState(false)
  const [picking, setPicking] = useState(false)
  const [search, setSearch] = useState('')
  const names = iconNames(t)
  const order = byText(typed || of)
  /** The icon goes with the label, unless it was picked; none of its own leaves the one there was. */
  const put = (label: string, icon: string | undefined): void => onChoose(chosen.picked || !icon ? { ...chosen, label } : { label, icon })
  const found = picking ? searched(t, search) : []
  return (
    <div className="bot-label">
      <div className="bot-label-name">
        <label htmlFor={id}>{t('What it takes care of')}</label>
        {note}
      </div>
      <div className="bot-label-box">
        <button ref={opener} type="button" className={`face-${colour}`} aria-label={t('Change the icon')} title={t('Change the icon')} aria-expanded={picking} onClick={() => setPicking(!picking)}>
          <LabelIcon icon={shown.icon} size={20} />
        </button>
        <input
          id={id}
          value={shown.label}
          maxLength={LABEL_MOST}
          placeholder={t('Whatever you like')}
          onChange={(e) => {
            setTyped(e.target.value)
            put(e.target.value, iconFor(e.target.value))
          }}
        />
      </div>
      {picking ? (
        <div className="bot-icons">
          <input
            aria-label={t('Search for an icon')}
            placeholder={t('Search among {n} icons', { n: ICONS.length })}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              // It is inside a form: Enter here would send it.
              if (e.key === 'Enter') e.preventDefault()
            }}
          />
          <div role="group" aria-label={t('Icons')}>
            {found.map((icon) => (
              <button
                key={icon}
                type="button"
                aria-label={names[icon]}
                title={names[icon]}
                aria-pressed={icon === shown.icon}
                onClick={() => {
                  onChoose({ ...chosen, icon, picked: true })
                  setPicking(false)
                  opener.current!.focus()
                }}
              >
                <LabelIcon icon={icon} size={20} />
              </button>
            ))}
            {found.length === 0 && <p>{t('Nothing with that name')}</p>}
          </div>
        </div>
      ) : (
        <div className={all ? 'bot-labels all' : 'bot-labels'} role="group" aria-label={t('Labels')}>
          {(all ? order : order.slice(0, IN_SIGHT)).map((icon) => (
            <button key={icon} type="button" aria-pressed={names[icon] === shown.label} onClick={() => put(names[icon]!, icon)}>
              <LabelIcon icon={icon} size={15} />
              {names[icon]}
            </button>
          ))}
          <button type="button" className="more" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? t('See fewer') : t('See the {n}', { n: ICONS.length })}
          </button>
        </div>
      )}
    </div>
  )
}
