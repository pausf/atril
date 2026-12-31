import { useState } from 'react'
import { PALETTES } from '../../preload/themes'
import { HIDES, lookOf, OWN, ownOf, STYLES, WORDS, type Hide, type Own, type OwnChoice, type OwnWord, type Style } from '../../preload/own'
import { useT, useUi, type T } from '../ui'
import { Sample } from './Sample'

type Names<K extends OwnChoice> = Record<(typeof OWN)[K][number], string>
type Group = { title: string; hint?: string; /** W1895: only seen with the dock. */ docked?: true } & ({ choice: OwnChoice; names: Record<string, string> } | { hides: Partial<Record<Hide, string>> } | { word: OwnWord; sample: string })

/** W1895: every group in its part, in the order it is read. */
function partsOf(t: T): { id: string; name: string; groups: Group[] }[] {
  const pick = <K extends OwnChoice>(title: string, choice: K, names: Names<K>, hint?: string): Group => ({ title, choice, names, hint })
  const say = (title: string, word: OwnWord, sample: string, hint?: string): Group => ({ title, word, sample, hint })
  return [
    {
      id: 'look',
      name: t('Look@@own'),
      groups: [
        pick(t('Main colour'), 'accent', { blue: t('Blue'), violet: t('Violet'), orange: t('Orange'), teal: t('Teal'), pink: t('Pink'), graphite: t('Graphite') }),
        pick(t('Letter'), 'font', { system: t("The Mac's"), round: t('Rounded'), serif: t('With serif') }),
        pick(t('Size'), 'size', { normal: t('Normal'), small: t('Small'), large: t('Large') }),
        pick(t("The code's letter"), 'code', { menlo: 'Menlo', courier: 'Courier' }),
        pick(t('Corners'), 'corners', { soft: t('Soft'), round: t('Round'), square: t('Square@@corners') }),
        pick(t('Space'), 'space', { normal: t('Normal'), tight: t('Tight'), airy: t('Airy') }),
        pick(t('Movement'), 'motion', { normal: t('Normal'), calm: t('Still') })
      ]
    },
    {
      id: 'dock',
      name: t('The dock'),
      groups: [
        { title: t('Sections'), hint: t('The ones you take out are still in the search (⌘K).'), hides: { 'sec-batuta': t('Batuta'), 'sec-tasks': t('Tasks'), 'sec-board': t('Board'), 'sec-mr': t('MR'), 'sec-libretto': t('Libretto'), 'sec-qa': t('QA'), 'sec-automations': t('Automations'), 'sec-pods': t('Pods'), 'sec-bots': t('Bots'), 'sec-skills': t('Skills') } },
        pick(t('When Atril opens'), 'opens', { work: t('Work'), batuta: t('Batuta'), tasks: t('Tasks'), board: t('Board'), notices: t('Notices') }),
        { title: t('Who waits for you'), docked: true, hides: { 'top-waits': t('Above, in sight') } },
        { title: t('What you have used'), hides: { 'top-usage': t('In sight') } }
      ]
    },
    {
      id: 'cards',
      name: t('Cards'),
      groups: [
        { title: t('What each work says'), docked: true, hides: { 'card-project': t('Project'), 'card-branch': t('Branch'), 'card-says': t('What it does'), 'card-step': t('Step'), 'card-changes': t('Changes'), 'card-time': t('Time@@card') } },
        { ...pick(t('Order@@works'), 'order', { fixed: t('Always the same'), waiting: t('First who waits for you'), project: t('By project') }), docked: true }
      ]
    },
    {
      id: 'chat',
      name: t('Chat'),
      groups: [
        { ...pick(t('Width'), 'width', { wide: t('Wide'), narrow: t('Narrow') }), docked: true },
        pick(t('Your messages'), 'bubble', { main: t('Of your colour'), green: t('Green'), grey: t('Grey') }),
        pick(t('Commands'), 'commands', { dark: t('Dark'), light: t('Light'), hidden: t('Out of sight') }),
        pick(t('Steps in the chat'), 'steps', { all: t('All@@steps'), matters: t('Only what matters') }),
        pick(t('Send with'), 'send', { command: '⌘↩', enter: '↩' }, t('With ↩ alone, ⇧↩ makes a new line.')),
        say(t('What Claude is called'), 'claude', 'Claude')
      ]
    },
    {
      id: 'tone',
      name: t('How it speaks to you'),
      groups: [
        pick(t('Tone'), 'tone', { usual: t('Its own'), direct: t('Direct'), close: t('Close@@tone'), teacher: t('Teacher'), funny: t('With humour') }, t('It is told to Claude when a work starts. What it has already written is never changed.')),
        say(t('What it calls you'), 'you', t('Your name')),
        say(t('In your own words'), 'rules', t('For example: explain things to me as if I were new'))
      ]
    },
    {
      id: 'words',
      name: t('Your phrases'),
      groups: [say(t('While it works'), 'working', t('Working')), say(t('When it needs you'), 'waits', t('Needs you')), say(t('When it finishes'), 'done', t('To review@@work'))]
    }
  ]
}

const READY = (t: T): { name: string; style: Style }[] => [
  { name: t('Calm'), style: { theme: 'light', palette: 'original', own: { accent: 'teal', corners: 'round', space: 'airy', motion: 'calm', bubble: 'grey' } } },
  { name: t('Night'), style: { theme: 'dark', palette: 'original', own: { accent: 'violet', corners: 'round' } } },
  { name: t('Minimal'), style: { theme: 'light', palette: 'original', own: { accent: 'graphite', corners: 'square', space: 'tight', commands: 'hidden', bubble: 'grey', hide: ['card-step', 'card-says', 'card-time', 'top-usage'] } } }
]

export function Personal() {
  const t = useT()
  const { own, setOwn } = useUi()
  const parts = partsOf(t)
  const [at, setAt] = useState(parts[0]!.id)
  const part = parts.find((p) => p.id === at)
  const set = (to: Own): void => setOwn({ ...own, ...to })
  return (
    <section className="scard own" aria-labelledby="own-h">
      <h3 id="own-h">{t('To your taste')}</h3>
      <div className="own-body">
        <div>
          <div className="own-parts" role="group" aria-label={t('Parts')}>
            {[...parts, { id: 'styles', name: t('Your styles') }].map((p) => (
              <button key={p.id} type="button" className="btn" aria-pressed={at === p.id} onClick={() => setAt(p.id)}>
                {p.name}
              </button>
            ))}
          </div>
          {part ? part.groups.map((g) => <Choose key={g.title} group={g} own={own} set={set} />) : <Styles />}
        </div>
        <Sample />
      </div>
    </section>
  )
}

function Choose({ group: g, own, set }: { group: Group; own: Own; set: (to: Own) => void }) {
  const t = useT()
  const { ui } = useUi()
  const [typed, setTyped] = useState<string | null>(null)
  if ('word' in g) {
    const props = {
      'aria-label': g.title,
      maxLength: WORDS[g.word],
      placeholder: g.sample,
      value: typed ?? own[g.word] ?? '',
      onChange: (e: { target: { value: string } }) => (setTyped(e.target.value), set({ [g.word]: e.target.value.trim() || undefined })),
      onBlur: () => setTyped(null)
    }
    return (
      <div className="own-group">
        <h4>{g.title}</h4>
        {g.word === 'rules' ? <textarea rows={3} {...props} /> : <input type="text" {...props} />}
      </div>
    )
  }
  const hidden = own.hide ?? []
  return (
    <div className="own-group">
      <h4>{g.title}</h4>
      {g.hint && <p className="hint2">{g.hint}</p>}
      {g.docked && ui?.look !== 'dock' && <p className="hint2">{t('Seen when Atril looks like the Dock (Appearance).')}</p>}
      <div className="own-picks" role="group" aria-label={g.title}>
        {'choice' in g
          ? OWN[g.choice].map((v, i) => (
              <button key={v} type="button" className="btn" data-swatch={g.choice === 'accent' ? v : undefined} aria-pressed={(own[g.choice] ?? OWN[g.choice][0]) === v} onClick={() => set({ [g.choice]: i === 0 ? undefined : v })}>
                {g.names[v]}
              </button>
            ))
          : HIDES.filter((h) => g.hides[h] !== undefined && (h !== 'sec-libretto' || ui?.look !== 'dock')).map((h) => (
              <button key={h} type="button" className="btn" aria-pressed={!hidden.includes(h)} onClick={() => set({ hide: hidden.includes(h) ? hidden.filter((x) => x !== h) : [...hidden, h] })}>
                {g.hides[h]}
              </button>
            ))}
      </div>
    </div>
  )
}

/** W1899 */
function Styles() {
  const t = useT()
  const { ui, own, wear, setStyles } = useUi()
  const [name, setName] = useState('')
  const [said, setSaid] = useState('')
  const styles = ui?.styles ?? {}
  const now: Style = { theme: ui?.theme, palette: ui?.palette, own: ownOf(lookOf(own)) ?? {} }
  const same = (s: Style): boolean => JSON.stringify(ownOf(s.own)) === JSON.stringify(ownOf(now.own)) && s.theme === now.theme && s.palette === now.palette
  const row = (label: string, style: Style) => (
    <button key={label} type="button" className="btn" aria-pressed={same(style)} onClick={() => wear(style)}>
      {label}
    </button>
  )
  const bring = async (): Promise<void> => {
    try {
      const { theme, palette, own: theirs } = JSON.parse(await navigator.clipboard.readText()) as Style
      const clean = ownOf(theirs)
      if (!clean && Object.keys(theirs).length > 0) throw new Error('none')
      wear({ theme: (['light', 'dark', 'auto'] as const).find((x) => x === theme), palette: PALETTES.find((p) => p === palette), own: clean ?? {} })
      setSaid(t('Here it is. If you like it, save it with a name.'))
    } catch {
      setSaid(t('What you copied is not a style of Atril.'))
    }
  }
  return (
    <>
      <div className="own-group">
        <h4>{t('Start from one')}</h4>
        <div className="own-picks" role="group" aria-label={t('Start from one')}>
          {row(t('As it comes'), { theme: 'auto', palette: 'original', own: {} })}
          {READY(t).map((r) => row(r.name, r.style))}
        </div>
      </div>
      <div className="own-group">
        <h4>{t('Yours@@styles')}</h4>
        <div className="own-picks" role="group" aria-label={t('Yours@@styles')}>
          {Object.entries(styles).map(([n, s]) => (
            <span key={n} className="own-mine">
              {row(n, s)}
              <button type="button" className="ibtn" aria-label={t('Remove {name}', { name: n })} onClick={() => setStyles(Object.fromEntries(Object.entries(styles).filter(([k]) => k !== n)))}>
                ×
              </button>
            </span>
          ))}
        </div>
        <form
          className="own-picks"
          onSubmit={(e) => {
            e.preventDefault()
            const as = name.trim()
            if (as === '') return
            if (!(as in styles) && Object.keys(styles).length >= STYLES) return setSaid(t('There is room for {n}: remove one first.', { n: STYLES }))
            setStyles({ ...styles, [as]: now })
            setName('')
            setSaid(t('Saved as “{name}”.', { name: as }))
          }}
        >
          <input type="text" aria-label={t('Name of the style')} placeholder={t('Name of the style')} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          <button type="submit" className="btn">{t('Save this one')}</button>
        </form>
      </div>
      <div className="own-group">
        <h4>{t('Share')}</h4>
        <div className="own-picks">
          <button
            type="button"
            className="btn"
            onClick={() => void navigator.clipboard.writeText(JSON.stringify(now)).then(() => setSaid(t('Copied: paste it to whoever you want.')), () => setSaid(t('It could not be copied.')))}
          >
            {t('Copy my style')}
          </button>
          <button type="button" className="btn" onClick={() => void bring()}>{t('Bring the one I copied')}</button>
        </div>
      </div>
      <p className="hint2" role="status">{said}</p>
    </>
  )
}
