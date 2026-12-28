/** BT12: who a bot can be in Atril; OpenBot does not say how it draws its own. */
export const CHARACTERS = ['circle', 'pebble', 'capsule', 'triangle', 'hexagon', 'cloud', 'drop', 'square', 'diamond', 'pentagon', 'ghost', 'octopus'] as const
export type Character = (typeof CHARACTERS)[number]
export const FACE_COLOURS = ['blue', 'orange', 'green', 'pink', 'violet', 'red', 'teal', 'brown'] as const
export type FaceColour = (typeof FACE_COLOURS)[number]

export interface BotFace {
  character: Character
  colour: FaceColour
  /** BT15: a `data:` address, worn over the character. */
  image?: string
}

/** BT21: what Claude draws with, on a canvas of 100 by 100. */
export type Shape = { fill: string } & ({ x: number; y: number; rx: number; ry: number } | { d: string })
export type DrawnFaces = { faces: Shape[][] } | { error: string; detail: string; fix: 'retry' }

const IMAGE = /^data:image\/(?:png|webp);base64,[A-Za-z0-9+/]+={0,2}$/
const IMAGE_CHARS = 100_000

/** The face of a bot nobody has dressed: the same one always for the same id. */
export function faceOf(id: string): BotFace {
  let n = 0
  for (const c of id) n = (n * 31 + c.codePointAt(0)!) % 1_000_003
  return { character: CHARACTERS[n % CHARACTERS.length]!, colour: FACE_COLOURS[Math.floor(n / CHARACTERS.length) % FACE_COLOURS.length]! }
}

/** Only what Atril can draw; anything else is no face. */
export function toFace(raw: unknown): BotFace | undefined {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const character = CHARACTERS.find((x) => x === r['character'])
  const colour = FACE_COLOURS.find((x) => x === r['colour'])
  const image = r['image']
  if (!character || !colour) return undefined
  if (image === undefined) return { character, colour }
  return typeof image === 'string' && image.length <= IMAGE_CHARS && IMAGE.test(image) ? { character, colour, image } : undefined
}
