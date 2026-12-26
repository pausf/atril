const SIDE = 128

/** BT15: the middle of the picture as a small square, a `data:` address; fails when the file is no picture. */
export async function crop(file: Blob): Promise<string> {
  const picture = await createImageBitmap(file)
  const side = Math.min(picture.width, picture.height)
  const canvas = document.createElement('canvas')
  canvas.width = SIDE
  canvas.height = SIDE
  canvas.getContext('2d')!.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, SIDE, SIDE)
  return canvas.toDataURL('image/webp', 0.9)
}
