// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { paint } from './crop'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('shapes are painted in order', () => {
  const did: unknown[] = []
  vi.stubGlobal('Path2D', class {
    constructor(readonly d?: string) {}
    ellipse(...a: number[]): void {
      did.push(['ellipse', ...a])
    }
  })
  const pen = { fillStyle: '', scale: (...a: number[]) => did.push(['scale', ...a]), fill: (p: { d?: string }) => did.push([pen.fillStyle, p.d]) }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as unknown as null)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockImplementation(function (this: HTMLCanvasElement, ...a: unknown[]) {
    return [this.width, this.height, ...a].join(' ')
  })
  expect(paint([{ x: 50, y: 51, rx: 6, ry: 8, fill: '#111111' }, { d: 'M0 0Z', fill: '#222222' }])).toBe('128 128 image/webp 0.9')
  expect(did).toEqual([['scale', 1.28, 1.28], ['ellipse', 50, 51, 6, 8, 0, 0, 2 * Math.PI], ['#111111', undefined], ['#222222', 'M0 0Z']])
})
