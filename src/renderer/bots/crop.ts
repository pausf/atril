import type { Shape } from '../../preload/bot-faces'

const SIDE = 128

/** What is drawn on a small square, as a `data:` address. */
function small(draw: (pen: CanvasRenderingContext2D) => void): string {
  const canvas = document.createElement('canvas')
  canvas.width = SIDE
  canvas.height = SIDE
  draw(canvas.getContext('2d')!)
  return canvas.toDataURL('image/webp', 0.9)
}

/** BT15: the middle of the picture as a small square, a `data:` address; fails when the file is no picture. */
export async function crop(file: Blob): Promise<string> {
  const picture = await createImageBitmap(file)
  const side = Math.min(picture.width, picture.height)
  return small((pen) => pen.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, SIDE, SIDE))
}

/** BT22: a face of Claude's, each shape over the ones before. */
export const paint = (shapes: Shape[]): string =>
  small((pen) => {
    pen.scale(SIDE / 100, SIDE / 100)
    for (const s of shapes) {
      const path = 'd' in s ? new Path2D(s.d) : new Path2D()
      if ('x' in s) path.ellipse(s.x, s.y, s.rx, s.ry, 0, 0, 2 * Math.PI)
      pen.fillStyle = s.fill
      pen.fill(path)
    }
  })
