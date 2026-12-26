import type { MrPageFile } from '../../preload/api'
import { useT } from '../ui'

/** M80: what the change touches, how much, what is left to settle and what is already seen. */
export function FileList({ files, open, seen, onGo }: { files: MrPageFile[]; open: (f: MrPageFile) => number; seen: (f: MrPageFile) => boolean; onGo: (f: MrPageFile) => void }) {
  const t = useT()
  const readable = files.filter((f) => f.lines.length > 0)
  return (
    <nav className="mr-files" aria-label={t('Files')}>
      <p>{t('{n} of {m} seen', { n: readable.filter(seen).length, m: readable.length })}</p>
      {files.map((f) => (
        <button key={f.path} type="button" className={seen(f) ? 'seen' : ''} onClick={() => onGo(f)}>
          <span>{f.path}</span>
          {open(f) > 0 && <small>{t('{n} unresolved', { n: open(f) })}</small>}
          <small>{`+${f.added} −${f.removed}`}</small>
        </button>
      ))}
    </nav>
  )
}
