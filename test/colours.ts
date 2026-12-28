/** The custom properties a rule of the stylesheet sets. */
export const blockOf = (css: string, selector: string): string => {
  const start = css.indexOf(`${selector} {`)
  return css.slice(start, css.indexOf('}', start))
}
export const tokensOf = (css: string, selector: string): Record<string, string> =>
  Object.fromEntries([...blockOf(css, selector).matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))

// WCAG 2.x relative luminance and contrast ratio.
const channel = (v: number): number => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
const luminance = (hex: string): number => {
  const n = parseInt(hex.slice(1), 16)
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

// sRGB (hex or rgba) to OKLCH, after Björn Ottosson's OKLab matrices.
const rgb = (c: string): [number, number, number] => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c)
  if (m) return [+m[1]!, +m[2]!, +m[3]!]
  const h = c.slice(1).length === 3 ? [...c.slice(1)].map((x) => x + x).join('') : c.slice(1, 7)
  const n = parseInt(h, 16)
  return [n >> 16, (n >> 8) & 255, n & 255]
}
export const oklab = (c: string): [number, number, number] => {
  const [r, g, b] = rgb(c).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, A, B]
}
export const oklch = (c: string): { l: number; c: number; h: number } => {
  const [l, A, B] = oklab(c)
  return { l, c: Math.hypot(A, B), h: ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360 }
}

// Every text colour next to the background it is really drawn on.
export const PAIRS: ReadonlyArray<[string, string]> = [
  ['text', 'win'], ['text', 'card'], ['text', 'bg'], ['text', 'chip'], ['text', 'ok-bg'],
  ['sub', 'win'], ['sub', 'card'], ['sub', 'rail'], ['sub', 'chip'], ['sub', 'hover'],
  ['run-text', 'card'], ['run-text', 'win'], ['you-text', 'card'], ['you-text', 'win'], ['ok-text', 'card'], ['ok-text', 'win'],
  ['bad-text', 'card'], ['bad-text', 'win'], ['bad-text', 'bad-bg'],
  ['mode-text', 'mode-bg'], ['ip-text', 'ip-bg'],
  ['on-text', 'text'], ['on-jira', 'jira'],
  ['term-fg', 'term-bg'], ['term-sub', 'term-bg'], ['con-text', 'con-bg'], ['con-sub', 'con-bg'], ['con-bad', 'con-bg']
]
