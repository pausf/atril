const RATE = 16_000
export const LONGEST_S = 5 * 60

export interface Recording {
  /** How loud it is now, from 0 to 1. */
  level(): number
  /** Ends it and gives what was said, at 16 kHz and with one channel. */
  stop(): Promise<Float32Array>
  discard(): void
}

/** DC8: the sound lives in memory only. */
export async function record(): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const shut = (): void => stream.getTracks().forEach((track) => track.stop())
  try {
    const context = new AudioContext({ sampleRate: RATE })
    const ear = context.createAnalyser()
    context.createMediaStreamSource(stream).connect(ear)
    const recorder = new MediaRecorder(stream)
    const pieces: Blob[] = []
    recorder.ondataavailable = (e) => void pieces.push(e.data)
    // From the start: if the microphone is unplugged it ends by itself.
    const ended = new Promise<void>((r) => (recorder.onstop = () => r()))
    recorder.start()
    const discard = (): void => {
      shut()
      void context.close()
    }
    const now = new Float32Array(ear.fftSize)
    return {
      level() {
        ear.getFloatTimeDomainData(now)
        // Somebody speaking is about 0.1.
        return Math.min(1, 6 * Math.sqrt(now.reduce((sum, x) => sum + x * x, 0) / now.length))
      },
      async stop() {
        if (recorder.state !== 'inactive') recorder.stop()
        try {
          await ended
          const sound = await context.decodeAudioData(await new Blob(pieces).arrayBuffer())
          return sound.getChannelData(0).slice(0, LONGEST_S * RATE)
        } finally {
          discard()
        }
      },
      discard
    }
  } catch (err) {
    shut()
    throw err
  }
}
