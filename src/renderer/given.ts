import { byWork } from './byWork'
import type { T } from './ui'

const MOST = 20

/** W1605: a file that goes with the message. */
export interface Item {
  id: number
  name: string
  /** Where the agent will find it; missing while main keeps the picture. */
  path?: string
  /** A picture, to be seen. */
  src?: string
}
/** W1609: what a work's message box holds. */
export interface Draft {
  text: string
  files: Item[]
  busy: boolean
  /** `answer`: it was one to a question, and means nothing for the next. */
  problem: { error: string; fix?: 'reopen'; answer: boolean } | null
  /** What was not taken, and why. */
  note: string
  /** W1893: what the person has said in this conversation, the last one last. */
  said: string[]
}
export const { get: draftOf, change: setDraft, use: useDraft } = byWork<Draft>({ text: '', files: [], busy: false, problem: null, note: '', said: [] })

const tooMany = (t: T): string => t('A message takes {n} files: the rest were left out.', { n: MOST })

let last = 0
const drop = (work: string, id: number): Item[] => draftOf(work).files.filter((f) => f.id !== id)
export const takeOut = (work: string, id: number): void => setDraft(work, { files: drop(work, id), note: '' })

/** W1605, W1606: a picture is kept by main, for the agent to open; any other file is where it is. */
export function take(work: string, given: File[], t: T): void {
  const room = MOST - draftOf(work).files.length
  const not: string[] = []
  const taken: Item[] = []
  for (const file of given.slice(0, room)) {
    const id = ++last
    if (['image/png', 'image/jpeg', 'image/gif', 'image/webp'].includes(file.type)) {
      taken.push({ id, name: file.name })
      void keep(work, id, file, t)
      continue
    }
    const path = window.atril.chat.pathOf(file)
    if (path && !/[\r\n]/.test(path)) taken.push({ id, name: file.name, path })
    else not.push(file.name)
  }
  const notes = [not.length > 0 && t('Could not take: {names}', { names: not.join(', ') }), given.length > room && tooMany(t)]
  setDraft(work, { files: [...draftOf(work).files, ...taken], note: notes.filter(Boolean).join('. ') })
}

/** W1932: what was drawn, in the place of the photo; one that cannot be kept gives it back. */
export function redraw(work: string, was: Item, drawn: Blob, t: T): Promise<void> {
  setDraft(work, { files: draftOf(work).files.map((f) => (f.id === was.id ? { id: f.id, name: f.name } : f)), note: '' })
  return keep(work, was.id, new File([drawn], was.name, { type: 'image/png' }), t, was)
}

async function keep(work: string, id: number, file: File, t: T, was?: Item): Promise<void> {
  const put = (more: Partial<Item>): void => setDraft(work, { files: draftOf(work).files.map((f) => (f.id === id ? { ...f, ...more } : f)) })
  const why = { gone: t('that work no longer exists'), kind: t('it is not a picture Atril can read'), big: t('it is over 25 MB'), disk: t('the disk did not let Atril keep it') }
  const r = new FileReader()
  const back = (note: string): void => {
    r.onload = null
    setDraft(work, { files: was ? draftOf(work).files.map((f) => (f.id === id ? was : f)) : drop(work, id), note })
  }
  try {
    r.onload = () => put({ src: r.result as string })
    r.readAsDataURL(file)
    const kept = await window.atril.chat.give(work, new Uint8Array(await file.arrayBuffer()))
    if ('path' in kept) return put({ path: kept.path })
    back(t('Could not take {name}: {why}', { name: file.name, why: why[kept.refused] }))
  } catch {
    back(t('Could not take: {names}', { names: file.name }))
  }
}

/** W1617, W1618: `words` after what the box holds, and the files of a message already sent. */
export function addWords(work: string, words: string, paths: string[], t: T): void {
  const { text, files } = draftOf(work)
  const was = text.trimEnd()
  const more = paths.slice(0, MOST - files.length).map((path): Item => ({ id: ++last, name: path.slice(path.lastIndexOf('/') + 1), path }))
  setDraft(work, { text: was ? `${was}\n\n${words}` : words, files: [...files, ...more], note: more.length < paths.length ? tooMany(t) : '' })
  for (const { id, path } of more)
    void window.atril.chat.media(work, path!).then(
      (m) => m && 'src' in m && m.kind === 'image' && setDraft(work, { files: draftOf(work).files.map((f) => (f.id === id ? { ...f, src: m.src } : f)) }),
      () => undefined
    )
}

/** W1608: the words, and where each file is. */
export const messageOf = (text: string, files: Item[], folder: string | undefined, t: T): string =>
  files.length === 0 ? text.trim() : `${text.trim() || t('Look at this:')}\n\n${files.map((f) => `- ${folder && f.path!.startsWith(`${folder}/`) ? `.${f.path!.slice(folder.length)}` : f.path!}`).join('\n')}`
