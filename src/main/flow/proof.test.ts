import { describe, expect, it, vi } from 'vitest'
import { setLang } from '../lang'
import { createProofCheck, hasProofVideo } from './proof'

const URL_ = 'https://github.com/acme/shop-web/pull/41'
const REF = { forge: 'github' as const, ref: '/repos/acme/shop-web/pulls/41' }

describe('demo video', () => {
  it('a demo section with a video link is proof', () => {
    const yes = (d: string): void => expect(hasProofVideo(d), d).toBe(true)
    const no = (d: string | null): void => expect(hasProofVideo(d), String(d)).toBe(false)
    // Heading levels, any case, the word with punctuation around it.
    yes('Intro\n\n## Demo\n\n![demo](https://x.test/a/proof.gif)')
    yes('# demo\n[video](https://x.test/p.MP4)')
    yes('###### 🎬 Demo-video\n[v](https://x.test/p.webm)')
    yes('## Demo:\n<video src="https://x.test/p.mov"></video>')
    yes("## Demo\n<a href='https://x.test/p.mp4'>v</a>")
    // A bare URL, a query or fragment after the extension, GitLab's relative upload, GitHub's drag-and-drop.
    yes('## Demo\nhttps://x.test/p.mp4')
    yes('## Demo\n![d](https://github.com/acme/shop-web/blob/x/qa/p.gif?raw=true)')
    yes('## Demo\n[v](https://x.test/p.mp4#t=2)')
    yes('## Demo\n![d](/uploads/abc123/p.gif)')
    yes('## Demo\nhttps://github.com/user-attachments/assets/0f1e2d3c-aaaa-bbbb-cccc-1234567890ab')
    // The bold form, with spaces and a colon; closed by any heading.
    yes('**Demo**\n![d](p.gif)')
    yes('  **Demo:**  \n![d](p.gif)')
    no('**Demo**\n# Notes\n![d](p.gif)')
    // A lower heading does not close it; the same or a higher one does.
    yes('## Demo\n### Notes\n![d](p.gif)')
    no('## Demo\n## Notes\n![d](p.gif)')
    no('### Demo\n# Notes\n![d](p.gif)')
    // A second Demo section is searched too.
    yes('## Demo\nnothing yet\n## Other\n## Demo\n![d](p.gif)')
    // The section's lines stay apart, whatever closes it: a bare URL ends where its line does.
    yes('## Demo\nhttp://x.test/p.mp4\nthe app\n## Notes')
    yes('## Demo\nhttps://x.test/p.mp4\nthe app\n**Demo**\nsoon')
    yes('## Demo\nhttps://x.test/p.mp4\nthe app')
    // An attribute alone, with no URL a bare match would find.
    yes('## Demo\n<video src="/uploads/abc/p.mp4"></video>')
    // Not a Demo section, or no video in it.
    no(null)
    no('')
    no('![d](p.gif)\n\n## Demo\nsoon')
    no('## Demos\n![d](p.gif)')
    no('## Demo_1\n![d](p.gif)')
    no('## demonstration\n![d](p.gif)')
    no('#Demo\n![d](p.gif)')
    no('## Demo\n![d](https://x.test/p.png)')
    no('## Demo\nsee proof.mp4 in the folder')
    no('Demo\n====\n![d](p.gif)')
  })

  it('an evidence section with a video link is proof', () => {
    const yes = (d: string): void => expect(hasProofVideo(d), d).toBe(true)
    const no = (d: string): void => expect(hasProofVideo(d), d).toBe(false)
    // As create-pull-request writes it: a list, the video inside an item.
    yes('## Evidence\n\n1. **Functional video** (W1): the app.\n   ![f.gif](https://x.test/f.gif?raw=true) · [f.mp4](https://x.test/f.mp4)\n2. Tests green\n\n## Why\n')
    yes('# 🎬 evidence:\n![d](p.gif)')
    yes('**Evidence**\n![d](p.gif)')
    yes('  **evidence:**  \n![d](p.gif)')
    // Two sections: either one's video counts.
    yes('## Evidence\n- tests\n## Demo\n![d](p.gif)')
    no('## Evidence\n- tests\n- lint\n- types\n- ![d](p.png)')
    no('## Evidence\n- tests\n## Why\n![d](p.gif)')
    no('## Evidences\n![d](p.gif)')
    no('**Evidence** of it\n![d](p.gif)')
  })
})

describe('proof check', () => {
  it('the answer per work and its failures', async () => {
    setLang('es')
    const mrFor = vi.fn(async (): Promise<{ url: string } | null> => ({ url: URL_ }))
    const target = vi.fn((u: string) => (u === URL_ ? REF : undefined))
    const readMr = vi.fn(async (): Promise<{ description: string | null; target: string; merged: boolean } | { error: string; detail?: string; fix?: 'recheck' }> => ({ description: '## Demo\n![d](p.gif)', target: 'main', merged: false }))
    const check = createProofCheck({ mrFor, target, readMr })

    expect(await check.proof('w1', false)).toEqual({ url: URL_, forge: 'github', video: true })
    expect(mrFor).toHaveBeenLastCalledWith('w1', false)
    expect(readMr).toHaveBeenLastCalledWith(REF)
    await check.proof('w1', true)
    expect(mrFor).toHaveBeenLastCalledWith('w1', true)

    readMr.mockResolvedValueOnce({ description: null, target: 'main', merged: false })
    expect(await check.proof('w1', false)).toEqual({ url: URL_, forge: 'github', video: false })

    // No MR, or one the listing does not know: nothing.
    mrFor.mockResolvedValueOnce(null)
    expect(await check.proof('w1', false)).toBeNull()
    mrFor.mockResolvedValueOnce({ url: 'https://github.com/acme/other/pull/1' })
    expect(await check.proof('w1', false)).toBeNull()

    // The forge's Problem as it is; detail '' when it has none.
    readMr.mockResolvedValueOnce({ error: 'GitHub no responde', detail: 'HTTP 502', fix: 'recheck' })
    expect(await check.proof('w1', false)).toEqual({ error: 'GitHub no responde', detail: 'HTTP 502', fix: 'recheck' })
    readMr.mockResolvedValueOnce({ error: 'Conecta GitHub' })
    expect(await check.proof('w1', false)).toEqual({ error: 'Conecta GitHub', detail: '' })

    // A throw is its own sentence with the message as detail.
    mrFor.mockRejectedValueOnce(new Error('workspaces.json is damaged'))
    expect(await check.proof('w1', false)).toEqual({ error: 'No he podido comprobar si la MR lleva vídeo de prueba.', detail: 'workspaces.json is damaged' })
    readMr.mockRejectedValueOnce(new Error('boom'))
    expect(await check.proof('w1', false)).toEqual({ error: 'No he podido comprobar si la MR lleva vídeo de prueba.', detail: 'boom' })
  })
})
