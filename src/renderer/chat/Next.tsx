import { flushSync } from 'react-dom'
import type { ChatMessage } from '../../preload/api'
import { composerId } from '../components/AgentCard'
import { setDraft, useDraft } from '../given'
import { useT } from '../ui'
import { nextOf } from './turns'

/** W1651, W1652: written in the message box by a press, and never sent by it. */
export function Next({ work, messages }: { work: string; messages: ChatMessage[] }) {
  const t = useT()
  const { text, files } = useDraft(work)
  const next = nextOf(messages)
  if (next.length === 0 || text.trim() || files.length > 0) return null
  const words = { yes: t('Yes, go ahead'), fix: t('Fix what failed'), test: t('Run the tests'), explain: t('Explain what you have changed') }
  const write = (said: string): void => {
    flushSync(() => setDraft(work, { text: said }))
    const box = document.getElementById(composerId(work)) as HTMLTextAreaElement
    box.focus()
    box.setSelectionRange(said.length, said.length)
  }
  return (
    <div className="ch-next" role="group" aria-label={t('Quick answers')}>
      {next.map((n) => (
        <button type="button" key={n} onClick={() => write(words[n])}>
          {words[n]}
        </button>
      ))}
    </div>
  )
}
