import { asideOf, MAX_ASIDE } from '../../preload/aside'
import { byWork } from '../byWork'
import { composerId } from '../components/AgentCard'
import { draftOf, useDraft } from '../given'
import { useT, type T } from '../ui'
import { Markdown } from './Markdown'
import { writeInBox } from './Next'

/** W1945: one by work, there on coming back to it. `n` tells the one that is shown from one that was closed. */
interface Aside {
  n: number
  question: string
  answer?: string | undefined
  error?: string | undefined
}
const { get, change, use } = byWork<{ aside: Aside | null }>({ aside: null })
let last = 0

const waits = (a: Aside | null): boolean => a !== null && a.answer === undefined && a.error === undefined

function ask(work: string, question: string, t: T): void {
  const n = ++last
  change(work, { aside: { n, question } })
  void window.atril.chat
    .aside(work, question)
    .catch(() => ({ error: t('Atril could not do it. Try again.') }))
    .then((r) => {
      if (get(work).aside?.n === n) change(work, { aside: { n, question, ...r } })
    })
}

/** W1944: what is written in the box, asked apart when it is for that: what it says is why it was not, '' when it was; undefined, it is for the agent. */
export function askedApart(work: string, text: string, t: T): string | undefined {
  const question = asideOf(text)
  if (question === undefined) return undefined
  if (!question) return t('Write the question after it.')
  if (question.length > MAX_ASIDE) return t('A question apart has from 1 to {n} characters.', { n: MAX_ASIDE })
  if (draftOf(work).files.length > 0) return t('A question apart takes no files.')
  if (waits(get(work).aside)) return t('The question apart from before has no answer yet.')
  ask(work, question, t)
  return ''
}

/** `takes`: the box takes a message. */
export function AsideCard({ work, takes }: { work: string; takes: boolean }) {
  const t = useT()
  const { aside } = use(work)
  const { text, files } = useDraft(work)
  if (!aside) return null
  const { question, answer, error } = aside
  /** What was pressed goes away. */
  const toBox = (): void => document.getElementById(composerId(work))!.focus()
  const close = (): void => {
    change(work, { aside: null })
    toBox()
  }
  return (
    <section className="ch-aside" aria-label={t('Question apart')}>
      <header>
        <b>{t('Question apart')}</b>
        <small>{t('It is not in this conversation, and Claude knows only the last of it.')}</small>
        {answer !== undefined && takes && !text.trim() && files.length === 0 && (
          <button
            type="button"
            className="btn"
            onClick={() => {
              close()
              writeInBox(work, `${question}\n\n${answer}`)
            }}
          >
            {t('Take it to the message')}
          </button>
        )}
        <button type="button" className="btn" onClick={close}>
          {t('Close')}
        </button>
      </header>
      <p>{question}</p>
      <div role="status">
        {waits(aside) && <small>{t('Claude is answering…')}</small>}
        {answer !== undefined && <Markdown text={answer} plain />}
        {error !== undefined && (
          <>
            {error}{' '}
            <button type="button" className="btn" onClick={() => {
                ask(work, question, t)
                toBox()
              }}>
              {t('Try again')}
            </button>
          </>
        )}
      </div>
    </section>
  )
}
