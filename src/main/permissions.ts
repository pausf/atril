import type { Session, WebContents } from 'electron'

/** What the window already did before there was a rule: copying, and a video over the whole screen. */
const ALWAYS = ['clipboard-sanitized-write', 'fullscreen']

/** DC10: without a rule Electron grants everything; `microphone` asks macOS. */
export function guardPermissions(session: Session, own: (contents: WebContents | null) => boolean, microphone: () => Promise<boolean>): void {
  session.setPermissionRequestHandler((contents, permission, done, details) => {
    if (!own(contents)) return done(false)
    if (permission !== 'media') return done(ALWAYS.includes(permission))
    const wants = (details as { mediaTypes?: string[] }).mediaTypes
    if (wants?.join() !== 'audio') return done(false)
    void microphone().then(done, () => done(false))
  })
  session.setPermissionCheckHandler((contents, permission, _origin, details) => own(contents) && (permission === 'media' ? details.mediaType === 'audio' : ALWAYS.includes(permission)))
}
