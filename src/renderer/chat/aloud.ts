/** W1920: one message at a time, whoever asked; with the voices of the Mac, that send nothing out. */
let reading = ''
/** What a voice says of a reading that was left is not heard. */
let turn = 0
const tell = new Set<() => void>()
const synth = (): SpeechSynthesis | undefined => window.speechSynthesis

export function listen(on: () => void): () => void {
  tell.add(on)
  // The Mac gives its voices a while after the window opens.
  synth()?.addEventListener('voiceschanged', on)
  return () => {
    tell.delete(on)
    synth()?.removeEventListener('voiceschanged', on)
  }
}
export const readingNow = (): string => reading

function voiceFor(locale: string): SpeechSynthesisVoice | undefined {
  const own = (synth()?.getVoices() ?? []).filter((v) => v.localService && v.lang.slice(0, 2) === locale.slice(0, 2))
  return own.find((v) => v.lang.replace('_', '-') === locale) ?? own[0]
}
export const hasVoice = (locale: string): boolean => voiceFor(locale) !== undefined

function now(key: string): void {
  reading = key
  tell.forEach((on) => on())
}
/** `key`: only if it is that one. */
export function hush(key = reading): void {
  if (reading === '' || key !== reading) return
  turn++
  synth()!.cancel()
  now('')
}
export function read(key: string, said: string[], locale: string): void {
  hush()
  const mine = ++turn
  said.forEach((words, i) => {
    const one = new SpeechSynthesisUtterance(words)
    one.voice = voiceFor(locale)!
    one.lang = one.voice.lang
    one.onerror = () => mine === turn && hush()
    if (i === said.length - 1) one.onend = () => mine === turn && now('')
    synth()!.speak(one)
  })
  now(key)
}
