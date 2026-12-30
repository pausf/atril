import { useRef, useState, type ReactNode } from 'react'
import type { AddRepoResult, NearFolder, PathProblem, StateProblem } from '../../preload/api'
import { type Failed, fixLabel, Problem, rejection } from '../components/Problem'
import { useT } from '../ui'

const ID_RE = /^[a-z0-9-]+$/

interface Pending {
  path: string
  id: string
  note: string
}

interface Props {
  onAdded: (id: string) => void
  /** S33: repos.json is damaged; the caller shows it. */
  onProblem: (p: StateProblem) => void
  /** W1548: folders to add with one press, those that hold what is typed. */
  near?: NearFolder[]
  /** W1867: the folder picker on top, as what most people want. */
  first?: boolean
  children?: ReactNode
}

/** A repo by its path or the folder picker, with its refusals: Settings and «Open project» (W1458). */
export function AddRepo({ onAdded, onProblem, near = [], first, children }: Props) {
  const t = useT()
  const [pending, setPending] = useState<Pending | null>(null)
  const [error, setError] = useState<string | null>(null)
  // W657: a rejected call and the same call again.
  const [failed, setFailed] = useState<Failed | null>(null)
  // W444–W446: the typed path, the refusal of its last add, and a ticket that dates every send and every edit.
  const [text, setText] = useState('')
  const [pathProblem, setPathProblem] = useState<PathProblem | null>(null)
  const ticket = useRef(0)
  const addFailed = (e: unknown, retry: () => void): void =>
    setFailed({ what: t("I couldn't add the repo."), detail: rejection(e), retry })

  const settle = (r: AddRepoResult, path: string): void => {
    if ('repo' in r) {
      setPending(null)
      setError(null)
      setText('')
      onAdded(r.repo.id)
    } else if ('fix' in r) {
      setPending(null)
      onProblem(r)
    } else if (r.error === 'id-taken') {
      setPending({ path, id: r.suggested, note: t('There is already a repo with that name. Pick another id.') })
    } else if (r.error === 'invalid-id') {
      setError(t('Could not derive a valid id: use only a-z, 0-9 and hyphens.'))
    } else {
      setPending(null)
      setError(t('That folder is not a git repository.'))
    }
  }

  const add = async (): Promise<void> => {
    setPathProblem(null)
    setFailed(null)
    try {
      const r = await window.atril.repos.add()
      if (r) settle(r, r.path)
    } catch (e) {
      addFailed(e, () => void add())
    }
  }

  // W444–W446: the window sends the text as typed; main decides what it is. An answer for text edited since is dropped.
  const addTyped = async (path = text): Promise<void> => {
    const mine = ++ticket.current
    setError(null)
    setPathProblem(null)
    setFailed(null)
    try {
      const r = await window.atril.repos.addPath(path)
      if (mine !== ticket.current) return
      if ('what' in r) return setPathProblem(r)
      settle(r, r.path)
    } catch (e) {
      if (mine === ticket.current) addFailed(e, () => void addTyped(path))
    }
  }

  const idValid = pending !== null && ID_RE.test(pending.id)
  const confirmId = async (): Promise<void> => {
    if (!pending || !idValid) return
    settle(await window.atril.repos.addWithId(pending.path, pending.id), pending.path)
  }

  const q = text.trim().toLowerCase()
  const offered = near.filter((f) => f.path.toLowerCase().includes(q))

  return (
    <>
      {first && (
        <button type="button" className="btn p" onClick={() => void add()}>
          {t('Choose a folder…')}
        </button>
      )}
      {pending && (
        <form
        className="idask"
        onSubmit={(e) => {
          e.preventDefault()
          void confirmId()
        }}
      >
        <label htmlFor="repo-id">{pending.note}</label>
        <div className="idrow">
          <input
            id="repo-id"
            value={pending.id}
            aria-invalid={!idValid}
            onChange={(e) => setPending({ ...pending, id: e.target.value })}
          />
          <button type="submit" className="pill" disabled={!idValid}>
            {t('Use this id')}
          </button>
        </div>
        {!idValid && <div className="bad">{t('Only lowercase letters, numbers and hyphens.')}</div>}
      </form>
      )}
      {error && <div className="bad">{error}</div>}
      {failed && <Problem what={failed.what} cant={t('Your list of repos stays as it was.')} fix={t('Try again')} onFix={failed.retry} detail={failed.detail} />}
      <form
        className="idask"
        onSubmit={(e) => {
          e.preventDefault()
          void addTyped()
        }}
      >
        <label htmlFor="repo-path">{t('Path of a git repo')}</label>
        <div className="idrow">
          <input
            id="repo-path"
            placeholder="~/code/my-repo"
            spellCheck={false}
            value={text}
            onChange={(e) => {
              ticket.current++
              setText(e.target.value)
              setPathProblem(null)
            }}
          />
          <button type="submit" className="pill" disabled={text.trim() === ''}>
            {t('Add this path')}
          </button>
        </div>
      </form>
      {pathProblem && (
        <Problem
          what={pathProblem.what}
          cant={t('Nothing was added.')}
          // With the picker on top, that is the way out.
          fix={pathProblem.fix === 'pick' ? (first ? undefined : t('Choose a folder…')) : fixLabel(t, 'git')}
          onFix={() => (pathProblem.fix === 'pick' ? void add() : void window.atril.installTool('git'))}
          detail={pathProblem.detail}
        />
      )}
      {offered.length > 0 && (
        <ul className="open-list" aria-label={t('Folders beside your projects')}>
          {offered.map((f) => (
            <li key={f.path}>
              <button type="button" onClick={() => void addTyped(f.path)}>
                <span>{f.name}</span>
                <small>{f.path}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!first && (
        <button type="button" className="pill add" onClick={() => void add()}>
          {t('＋ Add repo…')}
        </button>
      )}
      {children}
    </>
  )
}
