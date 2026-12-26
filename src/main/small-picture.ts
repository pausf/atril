import { nativeImage } from 'electron'

const LONGEST = 900

/** W1622: a JPEG to be seen, never larger than it was, and the size it had. */
export function smallPicture(picture: Buffer): { jpeg: Buffer; w: number; h: number } {
  const img = nativeImage.createFromBuffer(picture)
  const { width: w, height: h } = img.getSize()
  if (w === 0) throw new Error('no picture') // i18n-ignore
  const small = Math.max(w, h) > LONGEST ? img.resize(w > h ? { width: LONGEST } : { height: LONGEST }) : img
  return { jpeg: small.toJPEG(70), w, h }
}
