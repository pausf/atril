import { EventEmitter } from 'node:events'
import { expect, it, vi } from 'vitest'
import { turn } from '../../../test/wait'
import { createHear, type Engine, LONGEST } from './hear'

/** A double of the process: it answers when the test says. */
class Fake extends EventEmitter {
  asked: { file: string; sound: Float32Array; vocabulary: string[] }[] = []
  kill = vi.fn(() => true)
  postMessage(m: never): void {
    this.asked.push(m)
  }
}

const sound = new Float32Array([0, 0.5])
function make(over: Partial<Parameters<typeof createHear>[0]> = {}) {
  const started: Fake[] = []
  const hear = createHear({ fork: () => (started.push(new Fake()), started.at(-1) as unknown as Engine), chosen: async () => '/m/one.gguf', projects: async () => ['shop-web', 'commit'], ...over })
  return { started, hear }
}

it('a recording becomes words and nothing stays running', async () => {
  const { started, hear } = make()
  const said = hear.hear(sound)
  expect(await hear.hear(sound)).toEqual({ refused: 'busy' })
  await turn()
  const [one] = started
  one!.emit('spawn')
  expect([started.length, one!.asked[0]!.file, one!.asked[0]!.sound, hear.using()]).toEqual([1, '/m/one.gguf', sound, '/m/one.gguf'])
  const { vocabulary } = one!.asked[0]!
  expect(vocabulary).toEqual(expect.arrayContaining(['worktree', 'merge request', 'namespace', 'shop-web']))
  expect(new Set(vocabulary).size).toBe(vocabulary.length)
  expect(one!.kill).not.toHaveBeenCalled()
  one!.emit('message', { text: 'Crea un worktree.' })
  expect([await said, one!.kill.mock.calls.length, hear.using()]).toEqual([{ text: 'Crea un worktree.' }, 1, null])

  // It says it failed, or ends without a word; nothing goes on counting.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  for (const [event, what, why] of [['message', { error: 'no memory' }, 'no memory'], ['exit', 9, 'exit 9']] as const) {
    const bad = hear.hear(sound)
    await turn()
    started.at(-1)!.emit(event, what)
    expect([await bad, started.at(-1)!.kill.mock.calls.length, vi.getTimerCount()]).toEqual([{ failed: `Error: ${why}` }, 1, 0])
  }

  vi.useRealTimers()

  // The person gives it up, or Atril closes.
  for (const end of [hear.discard, hear.stopAll]) {
    const given = hear.hear(sound)
    await turn()
    end()
    expect([await given, started.at(-1)!.kill.mock.calls.length, hear.using()]).toEqual([{ failed: 'Error: cancelled' }, 1, null])
  }
  // Electron does not end one that is still being born: it goes as soon as it is.
  started.at(-1)!.emit('spawn')
  expect(started.at(-1)!.kill).toHaveBeenCalledTimes(2)
  // Also before its process was asked for.
  const n = started.length
  const early = hear.hear(sound)
  hear.discard()
  expect([await early, started.length]).toEqual([{ failed: 'Error: cancelled' }, n])
  // With none, both do nothing.
  hear.discard()
  hear.stopAll()

  // One that never answers.
  const slow = make({ limitMs: 1 })
  expect([await slow.hear.hear(sound), slow.started[0]!.kill.mock.calls.length]).toEqual([{ failed: 'Error: timeout' }, 1])
})

it('a model is loaded once with silence', async () => {
  const { started, hear } = make()
  const ready = hear.prepare('/m/two.gguf')
  expect(started[0]!.asked[0]!.vocabulary).toEqual([])
  expect([started[0]!.asked[0]!.file, started[0]!.asked[0]!.sound.length, started[0]!.asked[0]!.sound.some((x) => x !== 0), hear.using()]).toEqual(['/m/two.gguf', 16_000, false, null])
  hear.stopAll()
  await expect(ready).rejects.toThrow('cancelled')
  expect(started[0]!.kill).toHaveBeenCalledTimes(1)
})

it('what cannot be heard is refused', async () => {
  const { started, hear } = make()
  expect(LONGEST).toBe(5 * 60 * 16_000)
  expect(await hear.hear(new Float32Array(LONGEST + 1))).toEqual({ refused: 'long' })
  expect(await hear.hear('sound' as never)).toEqual({ refused: 'long' })
  const none = make({ chosen: async () => null })
  expect([await none.hear.hear(sound), await none.hear.hear(sound)]).toEqual([{ refused: 'none' }, { refused: 'none' }])
  expect([started.length, none.started.length]).toEqual([0, 0])
  const all = hear.hear(new Float32Array(LONGEST))
  await turn()
  started[0]!.emit('message', { text: 'x' })
  expect(await all).toEqual({ text: 'x' })
})
