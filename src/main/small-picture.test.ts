import { beforeEach, expect, it, vi } from 'vitest'
import { smallPicture } from './small-picture'

const size = vi.hoisted(() => ({ width: 0, height: 0 }))
vi.mock('electron', () => ({
  nativeImage: {
    createFromBuffer: () => {
      const image = (how: object) => ({ getSize: () => ({ ...size }), resize: image, toJPEG: (q: number) => Buffer.from(JSON.stringify([how, q])) })
      return image({})
    }
  }
}))
beforeEach(() => void Object.assign(size, { width: 0, height: 0 }))

it('a picture is made small by its longer side and tells the size it had', () => {
  const of = (width: number, height: number): unknown => {
    Object.assign(size, { width, height })
    const { jpeg, w, h } = smallPicture(Buffer.from('x'))
    return [...(JSON.parse(jpeg.toString()) as unknown[]), w, h]
  }
  expect(of(1280, 720)).toEqual([{ width: 900 }, 70, 1280, 720])
  expect(of(1080, 2400)).toEqual([{ height: 900 }, 70, 1080, 2400])
  expect(of(900, 600)).toEqual([{}, 70, 900, 600])
  expect(() => of(0, 0)).toThrow()
})
