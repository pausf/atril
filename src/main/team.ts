import type { TeamMember } from '../preload/api'
import { spentTokens } from './cost'
import { toolArg } from './subagent-log'

const MAX_ASK = 2000
const MAX_ARG = 80
/** Read before the folder is taken out: cut first, a long path would lose the name of its file. */
const MAX_LINE = 1000
const MAX_STEPS = 200

type Obj = Record<string, unknown>
const obj = (v: unknown): Obj => (v ?? {}) as Obj

/** W1522: a subagent's transcript told in five fields; the format is internal, so each one is checked by type. */
export function memberOf(id: string, text: string, folder: string): TeamMember {
  let ask = ''
  let said = ''
  let model: string | null = null
  const steps = new Map<string, TeamMember['steps'][number]>()
  for (const raw of text.split('\n')) {
    let line: Obj
    try {
      line = obj(JSON.parse(raw))
    } catch {
      continue
    }
    const message = obj(line['message'])
    const byAgent = line['type'] === 'assistant'
    if (typeof message['model'] === 'string') model = message['model']
    // One text alone, or a list of blocks.
    for (const c of [message['content']].flat()) {
      const b = typeof c === 'string' ? { type: 'text', text: c } : obj(c)
      if (b['type'] === 'text' && typeof b['text'] === 'string' && b['text'].trim()) {
        if (byAgent) said = b['text']
        else ask ||= b['text'].slice(0, MAX_ASK)
      } else if (b['type'] === 'tool_use') steps.set(String(b['id']), { name: String(b['name']), arg: (toolArg(b['input'], MAX_LINE) ?? '').replaceAll(`${folder}/`, '').slice(0, MAX_ARG), failed: false })
      else if (b['is_error'] === true) {
        const step = steps.get(String(b['tool_use_id']))
        if (step) step.failed = true
      }
    }
  }
  return { id, ask, steps: [...steps.values()].slice(-MAX_STEPS), said, tokens: spentTokens(text), model }
}
