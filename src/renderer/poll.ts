/**
 * Asks every `every` ms with the window in sight and at once on coming back; hidden, every `hiddenEvery` or not at all.
 * Without `every` it only asks on coming back. `back` says that it is that one. Returns how to stop it.
 */
export function poll(ask: (back: boolean) => void, every: number | undefined, hiddenEvery?: number): () => void {
  let timer: ReturnType<typeof setInterval> | undefined
  const wait = (): void => {
    clearInterval(timer)
    const ms = document.hidden ? hiddenEvery : every
    timer = ms === undefined ? undefined : setInterval(() => ask(false), ms)
  }
  const turned = (): void => {
    wait()
    if (!document.hidden) ask(true)
  }
  wait()
  document.addEventListener('visibilitychange', turned)
  return () => {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', turned)
  }
}
