type Kind = 'plain' | 'dashed' | 'thick'
interface Link {
  from: string
  to: string
  label: string
  kind: Kind
  head: boolean
}
export interface Flow {
  /** From the left; if not, from the top. */
  across: boolean
  /** By id, in the order they are named. */
  nodes: Map<string, string>
  links: Link[]
}

const MAX_NODES = 30
const MAX_LINKS = 60
const FIRST = /^(?:graph|flowchart)\s+(LR|TD|TB)$/
const ASIDE = /^(?:%%|(?:style|classDef|class|linkStyle)\s+(?!--|-\.|==))/
const ID = /[\p{L}\d_]+(?:[-.][\p{L}\d_]+)*/uy
const SHAPE = /(\(\[|\(\(|\[|\(|\{)("[^"]+"|[^[\](){}"]+)(\]\)|\)\)|\]|\)|\})/y
const CLOSES: Record<string, string> = { '([': '])', '((': '))', '[': ']', '(': ')', '{': '}' }
const LINK = /\s*(-->|---|-\.->|==>)(?:\|([^|]+)\|)?\s*/y
const KINDS: Record<string, Kind> = { '-.->': 'dashed', '==>': 'thick' }
const clean = (text: string): string => text.trim().replace(/^"|"$/g, '').replace(/<br\s?\/?>/g, ' ').replace(/\s+/g, ' ').trim()

/** W1924: a flowchart that can be drawn whole, or null: nothing is drawn by halves. */
export function readFlow(text: string): Flow | null {
  const [first, ...lines] = text.split('\n').map((l) => l.trim().replace(/;$/, '').trimEnd()).filter((l) => l !== '' && !ASIDE.test(l))
  const way = FIRST.exec(first ?? '')
  if (!way) return null
  const nodes = new Map<string, string>()
  const links: Link[] = []
  for (const line of lines) {
    let at = 0
    const next = (re: RegExp): RegExpExecArray | null => {
      re.lastIndex = at
      const m = re.exec(line)
      if (m) at = re.lastIndex
      return m
    }
    const node = (): string | null => {
      const id = next(ID)?.[0]
      if (id === undefined) return null
      const shape = next(SHAPE)
      if (shape && CLOSES[shape[1]!] !== shape[3]) return null
      if (shape) nodes.set(id, clean(shape[2]!))
      else if (!nodes.has(id)) nodes.set(id, id)
      return id
    }
    let from = node()
    if (from === null) return null
    while (at < line.length) {
      const link = next(LINK)
      const to = link && node()
      if (!to) return null
      links.push({ from, to, label: clean(link[2] ?? ''), kind: KINDS[link[1]!] ?? 'plain', head: link[1] !== '---' })
      from = to
    }
  }
  // Two from a node to itself would be one on the other.
  const selves = links.filter((l) => l.from === l.to).map((l) => l.from)
  return new Set(selves).size === selves.length && nodes.size > 0 && nodes.size <= MAX_NODES && links.length <= MAX_LINKS ? { across: way[1] === 'LR', nodes, links } : null
}

export const BOX = { w: 150, h: 48 }
/** Room round it all, where a link from a node to itself comes out. */
const EDGE = 20
const BESIDE = 24
/** How far apart two links go when they go round. */
const LANE = 7

export interface Drawing {
  width: number
  height: number
  boxes: { id: string; text: string; x: number; y: number }[]
  lines: { d: string; head: string; kind: Kind; label: string; x: number; y: number }[]
}

/** W1925: along is the way it is read; beside, the other. */
export function layOut({ across, nodes, links }: Flow): Drawing {
  const ids = [...nodes.keys()]
  const loops = new Set<Link>()
  const state = new Map<string, 'open' | 'done'>()
  const order: string[] = []
  const visit = (id: string): void => {
    state.set(id, 'open')
    for (const l of links.filter((x) => x.from === id)) {
      if (state.get(l.to) === 'open') loops.add(l)
      else if (!state.has(l.to)) visit(l.to)
    }
    state.set(id, 'done')
    order.unshift(id)
  }
  for (const id of ids) if (!state.has(id)) visit(id)
  const rank = new Map(ids.map((id) => [id, 0]))
  for (const id of order) for (const l of links) if (l.from === id && !loops.has(l)) rank.set(l.to, Math.max(rank.get(l.to)!, rank.get(id)! + 1))

  const [long, wide] = across ? [BOX.w, BOX.h] : [BOX.h, BOX.w]
  // Straight on, one that skips a box would go under it, and a second one between the same two, under the first.
  const beaten = (l: Link): boolean => links.find((x) => x.from === l.from && x.to === l.to) !== l
  const round = links.filter((l) => l.from !== l.to && (loops.has(l) || rank.get(l.to)! - rank.get(l.from)! > 1 || beaten(l)))
  // A label needs room between two boxes; the links that go round, a lane each.
  const gap = (across && links.some((l) => l.label) ? 110 : 56) + round.length * LANE
  const start = EDGE + round.length * LANE
  const ranks = Math.max(...rank.values()) + 1
  const rows = Array.from({ length: ranks }, (_, r) => ids.filter((id) => rank.get(id) === r))
  const beside = Math.max(...rows.map((r) => r.length)) * (wide + BESIDE) - BESIDE
  const place = new Map(rows.flatMap((row, r) => row.map((id, n) => [id, { a: start + r * (long + gap), b: EDGE + (beside - row.length * (wide + BESIDE) + BESIDE) / 2 + n * (wide + BESIDE) }] as const)))
  const at = (a: number, b: number): string => (across ? `${a} ${b}` : `${b} ${a}`)
  const spot = (a: number, b: number): { x: number; y: number } => (across ? { x: a, y: b } : { x: b, y: a })

  const lines = links.map((l) => {
    const f = place.get(l.from)!
    const t = place.get(l.to)!
    const rest = { kind: l.kind, label: l.label }
    if (l.from === l.to) {
      // Over the box, away from where the others come in.
      const { x: left, y } = spot(f.a, f.b)
      const x = left + (across ? BOX.w / 2 : 28)
      return { ...rest, d: `M${x - 12} ${y}C${x - 12} ${y - 18} ${x + 12} ${y - 18} ${x + 12} ${y}`, head: l.head ? `M${x + 8} ${y - 7}L${x + 12} ${y}L${x + 16} ${y - 7}` : '', x, y: y - 13 }
    }
    const out = f.a + long
    const from = f.b + wide / 2
    const to = t.b + wide / 2
    const head = l.head ? `M${at(t.a - 8, to - 5)}L${at(t.a, to)}L${at(t.a - 8, to + 5)}` : ''
    const lane = round.indexOf(l)
    if (lane >= 0) {
      const off = 14 + lane * LANE
      const side = EDGE + beside + off
      return { ...rest, d: `M${at(out, from)}L${at(out + off, from)}L${at(out + off, side)}L${at(t.a - off, side)}L${at(t.a - off, to)}L${at(t.a, to)}`, head, ...spot((out + t.a) / 2, side) }
    }
    const mid = (out + t.a) / 2
    return { ...rest, d: `M${at(out, from)}C${at(mid, from)} ${at(mid, to)} ${at(t.a, to)}`, head, ...spot(mid, (from + to) / 2) }
  })
  const end = spot(2 * start + ranks * (long + gap) - gap, 2 * EDGE + beside + (round.length > 0 ? 14 + round.length * LANE : 0))
  return { width: end.x, height: end.y, boxes: ids.map((id) => ({ id, text: nodes.get(id)!, ...spot(place.get(id)!.a, place.get(id)!.b) })), lines }
}
