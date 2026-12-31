import { useEffect, useState, type KeyboardEvent, type RefObject } from 'react'
import type { SkillItem, SkillUse, UiState, WorkspaceView } from '../../preload/api'
import type { SkillPlace } from '../../preload/skill-steps'
import { useFlows } from '../agents'
import { Icon } from '../components/Icon'
import { nameOf } from '../projects'
import { useT } from '../ui'
import { FactoryList, type Group } from './FactoryList'
import { fullName, hasSwitch, stateLabel } from './SkillRow'
import { StepPick } from './StepPick'
import { placeOf, STAGES, steps } from './steps'

const HELPERS = 4
const WORKS = 2

/** W1923: undefined until it is read. */
export type Kept = Required<Pick<UiState, 'skillSteps' | 'skillsSeen'>>

interface Props {
  items: SkillItem[]
  useOf: (i: SkillItem) => SkillUse | null | undefined
  /** The one the items are of. */
  repo: string | undefined
  kept: Kept | undefined
  onSeen: (seen: Record<string, string[]>) => void
  onStep: (i: SkillItem, place: SkillPlace | null) => void
  /** The one whose detail is open. */
  open: SkillItem | null
  onOpen: (i: SkillItem, el: HTMLButtonElement) => void
  busy: boolean
  onSwitch: (i: SkillItem) => void
  onPlugin: (plugin: string, enabled: boolean, file?: string) => void
  search: RefObject<HTMLInputElement | null>
  list: RefObject<HTMLDivElement | null>
  /** K43 */
  onArrows: (e: KeyboardEvent<HTMLElement>) => void
  /** K57: neither merged nor stopped. */
  works: WorkspaceView[]
  onWork: (id: string) => void
}

/** K56: those on, then those that only the person calls, then those off. */
const rank = (i: SkillItem): number => (i.state === 'off' ? 2 : i.state === 'user-invocable-only' ? 1 : 0)

function Helpers({ group, fresh, open, busy, onOpen, onSwitch, onMore }: Pick<Props, 'open' | 'busy' | 'onOpen' | 'onSwitch'> & { group: Group; fresh: ReadonlySet<string>; onMore: () => void }) {
  const t = useT()
  const { helpers, label, id } = group
  const more = helpers.length - HELPERS
  if (helpers.length === 0) return null
  return (
    <ul className="fc-help" aria-label={id === 'all' ? label : t('What helps in «{step}»', { step: label })}>
      {helpers.slice(0, HELPERS).map((i) => {
        const turns = hasSwitch(i) && i.lockedBy === undefined
        return (
          <li key={i.path}>
            <button
              type="button"
              className={[i.state === 'off' ? 'out' : '', fresh.has(fullName(i)) ? 'new' : ''].join(' ').trim() || undefined}
              title={i.description}
              aria-pressed={turns ? i.state !== 'off' : undefined}
              aria-current={open?.path === i.path || undefined}
              aria-disabled={(turns && busy) || undefined}
              onClick={(e) => (turns ? !busy && onSwitch(i) : onOpen(i, e.currentTarget))}
            >
              <i aria-hidden="true">{i.name[0]!.toUpperCase()}</i>
              <span>
                {i.name} {i.state !== 'on' && <small>{stateLabel(t, i.state)}</small>} {fresh.has(fullName(i)) && <small>{t('New@@skill')}</small>}
              </span>
            </button>
          </li>
        )
      })}
      {more > 0 && (
        <li>
          <button type="button" className="more" onClick={onMore}>
            {t('and {n} more', { n: more })}
          </button>
        </li>
      )}
    </ul>
  )
}

/** K55: the path of a task, in pieces with what helps plugged in, and the list of it all. */
export function Factory({ items, repo, kept, onSeen, onStep, useOf, works, onWork, search, list, onArrows, onPlugin, ...rest }: Props) {
  const t = useT()
  const flows = useFlows(works.map((w) => w.id))
  const [only, setOnly] = useState<SkillPlace>()
  /** K56: what each one was when it was first drawn, so that one turned off does not move. */
  const [first] = useState(() => new Map<string, number>())
  /** K60: those not seen before, by their full name, for as long as the factory is in sight. */
  const [fresh, setFresh] = useState<ReadonlySet<string>>(new Set())
  const rankOf = (i: SkillItem): number => first.get(i.path) ?? (first.set(i.path, rank(i)), rank(i))
  const uses = (i: SkillItem): number => useOf(i)?.days.reduce((a, n) => a + n, 0) ?? 0
  const path = steps(t)
  const good = items
    .filter((i) => !i.broken && !i.shadowedBy && i.enabled !== false)
    .sort((a, b) => Number(fresh.has(fullName(b))) - Number(fresh.has(fullName(a))) || rankOf(a) - rankOf(b) || uses(b) - uses(a) || a.name.localeCompare(b.name))
  const whereIs = (i: SkillItem): SkillPlace => (i.origin === 'atril' ? (path.find(([id]) => id === i.name)?.[0] ?? 'all') : placeOf(i, kept?.skillSteps[fullName(i)]))
  const inPlace = (id: SkillPlace): SkillItem[] => good.filter((i) => whereIs(i) === id && (i.origin !== 'atril' || id === 'all'))
  const groups = [
    ...path.map(([id, label, icon]): Group => ({ id, label, icon, own: good.find((i) => i.origin === 'atril' && i.kind === 'skill' && i.name === id), helpers: inPlace(id) })),
    { id: 'all', label: t('In every step'), icon: 'skills', helpers: inPlace('all') } satisfies Group
  ]
  const all = groups.at(-1)!
  useEffect(() => {
    if (!kept) return
    const seen: Record<string, string[]> = {}
    const come: string[] = []
    for (const of of ['*', ...(repo ? [repo] : [])]) {
      const was = kept.skillsSeen[of]
      const not = groups.flatMap((g) => g.helpers).filter((i) => (i.origin === 'project') === (of !== '*') && !was?.includes(fullName(i)))
      // A plugin may be on only in this repo: the first time it is shown, it was there.
      if (was) come.push(...not.filter((i) => i.origin !== 'plugin' || !repo || kept.skillsSeen[repo]).map(fullName))
      if (!was || not.length > 0) seen[of] = [...(was ?? []), ...not.map(fullName)]
    }
    if (come.length > 0) setFresh((f) => new Set([...f, ...come]))
    if (Object.keys(seen).length > 0) onSeen(seen)
  }, [items, kept])
  const news = groups.flatMap((g) => g.helpers).filter((i) => fresh.has(fullName(i)))
  const sift = (id: SkillPlace): void => setOnly((was) => (was === id ? undefined : id))
  return (
    <div role="tabpanel" id="sk-plan" className="fc" aria-label={t('Factory')}>
      <p className="lead">{t('The path of each task, from the idea to the MR. Turn a skill on or off and you will see it here.')}</p>
      {news.length > 0 && (
        <p className="fc-new" role="status">
          {news.length > 1 ? (
            t('{n} new skills, each in its step.', { n: news.length })
          ) : (
            <>
              <b>{fullName(news[0]!)}</b> {t('helps in')} <StepPick item={news[0]!} chosen={kept?.skillSteps[fullName(news[0]!)]} label={t('Step of {name}', { name: fullName(news[0]!) })} onPick={(p) => onStep(news[0]!, p)} />
            </>
          )}
        </p>
      )}
      <div className="fc-two">
        <div>
          <ol aria-label={t('The steps of a task')}>
            {groups.slice(0, -1).map((g, n) => {
              const here = works.filter((w) => STAGES[flows[w.id]?.stage ?? 'no-libretto'] === g.id)
              return (
                <li key={g.id} className={[g.own ? '' : 'gone', here.length > 0 ? 'busy' : ''].join(' ').trim() || undefined}>
                  <button type="button" className="fc-step" aria-pressed={only === g.id} onClick={() => sift(g.id)}>
                    <span className="fc-i">
                      <Icon name={g.icon} size={26} />
                    </span>
                    <b>{g.label}</b>
                    {!g.own && <small>{t('It is missing: it is stepped over')}</small>}
                  </button>
                  <span className="fc-n" aria-hidden="true">
                    {n + 1}
                  </span>
                  {here.length > 0 && (
                    <ul className="fc-works" aria-label={t('Works in this step')}>
                      {here.slice(0, WORKS).map((w) => (
                        <li key={w.id}>
                          <button type="button" title={nameOf(w)} onClick={() => onWork(w.id)}>
                            {nameOf(w)}
                          </button>
                        </li>
                      ))}
                      {here.length > WORKS && <li>{t('and {n} more', { n: here.length - WORKS })}</li>}
                    </ul>
                  )}
                  {g.id === 'review-spec' && <span className="fc-yes">{t('Your yes')}</span>}
                  <Helpers group={g} fresh={fresh} {...rest} onMore={() => setOnly(g.id)} />
                </li>
              )
            })}
          </ol>
          {all.helpers.length > 0 && (
            <section className="fc-all">
              <button type="button" className="fc-step" aria-pressed={only === 'all'} onClick={() => sift('all')}>
                <b>{all.label}</b>
              </button>
              <Helpers group={all} fresh={fresh} {...rest} onMore={() => setOnly('all')} />
            </section>
          )}
        </div>
        <FactoryList groups={groups} items={items} only={only} fresh={fresh} onAll={() => setOnly(undefined)} search={search} list={list} onArrows={onArrows} onPlugin={onPlugin} {...rest} />
      </div>
    </div>
  )
}
