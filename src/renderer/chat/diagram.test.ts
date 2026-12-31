import { describe, expect, it } from 'vitest'
import { BOX, layOut, readFlow, type Drawing } from './diagram'

const flow = (...lines: string[]) => readFlow(['graph LR', ...lines].join('\n'))
const draw = (...lines: string[]): Drawing => layOut(flow(...lines)!)
const box = (d: Drawing, id: string) => d.boxes.find((b) => b.id === id)!

describe('W1924', () => {
  it('a flowchart is read with its boxes and its links', () => {
    expect(readFlow('\n%% how it goes\nflowchart TD\n  cart[Cart] --> pay("Pay (card)")\n\n  pay -.->|says no| no{Refused?};\n pay==>|"ok"|ok([Order<br/>ready])\n ok --- fin-1((End)) --> cart\n style ok fill:#fff\n classDef x fill:#000\n class ok x\n linkStyle 0 stroke:red')).toEqual({
      across: false,
      nodes: new Map([['cart', 'Cart'], ['pay', 'Pay (card)'], ['no', 'Refused?'], ['ok', 'Order ready'], ['fin-1', 'End']]),
      links: [
        { from: 'cart', to: 'pay', label: '', kind: 'plain', head: true },
        { from: 'pay', to: 'no', label: 'says no', kind: 'dashed', head: true },
        { from: 'pay', to: 'ok', label: 'ok', kind: 'thick', head: true },
        { from: 'ok', to: 'fin-1', label: '', kind: 'plain', head: false },
        { from: 'fin-1', to: 'cart', label: '', kind: 'plain', head: true }
      ]
    })
    // A word that is kept for styles may be a name.
    expect(flow('class --> b', 'style-->b')!.links).toHaveLength(2)
    expect(flow('a["One  <br>  two "]')!.nodes.get('a')).toBe('One two')
    expect(flow('a[x;y<br />z] --> b ;')!.nodes).toEqual(new Map([['a', 'x;y z'], ['b', 'b']]))
    expect(flow('a --> a', 'b --> b')!.links).toHaveLength(2)
    // With no text of its own, its name; and the text may come later.
    expect([...flow('año --> b', 'b[Two]', 'b --> año')!.nodes]).toEqual([['año', 'año'], ['b', 'Two']])
    expect([readFlow('graph LR\na')!.across, readFlow('graph TB\na')!.across]).toEqual([true, false])
  })

  it('what is no flowchart of ours stays as its text', () => {
    for (const text of ['', 'graph LR', 'sequenceDiagram\na->>b: hi', 'graph RL\na-->b', 'graph\na-->b', 'my graph LR\na', 'graph LR x\na', 'stylegraph LR\na']) expect(readFlow(text), text).toBeNull()
    for (const line of ['subgraph one', 'a & b --> c', 'a -->', '--> a', 'a b', 'a[x) --> b', 'a[x --> b', 'a[] --> b', 'a -- text --> b', 'a --> b c', 'a ~~~ b', 'a -->|x b', 'styled x', 'a --> a --> a']) expect(flow(line), line).toBeNull()
    const chain = (n: number): string => Array.from({ length: n }, (_, i) => `n${i}`).join('-->')
    expect([flow(chain(30))?.nodes.size, flow(chain(31))]).toEqual([30, null])
    const many = (n: number): string[] => Array.from({ length: n }, () => 'a --> b')
    expect([flow(...many(60))?.links.length, flow(...many(61))]).toEqual([60, null])
  })
})

describe('W1925', () => {
  it('each box has a place of its own', () => {
    const d = draw('a-->b-->c', 'a-->c', 'a-->d', 'e')
    const [a, b, c, dd, e] = ['a', 'b', 'c', 'd', 'e'].map((id) => box(d, id))
    // Further than the furthest that points at it.
    expect([a!.x < b!.x, b!.x < c!.x, b!.x === dd!.x, e!.x === a!.x]).toEqual([true, true, true, true])
    // In the order they are named, each rank in the middle.
    expect([a!.y < e!.y, b!.y < dd!.y, c!.y]).toEqual([true, true, (b!.y + dd!.y) / 2])
    for (const p of d.boxes) {
      expect([p.x >= 20, p.y >= 20, p.x + BOX.w <= d.width - 20, p.y + BOX.h <= d.height - 20]).toEqual([true, true, true, true])
      for (const q of d.boxes) if (p !== q) expect(Math.abs(p.x - q.x) >= BOX.w + 20 || Math.abs(p.y - q.y) >= BOX.h + 20, `${p.id} ${q.id}`).toBe(true)
    }
    expect(draw('a-->b')).toEqual({
      width: 396,
      height: 88,
      boxes: [{ id: 'a', text: 'a', x: 20, y: 20 }, { id: 'b', text: 'b', x: 226, y: 20 }],
      lines: [{ d: 'M170 44C198 44 198 44 226 44', head: 'M218 39L226 44L218 49', kind: 'plain', label: '', x: 198, y: 44 }]
    })
    // From the top, the same turned round; a label makes room only when they go across.
    expect(layOut(readFlow('graph TD\na---|x|b')!)).toEqual({
      width: 190,
      height: 192,
      boxes: [{ id: 'a', text: 'a', x: 20, y: 20 }, { id: 'b', text: 'b', x: 20, y: 124 }],
      lines: [{ d: 'M95 68C95 96 95 96 95 124', head: '', kind: 'plain', label: 'x', x: 95, y: 96 }]
    })
    expect(box(draw('a-->|x|b'), 'b').x).toBe(280)
  })

  it('a link that closes a loop goes round', () => {
    const d = draw('a-->b-->c', 'c-->a', 'b-.->|again|a')
    expect(['a', 'b', 'c'].map((id) => box(d, id).x)).toEqual([34, 308, 582])
    const [, , far, near] = d.lines
    // By the gaps and below the boxes, each by its own lane.
    expect(far).toEqual({ d: 'M732 44L746 44L746 82L20 82L20 44L34 44', head: 'M26 39L34 44L26 49', kind: 'plain', label: '', x: 383, y: 82 })
    expect(near).toEqual({ d: 'M458 44L479 44L479 89L13 89L13 44L34 44', head: 'M26 39L34 44L26 49', kind: 'dashed', label: 'again', x: 246, y: 89 })
    expect([d.width, d.height]).toEqual([766, 116])
    const self = draw('a-->a')
    expect(self.lines).toEqual([
      { d: 'M83 20C83 2 107 2 107 20', head: 'M103 13L107 20L111 13', kind: 'plain', label: '', x: 95, y: 7 }
    ])
    expect([self.width, self.height]).toEqual([190, 88])
    // From the top, beside where the others come in; and with its label in sight.
    expect(layOut(readFlow('graph TD\na---|again|a')!).lines).toEqual([{ d: 'M36 20C36 2 60 2 60 20', head: '', kind: 'plain', label: 'again', x: 48, y: 7 }])
  })

  it('a link that would be under a box or under another goes round too', () => {
    const d = draw('a-->b-->c', 'a-->|no|c')
    expect(d.lines.map((l) => l.d)).toEqual(['M177 44C235.5 44 235.5 44 294 44', 'M444 44C502.5 44 502.5 44 561 44', 'M177 44L191 44L191 82L547 82L547 44L561 44'])
    // Two that part from one, or that meet in one, are straight.
    for (const both of [['a-->b', 'a-->c'], ['a-->c', 'b-->c']]) for (const l of draw(...both).lines) expect(l.d).toContain('C')
    const twice = draw('a-->|ok|b', 'a-->|retry|b', 'a-->b').lines
    expect(new Set(twice.map((l) => l.d)).size).toBe(3)
    expect(twice.map((l) => l.y)).toEqual([44, 82, 89])
  })
})
