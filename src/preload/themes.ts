/** The themes, in the order Settings shows them. The first two have a light and a dark side; the rest, one. */
export const PALETTES = ['original', 'graphite', 'vaudeville', 'nocturne', 'meadow', 'voxel', 'harvest', 'sumi', 'lagoon', 'dune', 'fog', 'heist'] as const
export type Palette = (typeof PALETTES)[number]

/** W1592: the only side a theme has, if it has just one. */
export function sideOf(palette: Palette): 'light' | 'dark' | undefined {
  switch (palette) {
    case 'original':
    case 'graphite':
      return undefined
    case 'nocturne':
    case 'voxel':
    case 'lagoon':
    case 'fog':
    case 'heist':
      return 'dark'
    default:
      return 'light'
  }
}
