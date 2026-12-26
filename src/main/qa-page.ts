// Main has no page, and its types say so: only what this asks one for.
interface Piece {
  id: string
  localName: string
  parentElement: Piece | null
  parentNode: { children: Iterable<Piece> } | null
  shadowRoot: Root | null
  ownerSVGElement?: Piece | null
  innerText?: string
  textContent: string | null
  closest(selector: string): Piece | null
  querySelector(selector: string): Piece | null
  getAttribute(name: string): string | null
  getRootNode(): unknown
  getBoundingClientRect(): { x: number; y: number; width: number; height: number }
}
interface Root {
  elementFromPoint(x: number, y: number): Piece | null
  querySelectorAll(selector: string): Iterable<Piece>
}
declare const document: Root
declare const location: { pathname: string }
declare const CSS: { escape(text: string): string }

/**
 * W1656: what is at a point of the page, in CSS pixels. It runs in the browser under test, sent as its own text:
 * nothing outside it exists there.
 */
export function atPoint(x: number, y: number) {
  const within = (root: Root, el: Piece): string => {
    const steps: string[] = []
    for (let node: Piece | null = el; node; node = node.parentElement) {
      const { id, localName } = node
      if (id && [...root.querySelectorAll('[id]')].filter((e) => e.id === id).length === 1) {
        steps.unshift(`#${CSS.escape(id)}`)
        break
      }
      const same = [...node.parentNode!.children].filter((e) => e.localName === localName)
      steps.unshift(same.length > 1 ? `${localName}:nth-of-type(${same.indexOf(node) + 1})` : localName)
    }
    return steps.join(' > ')
  }
  /** A piece of a drawing says nothing: the drawing does. */
  const whole = (e: Piece): Piece => e.ownerSVGElement ?? e
  let el = document.elementFromPoint(x, y)
  if (!el) return null
  el = whole(el)
  let selector = within(document, el)
  for (let root = el.shadowRoot; root; root = el.shadowRoot) {
    const inner = root.elementFromPoint(x, y)
    if (!inner || inner.getRootNode() !== root) break
    el = whole(inner)
    selector += ` >>> ${within(root, el)}`
  }
  // A button's value is what it says; any other's is what somebody wrote.
  const BUTTON = 'input:is([type=submit], [type=button], [type=reset])'
  const FIELD = `input:not([type=hidden], ${BUTTON}), textarea, select, [contenteditable]:not([contenteditable=false])`
  const written = el.closest(FIELD) ?? el.querySelector(FIELD)
  const read = (e: Piece): string | null => {
    if (written) return e.getAttribute('placeholder')
    if (e.localName === 'input') return e.getAttribute('value')
    // The text of a drawing can be its styles.
    return e.localName === 'svg' ? (e.querySelector('title')?.textContent ?? null) : (e.innerText ?? e.textContent)
  }
  const words = el.getAttribute('aria-label') ?? read(el)
  const box = el.getBoundingClientRect()
  return { path: location.pathname, selector, tag: el.localName, words: words ?? '', x: box.x, y: box.y, w: box.width, h: box.height }
}
