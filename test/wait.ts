// The real clock, taken when the file loads: a test can hold the time and still wait for something real.
const later = setTimeout
const real = performance.now.bind(performance)

/** W1563, W1564: waits for `read` to satisfy `done`; the limit is only met when something is broken, so it is long. */
export async function until<T>(read: () => T | Promise<T>, done: (v: T) => boolean = Boolean, { ms = 15_000, every = 25, now = real } = {}): Promise<T> {
  const start = now()
  for (;;) {
    const v = await read()
    if (done(v)) return v
    if (now() - start > ms) throw new Error(`nothing after ${ms} ms; last seen: ${JSON.stringify(v)}`)
    await still(every, 'between two readings')
  }
}

/** One turn of the event loop: whatever hangs only from promises already resolved has run. */
export const turn = (): Promise<void> => still(0, 'one turn')

/**
 * ponytail: a fixed wait, for a folder watcher that must stay silent: macOS never says «no more events». An event later
 * than `ms` is missed; a watcher that says it is up to date would replace it. W1562 lists who may use it.
 */
export const still = (...[ms]: [ms: number, why: string]): Promise<void> => new Promise((r) => later(r, ms))
