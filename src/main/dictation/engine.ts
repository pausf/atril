/** DC4: the process that turns a recording into words, once: main ends it when it has answered. */
import { join } from 'node:path'

process.parentPort.once('message', async ({ data }: { data: { file: string; sound: Float32Array; vocabulary: string[] } }) => {
  try {
    const { artifactDir, TranscribeModel } = await import('transcribe-cpp')
    const dir = artifactDir()
    // In the packaged app it finds its library inside the archive, where macOS cannot open it.
    if (dir.includes('app.asar/')) process.env['TRANSCRIBE_LIBRARY'] = join(dir.replace('app.asar/', 'app.asar.unpacked/'), 'libtranscribe.dylib')
    const model = await TranscribeModel.load(data.file)
    process.parentPort.postMessage({ text: (await model.transcribe(data.sound, { vocabulary: data.vocabulary })).text.trim() })
  } catch (err) {
    process.parentPort.postMessage({ error: String(err) })
  }
})
