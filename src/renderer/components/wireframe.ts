/** W1569: a drawing made of letters, as a sketch: its strokes, its shades and its words, in cells of `CELL`. */
export interface Wireframe {
  cols: number
  rows: number
  /** The `d` of one SVG path. */
  strokes: string
  shades: { x: number; y: number; dark: number }[]
  words: { x: number; y: number; cols: number; text: string; as: 'start' | 'middle' | 'button' }[]
}

export const CELL = { w: 7, h: 15 }
const RADIUS = 3
const SIDES = {
  up: '│┃║└┘├┤┴┼╰╯╚╝╠╣╩╬┗┛┣┫┻╋',
  down: '│┃║┌┐├┤┬┼╭╮╔╗╠╣╦╬┏┓┣┫┳╋',
  left: '─━═┐┘┤┬┴┼╮╯╗╝╣╦╩╬┓┛┫┳┻╋',
  right: '─━═┌└├┬┴┼╭╰╔╚╠╦╩╬┏┗┣┳┻╋'
}
const SHADES = ' ░▒▓█'

/** What a preview holds: out of the code fence it may come in, its tabs as spaces. */
export const bare = (preview: string): string => (/^\s*```[^\n]*\n([\s\S]*?)\n?```\s*$/.exec(preview)?.[1] ?? preview).replaceAll('\t', '  ')

/** `null` when it draws no box: code, a tree of files, a table or just words. */
export function wireframe(text: string): Wireframe | null {
  const grid = text.replace(/\s+$/, '').split('\n').map((l) => [...l.trimEnd()])
  const at = (r: number, c: number): string => grid[r]?.[c] ?? ' '
  // In a box of plain letters, «+--+» over «|», a sign is a stroke by what it touches.
  const flat = (r: number, c: number): boolean => '-+'.includes(at(r, c))
  const tall = (r: number, c: number): boolean => '|+'.includes(at(r, c))
  const arms = (r: number, c: number) => {
    const ch = at(r, c)
    const corner = ch === '+'
    const across = (ch === '-' && flat(r, c - 1) && flat(r, c + 1)) || corner
    const down = (ch === '|' && (tall(r - 1, c) || tall(r + 1, c))) || corner
    return {
      up: SIDES.up.includes(ch) || (down && (!corner || tall(r - 1, c))),
      down: SIDES.down.includes(ch) || (down && (!corner || tall(r + 1, c))),
      left: SIDES.left.includes(ch) || (across && (!corner || flat(r, c - 1))),
      right: SIDES.right.includes(ch) || (across && (!corner || flat(r, c + 1)))
    }
  }
  const out: Wireframe = { cols: Math.max(...grid.map((l) => l.length)), rows: grid.length, strokes: '', shades: [], words: [] }
  let closed = false
  grid.forEach((line, r) => {
    const walls: number[] = []
    const rest = line.map((ch, c) => {
      const a = arms(r, c)
      const shade = SHADES.indexOf(ch)
      if (shade > 0) out.shades.push({ x: c, y: r, dark: shade / 4 })
      if (!(a.up || a.down || a.left || a.right)) return shade > 0 ? '\0' : ch
      walls.push(c)
      closed ||= a.left && (a.up || a.down)
      const x = (c + 0.5) * CELL.w
      const y = (r + 0.5) * CELL.h
      const v = a.up ? -1 : 1
      const h = a.left ? -1 : 1
      out.strokes +=
        a.up !== a.down && a.left !== a.right
          ? `M${x} ${y + (v * CELL.h) / 2}V${y + v * RADIUS}Q${x} ${y} ${x + h * RADIUS} ${y}H${x + (h * CELL.w) / 2}`
          : `M${a.left ? c * CELL.w : x} ${y}H${a.right ? (c + 1) * CELL.w : x}M${x} ${a.up ? r * CELL.h : y}V${a.down ? (r + 1) * CELL.h : y}`
      return '\0'
    })
    for (const m of rest.join('').matchAll(/\[[^[\]\0]+\]|[^\s\0[]+(?: [^\s\0[]+)*|\[/g)) {
      const x = [...rest.join('').slice(0, m.index)].length
      const cols = [...m[0]].length
      const button = /^\[.+\]$/.test(m[0])
      const before = x - 1 - (walls.findLast((w) => w < x) ?? -1)
      const after = (walls.find((w) => w > x) ?? out.cols) - x - cols
      out.words.push({ x, y: r, cols, text: button ? m[0].slice(1, -1).trim() : m[0], as: button ? 'button' : before > 2 && Math.abs(before - after) < 3 ? 'middle' : 'start' })
    }
  })
  return closed ? out : null
}
