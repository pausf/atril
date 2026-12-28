import { EventEmitter } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const lib = vi.hoisted(() => ({ dir: '', load: vi.fn(), transcribe: vi.fn() }))
vi.mock('transcribe-cpp', () => ({ artifactDir: () => lib.dir, TranscribeModel: { load: lib.load } }))

const sound = new Float32Array([0, 0.5])
beforeEach(() => {
  vi.resetModules()
  delete process.env['TRANSCRIBE_LIBRARY']
  lib.transcribe.mockReset().mockResolvedValue({ text: ' Crea un worktree. \n' })
  lib.load.mockReset().mockResolvedValue({ transcribe: lib.transcribe })
})
afterEach(() => {
  delete (process as { parentPort?: unknown }).parentPort
  delete process.env['TRANSCRIBE_LIBRARY']
})

/** The process, started and asked once; what it answers. */
async function ask(): Promise<unknown> {
  const port = Object.assign(new EventEmitter(), { postMessage: vi.fn() })
  Object.assign(process, { parentPort: port })
  await import('./engine')
  port.emit('message', { data: { file: '/m/one.gguf', sound, vocabulary: ['worktree'] } })
  await vi.waitFor(() => expect(port.postMessage).toHaveBeenCalledTimes(1))
  return port.postMessage.mock.calls[0]![0]
}

it('the engine answers with words or with why not', async () => {
  lib.dir = '/w/node_modules/@transcribe/darwin'
  expect(await ask()).toEqual({ text: 'Crea un worktree.' })
  expect([lib.load.mock.calls, lib.transcribe.mock.calls, process.env['TRANSCRIBE_LIBRARY']]).toEqual([[['/m/one.gguf']], [[sound, { vocabulary: ['worktree'] }]], undefined])

  vi.resetModules()
  lib.load.mockRejectedValue(new Error('not a model'))
  expect(await ask()).toEqual({ error: 'Error: not a model' })
})

it('packaged it takes its library from outside the archive', async () => {
  lib.dir = '/Atril.app/Contents/Resources/app.asar/node_modules/@transcribe/darwin'
  await ask()
  expect(process.env['TRANSCRIBE_LIBRARY']).toBe('/Atril.app/Contents/Resources/app.asar.unpacked/node_modules/@transcribe/darwin/libtranscribe.dylib')
})
