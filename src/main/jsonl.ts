import { open } from 'node:fs/promises'

/** The complete lines after `from`, or null when the file shrank (rewritten: start over). */
export async function readNew(file: string, from: number): Promise<{ text: string; next: number } | null> {
  const fh = await open(file, 'r')
  try {
    const { size } = await fh.stat()
    if (size < from) return null
    const buf = Buffer.alloc(size - from)
    await fh.read(buf, 0, buf.length, from)
    const end = buf.lastIndexOf(10) + 1
    return { text: buf.subarray(0, end).toString('utf8'), next: from + end }
  } finally {
    await fh.close()
  }
}
