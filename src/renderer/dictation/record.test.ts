import { afterEach, beforeEach, expect, it, type Mock, vi } from 'vitest'
import { LONGEST_S, record } from './record'

const track = { stop: vi.fn() }
let recorder: { state: string; ondataavailable?: (e: { data: Blob }) => void; onstop?: () => void; start: () => void; stop: Mock<() => void> }
let closed: ReturnType<typeof vi.fn>
let rates: unknown[]
const joined = vi.fn()
let decoded: Float32Array
beforeEach(() => {
  track.stop.mockClear()
  closed = vi.fn(async () => undefined)
  rates = []
  decoded = new Float32Array([0.1, 0.2])
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: vi.fn(async () => ({ getTracks: () => [track] })) } })
  vi.stubGlobal('AudioContext', class {
    constructor(o: unknown) {
      rates.push(o)
    }
    createAnalyser = () => ({ fftSize: 4, getFloatTimeDomainData: (to: Float32Array) => to.fill(0.1) })
    createMediaStreamSource = () => ({ connect: joined })
    decodeAudioData = async (bytes: ArrayBuffer) => (bytes.byteLength === 4 ? { getChannelData: (i: number) => (i === 0 ? decoded : null) } : Promise.reject(new Error('cannot be read')))
    close = closed
  })
  vi.stubGlobal('MediaRecorder', class {
    state = 'inactive'
    constructor() {
      recorder = this as unknown as typeof recorder
    }
    start(): void {
      this.state = 'recording'
    }
    stop = vi.fn(() => {
      recorder.state = 'inactive'
      recorder.ondataavailable!({ data: new Blob(['ab']) })
      recorder.ondataavailable!({ data: new Blob(['cd']) })
      recorder.onstop!()
    })
  })
})
afterEach(() => vi.unstubAllGlobals())

it('a recording is one piece of sound and leaves the microphone off', async () => {
  const to = await record()
  expect([vi.mocked(navigator.mediaDevices.getUserMedia).mock.calls, rates, recorder.state]).toEqual([[[{ audio: true }]], [{ sampleRate: 16_000 }], 'recording'])
  expect(joined).toHaveBeenCalledWith(expect.objectContaining({ fftSize: 4 }))
  expect(to.level()).toBeCloseTo(0.6)
  expect(await to.stop()).toEqual(decoded)
  expect([track.stop.mock.calls.length > 0, closed.mock.calls.length]).toEqual([true, 1])

  // Unplugged halfway, it had ended by itself; and no more than the five minutes.
  decoded = new Float32Array(LONGEST_S * 16_000 + 5)
  const other = await record()
  recorder.stop()
  expect([(await other.stop()).length, recorder.stop.mock.calls.length]).toEqual([LONGEST_S * 16_000, 1])
})

it('given up or failed, the microphone is off too', async () => {
  ;(await record()).discard()
  expect([track.stop.mock.calls.length, closed.mock.calls.length, recorder.stop.mock.calls.length]).toEqual([1, 1, 0])
  const empty = await record()
  recorder.stop.mockImplementation(() => recorder.onstop!())
  track.stop.mockClear()
  await expect(empty.stop()).rejects.toThrow('cannot be read')
  expect([track.stop.mock.calls.length > 0, closed.mock.calls.length]).toEqual([true, 2])
  track.stop.mockClear()
  vi.stubGlobal('MediaRecorder', class {
    constructor() {
      throw new Error('no codec')
    }
  })
  await expect(record()).rejects.toThrow('no codec')
  expect(track.stop).toHaveBeenCalledTimes(1)
})
