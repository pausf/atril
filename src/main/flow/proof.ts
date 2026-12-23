import type { ForgeId, ProofVideo, QaMr } from '../../preload/api'
import type { MrRef, MrState, Problem } from '../forge/qa-hosting'
import { t } from '../lang'

const HEADING = /^(#{1,6})[ \t]+(.*)$/
const BOLD = /^\s*\*\*(Demo|Evidence):?\*\*\s*$/i
const PROOF = /\b(Demo|Evidence)\b/i
const VIDEO = /\.(gif|mp4|mov|webm)$/i
const ASSETS = 'https://github.com/user-attachments/assets/'

const isVideo = (target: string): boolean => target.startsWith(ASSETS) || VIDEO.test(target.split(/[?#]/)[0]!)

/** The «Evidence» (Libretto v0.49.0 on) and «Demo» sections' text: a heading's runs to one of its level or higher, a bold line's to any heading. */
function proofSections(description: string): string[] {
  const out: string[] = []
  let open: { level: number; lines: string[] } | null = null
  for (const line of description.split(/\r?\n/)) {
    const h = HEADING.exec(line)
    if (open && h && h[1]!.length <= open.level) {
      out.push(open.lines.join('\n'))
      open = null
    }
    if (h && PROOF.test(h[2]!)) open = { level: h[1]!.length, lines: [] }
    else if (BOLD.test(line)) {
      if (open) out.push(open.lines.join('\n'))
      open = { level: 6, lines: [] }
    } else open?.lines.push(line)
  }
  if (open) out.push(open.lines.join('\n'))
  return out
}

/** W1130: a link, image, `src`/`href` or bare URL to a gif/mp4/mov/webm (or a GitHub video upload) under one of those headings. */
export function hasProofVideo(description: string | null): boolean {
  if (!description) return false
  return proofSections(description).some((text) => {
    const targets = [...text.matchAll(/\]\(([^)\s]+)/g), ...text.matchAll(/(?:src|href)=["']([^"']+)["']/g), ...text.matchAll(/(https?:\/\/[^\s)<>"']+)/g)].map((m) => m[1]!)
    return targets.some(isVideo)
  })
}

interface Deps {
  mrFor: (id: string, fresh: boolean) => Promise<QaMr>
  target: (url: string) => MrRef | undefined
  readMr: (mr: MrRef) => Promise<MrState | Problem>
}

/** W1131: whether a work's open MR carries a proof video in its description. */
export function createProofCheck({ mrFor, target, readMr }: Deps) {
  return {
    async proof(id: string, fresh: boolean): Promise<ProofVideo> {
      try {
        const mr = await mrFor(id, fresh)
        const ref = mr && target(mr.url)
        if (!mr || !ref) return null
        const state = await readMr(ref)
        if ('error' in state) return { ...state, detail: state.detail ?? '' }
        return { url: mr.url, forge: ref.forge as ForgeId, video: hasProofVideo(state.description) }
      } catch (err) {
        return { error: t('Could not check whether the MR has a proof video.'), detail: err instanceof Error ? err.message : String(err) }
      }
    }
  }
}
