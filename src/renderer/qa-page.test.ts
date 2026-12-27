// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { atPoint } from '../main/qa-page'

let under: Element | null = null
beforeEach(() => {
  vi.stubGlobal('CSS', { escape: (s: string) => s.replace(/[^\w-]/g, '\\$&') })
  document.elementFromPoint = () => under
  window.history.replaceState({}, '', '/cart?token=abc#pay')
})
afterEach(() => {
  under = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})
const at = (html: string, pick: string) => {
  document.body.innerHTML = html
  under = document.querySelector(pick)
  return atPoint(1, 2)
}

it('the element at a point says where it is', () => {
  expect(atPoint(1, 2)).toBeNull()
  const box = { x: 10, y: 20, width: 64, height: 22 }
  document.body.innerHTML = '<button id="pay">Pagar</button>'
  under = document.querySelector('#pay')
  under!.getBoundingClientRect = () => box as DOMRect
  expect(atPoint(1, 2)).toEqual({ path: '/cart', selector: '#pay', tag: 'button', words: 'Pagar', x: 10, y: 20, w: 64, h: 22 })

  // From the nearest id that is only its, else from the top.
  const where = (html: string, pick: string) => at(html, pick)!.selector
  expect([
    where('<p id="other"></p><div id="a:b"><ul><li>1</li><li class="x">2</li></ul></div>', '.x'),
    where('<main><p id="two">1</p><p id="two" class="x">2</p></main>', '.x'),
    where('<b>1</b><i>2</i>', 'i')
  ]).toEqual(['#a\\:b > ul > li:nth-of-type(2)', 'html > body > main > p:nth-of-type(2)', 'html > body > i'])
  expect(at('<a id="go"><svg></svg><svg><g><path class="x"/></g></svg></a>', '.x')).toMatchObject({ tag: 'svg', selector: '#go > svg:nth-of-type(2)' })

  // Its words: the label, what a field asks for, what is read; never what is written in one.
  const words = (html: string, pick = '.x') => at(html, pick)!.words
  expect([
    words('<button class="x" aria-label="Cerrar">x</button>'),
    words('<input class="x" type="password" value="hunter2" placeholder="Tu clave">'),
    words('<input class="x" value="hunter2">'),
    words('<textarea class="x">hunter2</textarea>'),
    words('<select class="x"><option>hunter2</option></select>'),
    words('<div contenteditable="true"><p class="x">hunter2</p></div>'),
    words('<div class="x"><p contenteditable="true">hunter2</p></div>'),
    words('<div class="x">Total <textarea>hunter2</textarea></div>'),
    words('<b class="x">Pagar</b>'),
    words('<div class="x" contenteditable="false">Pagar</div>'),
    words('<input class="x" type="submit" value="Pagar">'),
    words('<div class="x">Total<input type="hidden" value="hunter2"></div>'),
    words('<svg class="x"><style>.a{fill:red}</style><title>Carrito</title></svg>'),
    words('<svg class="x"><style>.a{fill:red}</style></svg>')
  ]).toEqual(['Cerrar', 'Tu clave', '', '', '', '', '', '', 'Pagar', 'Pagar', 'Pagar', 'Total', 'Carrito', ''])
})

it('a point inside a component is told through its roots', () => {
  document.body.innerHTML = '<x-card id="card"></x-card>'
  const host = document.querySelector('x-card')!
  const root = host.attachShadow({ mode: 'open' })
  root.innerHTML = '<p>1</p><p>2</p>'
  under = host
  // With nothing of its own there, a root names what is outside it.
  root.elementFromPoint = () => host
  expect(atPoint(1, 2)!.selector).toBe('#card')
  root.elementFromPoint = () => null
  expect(atPoint(1, 2)!.selector).toBe('#card')
  root.elementFromPoint = () => root.querySelectorAll('p')[1]!
  expect(atPoint(1, 2)).toMatchObject({ tag: 'p', words: '2', selector: '#card >>> p:nth-of-type(2)' })
})
