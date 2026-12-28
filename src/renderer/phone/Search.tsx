import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { FileFound, FileRead, ForgeId } from '../../preload/api'
import type { PhoneProject, PhoneRepos } from '../../preload/phone'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'
import { Back } from './Back'
import { Failed, useRead } from './Changes'
import { MacContext, whyNot } from './mac'
import { Group } from './Phone'
import { useDraft, useGoing, useStill, useTold } from './screen'

/** PH42: so long after the last key the files are asked for. */
const PAUSE = 300
const NAMES: Record<ForgeId, string> = { github: 'GitHub', gitlab: 'GitLab' }
const ADDRESS = /^(https:\/\/|ssh:\/\/|git@)\S+$/

type Listed<R> = R | { error: string } | null
/** What the Mac gives of that, or why it does not. */
export function useList<R extends object>(op: string, ...args: string[]): { got: Listed<R>; why: string; read: () => void } {
  const t = useT()
  const { got, failed, read } = useRead<R | { error: string }>(op, args)
  const bad = failed ?? (got && 'error' in got ? got : null)
  return { got: bad ? null : got, why: bad ? whyNot(t, bad, t('Your Mac did not answer. Try again.')) : '', read }
}

const Row = ({ name, more, onOpen, children }: { name: string; more: ReactNode; onOpen: () => void; children?: ReactNode }) => (
  <article className="ph-work ph-file">
    <h3>
      <button type="button" className="ph-open" onClick={onOpen}>
        {name}
      </button>
      <small>{more}</small>
    </h3>
    {children}
  </article>
)

/** PH42: projects, repos and files by their name; `path`, the file that is open over them; `under`, whether a sheet is. */
export function Search({ path, under, onFile, onProject }: { path: string | undefined; under: boolean; onFile: (path: string) => void; onProject: () => void }) {
  const t = useT()
  const { ask, lost } = useContext(MacContext)
  const [text, setText] = useTold('search')
  const [, setProject] = useDraft('project')
  const projects = useList<PhoneProject[]>('projects')
  const github = useList<Exclude<PhoneRepos, { error: string }>>('repos', 'github')
  const gitlab = useList<Exclude<PhoneRepos, { error: string }>>('repos', 'gitlab')
  const typed = text.trim()
  const has = (name: string): boolean => name.toLowerCase().includes(typed.toLowerCase())
  const { files, looking, filesWhy, again } = useFiles(typed)
  const [busy, going] = useGoing('open')
  const [asked, setAsked] = useTold('open')
  /** Kept as what was asked: it may be refused when nobody looks. */
  const [refused, setRefused] = useTold('refused')
  /** Who left while it was downloading, reads a file or has a new task over it, is not brought to it. */
  const here = useRef<boolean>(undefined)
  useEffect(() => {
    here.current = !path && !under
    return () => void (here.current = false)
  }, [path, under])

  const choose = (id: string): void => {
    setProject(id)
    onProject()
  }
  const download = async (address: string): Promise<void> => {
    if (busy) return
    setRefused('')
    setAsked(address)
    const r = await going(() => ask<{ id: string } | { error: string }>('open', address))
    const got = 'ok' in r ? r.ok : r
    if (!('id' in got)) return setRefused(whyNot(t, got, t('Your Mac did not answer: it may still be downloading. Press it again to go on.')))
    if (here.current) choose(got.id)
  }
  const how = (address: string): ReactNode =>
    address === asked && (
      <>
        {busy && <p role="status">{t('Downloading it to your Mac…')}</p>}
        {!busy && refused && <p role="alert">{refused}</p>}
      </>
    )

  if (path) return <FileView path={path} />
  const mine = (Array.isArray(projects.got) ? projects.got : []).filter((p) => p.ok && has(p.id))
  const forges = ([['github', github], ['gitlab', gitlab]] as const).map(([id, { got, why, read }]) => ({ id, why, read, reading: !got && !why, off: !!got && 'unconnected' in got, repos: typed && got && 'repos' in got ? got.repos.filter((r) => has(r.name)) : [] }))
  const address = ADDRESS.test(typed) ? typed : ''
  const nothing = typed && projects.got && !address && !mine.length && !files.length && !looking && !filesWhy && forges.every((f) => !f.repos.length && !f.why && !f.reading)
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <input className="ph-search" type="search" autoFocus aria-label={t('Search')} placeholder={t('A project, a repo or a file')} autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" value={text} onChange={(e) => setText(e.target.value)} />
      </header>
      {lost()}
      <Still>
        {address && (
          <Row name={t('Download this repo')} more="" onOpen={() => void download(address)}>
            <p>{address}</p>
            {how(address)}
          </Row>
        )}
        {projects.why && <Failed why={projects.why} onAgain={projects.read} />}
        {mine.length > 0 && (
          <Group name={t('Your projects')}>
            {mine.map((p) => (
              <Row key={p.id} name={p.id} more="" onOpen={() => choose(p.id)} />
            ))}
          </Group>
        )}
        {forges.map(
          ({ id, why, read, repos }) =>
            (why || repos.length > 0) && (
              <Group key={id} name={NAMES[id]}>
                {why && <Failed why={why} onAgain={read} />}
                {repos.map((r) => (
                  <Row key={r.url} name={r.name} more={r.at && ago(t, Date.parse(r.at) / 1000, Date.now())} onOpen={() => void download(r.url)}>
                    {how(r.url)}
                  </Row>
                ))}
              </Group>
            )
        )}
        {(files.length > 0 || filesWhy) && (
          <Group name={t('Files of your Mac')}>
            {filesWhy && <Failed why={filesWhy} onAgain={again} />}
            {files.map((f) => (
              <Row key={f.path} name={f.name} more={ago(t, f.at, Date.now())} onOpen={() => onFile(f.path)}>
                <p className="ph-of">{f.folder}</p>
              </Row>
            ))}
          </Group>
        )}
        {typed && looking && <p className="ph-none">{t('Searching…')}</p>}
        {nothing && <p className="ph-none">{t('Nothing with that name. A repo that is not among your latest is found by its address.')}</p>}
        {forges.every((f) => f.off) && <p className="ph-none">{t('To see your repos here, connect GitHub or GitLab in Atril, on your Mac.')}</p>}
      </Still>
    </div>
  )
}

/** PH23: with the results, not with the search, which stays while a file is read over it. */
function Still({ children }: { children: ReactNode }) {
  const box = useRef<HTMLElement>(null)
  return (
    <main ref={box} onClickCapture={useStill(box)}>
      {children}
    </main>
  )
}

/** PH45: those whose name has it, asked for when the person stops typing. */
function useFiles(name: string): { files: FileFound[]; looking: boolean; filesWhy: string; again: () => void } {
  const t = useT()
  const { ask } = useContext(MacContext)
  const [seen, setSeen] = useState<{ of: string; files: FileFound[]; why: string } | null>(null)
  const [round, setRound] = useState({})
  const wanted = name.length > 1 && !ADDRESS.test(name)
  useEffect(() => {
    if (!wanted) return
    let live = true
    const timer = setTimeout(() => {
      void ask<FileFound[]>('find', name).then((r) => {
        if (live) setSeen('ok' in r ? { of: name, files: r.ok, why: '' } : { of: name, files: [], why: whyNot(t, r, t('Your Mac did not answer. Try again.')) })
      })
    }, PAUSE)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [ask, name, wanted, round, t])
  const now = wanted && seen?.of === name ? seen : null
  return { files: now?.files ?? [], looking: wanted && !now, filesWhy: now?.why ?? '', again: useCallback(() => (setSeen(null), setRound({})), []) }
}

/** PH47. */
function FileView({ path }: { path: string }) {
  const t = useT()
  const { lost } = useContext(MacContext)
  const { got, why, read } = useList<FileRead>('read', path)
  const cut = path.lastIndexOf('/')
  const not = { kind: t('It is neither text nor a picture: open it on your Mac.'), large: t('It is too large to read here: open it on your Mac.'), gone: t('It is not a file that can be read here, or it is not there any more.'), denied: t('Your Mac does not let Atril read it: allow it in System Settings, Privacy & Security, Files and Folders.') }
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{path.slice(cut + 1)}</h1>
          <p>{path.slice(0, cut)}</p>
        </div>
      </header>
      {lost()}
      <main>
        {why ? <Failed why={why} onAgain={read} /> : !got && <p className="ph-none">{t('Reading…')}</p>}
        {got && 'text' in got && <pre className="ph-text">{got.text}</pre>}
        {got && 'picture' in got && <img className="ph-pic" src={got.picture} alt={path.slice(cut + 1)} />}
        {got && 'not' in got && <p className="ph-none">{not[got.not]}</p>}
      </main>
    </div>
  )
}
