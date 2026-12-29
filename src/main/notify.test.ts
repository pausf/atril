import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Notice, NotifySettings } from '../preload/api'
import { NOTIFY_DEFAULTS } from './notices'
import { setLang } from './lang'
import { createNotifier, example, parseNcprefs, present, type NoticeLike, type NotifierDeps, type NotifyTarget, type Shown } from './notify'

const settings = (o: Partial<NotifySettings> = {}): NotifySettings => ({
  types: { ...NOTIFY_DEFAULTS, review: 'mac', cipass: 'mac', merged: 'mac', following: 'mac', opened: 'mac', comment: 'mac', idle: 'mac', radar: 'mac' },
  idleMinutes: 15,
  focus: true,
  group: false,
  quiet: { on: false, from: '19:00', to: '09:00', days: [] },
  ...o
})
let n = 0
const notice = (kind: Notice['kind'], o: Partial<Notice> = {}): Notice => ({ id: `n${n++}`, kind, at: 0, read: false, title: 'WEB-3535', ...o })
const mr = (kind: Notice['kind'], o: Partial<Notice> = {}): Notice => notice(kind, { title: 'Festivos por provincia', url: 'https://github.com/acme/web/pull/7', forge: 'github', ...o })

/** A fake Notification: what was built, and the handlers to fire as macOS would. */
class Fake {
  static made: Fake[] = []
  handlers: Record<string, (...a: unknown[]) => void> = {}
  shown = false
  constructor(readonly opts: Shown) {
    Fake.made.push(this)
  }
  on(event: string, cb: (...a: never[]) => void): void {
    this.handlers[event] = cb as (...a: unknown[]) => void
  }
  show(): void {
    this.shown = true
  }
  fire(event: string, ...a: unknown[]): void {
    this.handlers[event]?.(...a)
  }
}

const POD = { cluster: 'shop', ns: 'pay', of: 'Deployment/api', reason: 'CrashLoopBackOff' }
function notifier(o: Partial<NotifierDeps> & { s?: NotifySettings } = {}) {
  const calls = { read: [] as string[][], front: [] as Array<NotifyTarget | null>, external: [] as string[], replies: [] as Array<[string, string]>, reopened: [] as string[] }
  const deps: NotifierDeps = {
    make: (opts) => new Fake(opts) as unknown as NoticeLike,
    settings: async () => o.s ?? settings(),
    context: () => ({ focusOn: false, windowFocused: false }),
    markRead: (ids) => void calls.read.push(ids),
    front: (t) => void calls.front.push(t),
    openExternal: (u) => void calls.external.push(u),
    reply: async (a, text) => (calls.replies.push([a.id, text]), 'sent'),
    options: async () => 0,
    reopen: async (id) => (calls.reopened.push(id), {}),
    closable: async () => undefined,
    ...o
  }
  return { notifier: createNotifier(deps), calls }
}
const flush = (): Promise<void> => new Promise((r) => setImmediate(r))

beforeEach(() => {
  Fake.made = []
  setLang('es')
})
afterEach(() => {
  vi.useRealTimers()
  setLang('es')
})

describe('notify', () => {
  it('every type is titled by what it is about', () => {
    const work = { title: 'WEB-3535', repo: 'shop-web' }
    const cases: Array<[Notice, string, string]> = [
      [notice('ask', { ...work, detail: 'Te pregunta: ¿Uso la tabla del BOE?' }), 'WEB-3535 te pregunta', '¿Uso la tabla del BOE?'],
      [notice('ask', work), 'WEB-3535 te pregunta', 'Claude te necesita'],
      [notice('done', { ...work, detail: 'Claude dice: Plan listo.' }), 'WEB-3535 ha terminado su turno', 'Claude dice: Plan listo.'],
      [notice('ask', { ...work, detail: 'Se ha parado: has llegado al límite de Claude' }), 'WEB-3535 se ha parado', 'Se ha parado: has llegado al límite de Claude'],
      [notice('stuck', { ...work, detail: 'Atascado en pnpm test' }), 'WEB-3535 está atascado', 'Atascado en pnpm test'],
      [notice('stopped', work), 'WEB-3535 se ha parado', 'Su terminal se ha cerrado.'],
      [notice('idle', { ...work, vars: { m: 15 } }), 'WEB-3535 te espera', 'Desde hace 15 min. Solo te lo recuerdo una vez.'],
      [notice('qa', { ...work, vars: { p: 5, f: 1 } }), 'QA terminada en WEB-3535', '5 pasan, 1 falla.'],
      [notice('qa', { ...work, vars: { p: 1, f: 2 } }), 'QA terminada en WEB-3535', '1 pasa, 2 fallan.'],
      [notice('radar', { ...work, vars: { b: 'PF-4870', file: 'src/a.php', more: 0 } }), 'Dos trabajos tocan lo mismo', 'WEB-3535 y PF-4870 tocan src/a.php'],
      [notice('radar', { ...work, vars: { b: 'PF-4870', file: 'src/a.php', more: 2 } }), 'Dos trabajos tocan lo mismo', 'WEB-3535 y PF-4870 tocan src/a.php y 2 más'],
      [mr('review'), 'Te piden revisión', 'Festivos por provincia'],
      [mr('comment'), 'Comentario nuevo en tu MR', 'Festivos por provincia'],
      [mr('ci'), 'La CI falla en tu MR', 'Festivos por provincia'],
      [mr('cipass'), 'La CI vuelve a pasar', 'Festivos por provincia'],
      [mr('merged'), 'MR fusionada', 'Festivos por provincia'],
      [mr('closed'), 'MR cerrada', 'Festivos por provincia'],
      [mr('gone'), 'Ya no está abierta', 'Festivos por provincia'],
      [mr('following'), 'MR nueva en lo que sigues', 'Festivos por provincia'],
      [mr('opened'), 'Has abierto una MR', 'Festivos por provincia'],
      [notice('quota', { title: '', vars: { window: 'fiveHour', pct: 82, resetsAt: new Date(2026, 10, 12, 14, 0).toISOString() } }), 'Cuota de Claude al 80 %', '5 h al 82 % · se reinicia a las 14:00'],
      [notice('quota', { title: '', workspaceId: 'w1', vars: { work: 'WEB-1', share: 20 } }), 'WEB-1 ha gastado su parte de la semana', 'Ha usado el 20 % que le diste: sigue sin «Permanente».'],
      [notice('leave', { title: 'Merge an MR' }), 'Otra IA pide permiso', 'Fusionar una MR'],
      [notice('pod', { title: 'api', vars: POD }), 'api se ha caído', 'Se reinicia sin parar · pay · shop']
    ]
    // W177: a stuck agent's notice has no reply field.
    expect(present(notice('stuck', { ...work, detail: 'Atascado en pnpm test' })).hasReply).toBeFalsy()
    for (const [a, title, body] of cases) {
      const p = present(a)
      expect([p.title, p.body]).toEqual([title, body])
      expect(p.title).not.toBe('Atril')
      // A work's notification carries its repo; an MR's or the quota's does not need one.
      if (a.repo) expect(p.subtitle).toBe('shop-web')
    }
    // The seven-day window names its day.
    expect(present(notice('quota', { title: '', vars: { window: 'sevenDay', pct: 80, resetsAt: new Date(2026, 10, 12, 9, 0).toISOString() } })).body).toBe('7 días al 80 % · se reinicia el jueves')
    // The language of the moment (W48).
    setLang('en')
    expect(present(cases[0]![0]).title).toBe('WEB-3535 asks you')
    expect(present(cases[2]![0]).body).toBe('Claude says: Plan listo.')
  })

  it('ci offers to fix it with Claude', async () => {
    const { notifier: ntf, calls } = notifier()
    const a = mr('ci')
    await ntf.notify([a])
    const [f] = Fake.made
    expect(f!.opts.actions).toEqual([{ type: 'button', text: 'Arreglar con Claude' }])
    f!.fire('action', {}, 0)
    expect(calls.front).toEqual([{ kind: 'fixCi', url: a.url }])
    // A click opens the MR view.
    f!.fire('click')
    expect(calls.front.at(-1)).toEqual({ kind: 'mr', url: a.url })
  })

  it('a merged MR offers to close its work', async () => {
    const { notifier: ntf, calls } = notifier({ closable: async (a) => (a.branch === 'feat/uno' ? 'ws1' : undefined) })
    await ntf.notify([mr('merged', { branch: 'feat/uno' }), mr('closed', { branch: 'feat/otra' })])
    const [merged, closed] = Fake.made
    expect(merged!.opts.actions).toEqual([{ type: 'button', text: 'Cerrar su trabajo' }])
    expect(closed!.opts.actions).toBeUndefined()
    merged!.fire('action', {}, 0)
    expect(calls.front).toEqual([{ kind: 'close', id: 'ws1' }])
    // Clicking opens the MR in its forge, not the window.
    closed!.fire('click')
    expect(calls.external).toEqual(['https://github.com/acme/web/pull/7'])
    expect(calls.front).toHaveLength(1)
  })

  it('a stopped agent offers to reopen', async () => {
    const { notifier: ntf, calls } = notifier({ reopen: async (id) => (id === 'ws2' ? { error: 'La carpeta ya no existe.' } : {}) })
    await ntf.notify([notice('stopped', { workspaceId: 'ws1' }), notice('stopped', { title: 'OPS-4131', workspaceId: 'ws2' })])
    const [one, two] = Fake.made
    expect(one!.opts.actions).toEqual([{ type: 'button', text: 'Reabrir' }])
    one!.fire('action', {}, 0)
    two!.fire('action', {}, 0)
    await flush()
    // A refusal comes back as a Mac notification with its sentence.
    expect(Fake.made.slice(2).map((f) => [f.opts.title, f.opts.body, f.shown])).toEqual([['OPS-4131 no se ha podido reabrir', 'La carpeta ya no existe.', true]])
    one!.fire('click')
    expect(calls.front).toEqual([{ kind: 'workspace', id: 'ws1' }])
  })

  it('a refused numbered reply says why, not that the work is gone', async () => {
    const { notifier: ntf } = notifier({ reply: async () => ({ error: 'Ese agente ya no está esperando una respuesta.' }) })
    await ntf.notify([notice('ask', { workspaceId: 'w' })])
    Fake.made[0]!.fire('reply', {}, '2')
    await flush()
    expect(Fake.made[1]!.opts.title).toBe('WEB-3535: Ese agente ya no está esperando una respuesta.')
  })

  it('shown notifications stay referenced and bounded', async () => {
    const { notifier: ntf } = notifier({ max: 3, reply: async () => 'gone' })
    const a = notice('ask', { workspaceId: 'w' })
    await ntf.notify([a, notice('done'), notice('idle')])
    expect(ntf.held()).toBe(3)
    // Each way out lets go of it.
    Fake.made[1]!.fire('close')
    Fake.made[2]!.fire('click')
    expect(ntf.held()).toBe(1)
    // The «no se pudo enviar» notification is held too.
    Fake.made[0]!.fire('reply', {}, 'hola')
    await flush()
    expect(Fake.made[3]!.opts.title).toBe('WEB-3535: no se pudo enviar, ese trabajo ya no está')
    expect(ntf.held()).toBe(1)
    // Never more than the newest `max`.
    await ntf.notify([notice('ask'), notice('ask'), notice('ask'), notice('ask')])
    expect(ntf.held()).toBe(3)
  })

  it('a click opens what the notice is about', async () => {
    let t = 1000
    const { notifier: ntf, calls } = notifier({ now: () => t })
    const ask = notice('ask', { workspaceId: 'ws1' })
    const review = mr('review')
    const gone = mr('gone')
    await ntf.notify([ask, review, gone])
    const [fa, fr, fg] = Fake.made
    fa!.fire('click')
    fr!.fire('click')
    fg!.fire('click')
    expect(calls.front).toEqual([{ kind: 'workspace', id: 'ws1' }, { kind: 'mr', url: review.url }])
    expect(calls.external).toEqual([gone.url])
    // V12: each click marks its own notice read.
    expect(calls.read).toEqual([[ask.id], [review.id], [gone.id]])
    // A click within 1 s of a reply is ignored.
    await ntf.notify([notice('ask', { workspaceId: 'ws2' })])
    const f = Fake.made.at(-1)!
    f.fire('reply', {}, 'sí')
    t += 500
    f.fire('click')
    expect(calls.front).toHaveLength(2)
    expect(calls.replies.at(-1)?.[1]).toBe('sí')
  })
})

describe('notify grouping', () => {
  it('grouping lets one notice through every two minutes', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    vi.setSystemTime(new Date(2026, 10, 11, 12, 0))
    let ctx = { focusOn: false, windowFocused: false }
    let s = settings({ group: true })
    const { notifier: ntf, calls } = notifier({ s: undefined, settings: async () => s, context: () => ctx })
    const titles = (): string[] => Fake.made.map((f) => f.opts.title)

    // The first shows at once; the next ones inside 120 s are held.
    await ntf.notify([notice('ask', { title: 'WEB-3535', workspaceId: 'a' })])
    await ntf.notify([notice('ask', { title: 'SHOP-2630', workspaceId: 'b' })])
    await ntf.stopped([notice('stopped', { title: 'OPS-4131', workspaceId: 'c' }), notice('stopped', { title: 'PF-1', workspaceId: 'd' })])
    await ntf.notify([notice('ask', { title: 'APP-9', workspaceId: 'e' })])
    expect(titles()).toEqual(['WEB-3535 te pregunta'])
    await vi.advanceTimersByTimeAsync(119_000)
    expect(titles()).toHaveLength(1)
    // At 120 s they come as one, W179's stops one by one inside it; the list ends with « y {k} más».
    await vi.advanceTimersByTimeAsync(1_000)
    expect(Fake.made.slice(1).map((f) => [f.opts.title, f.opts.body])).toEqual([['4 agentes te necesitan', 'SHOP-2630, OPS-4131, PF-1 y 1 más']])
    // Its click opens Notices and marks every notice it carries read.
    Fake.made[1]!.fire('click')
    expect(calls.front).toEqual([{ kind: 'notices' }])
    expect(calls.read[0]).toHaveLength(4)

    // A single held notice shows as itself; a mix with an MR is «avisos nuevos».
    await ntf.notify([mr('review')])
    await vi.advanceTimersByTimeAsync(120_000)
    expect(titles().at(-1)).toBe('Te piden revisión')
    await ntf.notify([mr('ci')])
    await ntf.notify([notice('ask', { title: 'WEB-1', workspaceId: 'f' })])
    await vi.advanceTimersByTimeAsync(120_000)
    expect(Fake.made.at(-1)!.opts).toMatchObject({ title: '2 avisos nuevos', body: 'Festivos por provincia y WEB-1' })

    // At release each is routed again: one quieted meanwhile (focus in front) never reaches the Mac.
    const before = Fake.made.length
    await ntf.notify([notice('ask', { title: 'X', workspaceId: 'g' })])
    ctx = { focusOn: true, windowFocused: true }
    await vi.advanceTimersByTimeAsync(240_000)
    expect(Fake.made).toHaveLength(before)
    ctx = { focusOn: false, windowFocused: false }

    // «Agrupar» off: each at once.
    s = settings({ group: false })
    await ntf.notify([notice('ask', { title: 'Y' }), notice('ask', { title: 'Z' })])
    expect(titles().slice(-2)).toEqual(['Y te pregunta', 'Z te pregunta'])
    ntf.stop()
  })
})

describe('notify permission and test', () => {
  it('a fallen pod says what why and where', () => {
    const says = (vars: Notice['vars'], title = 'api') => present(notice('pod', { title, ...(vars && { vars }) }))
    expect(says({ ...POD, reason: '' })).toEqual({ title: 'api se ha caído', body: 'No llega a estar listo · pay · shop' })
    expect(says({ ...POD, reason: 'Weird' }).body).toBe('Weird · pay · shop')
    expect(says({ cluster: 'shop', trouble: 'silent' }, 'shop')).toEqual({ title: 'Nadie está vigilando shop', body: 'shop no responde.' })
    expect(says({ cluster: 'shop', trouble: 'signed-out' }, 'shop').body).toBe('Tu sesión en shop ha caducado.')
    expect(present(example('pod'))).toEqual({ title: 'payments se ha caído', body: 'Se reinicia sin parar · pay · shop' })
  })

  it('a stuck deployment says what and where', () => {
    expect(present(notice('pod', { title: 'api', vars: { cluster: 'shop', ns: 'pay', of: 'Deployment/api', stuck: 1 } }))).toEqual({ title: 'api no termina de desplegarse', body: 'pay · shop' })
  })

  it('what is ahead says what and when', () => {
    const says = (vars: object) => present(notice('pod', { title: 'api', vars: { cluster: 'shop', ns: 'pay', of: 'Deployment/api', ...vars } }))
    expect(says({ ahead: 'memory', minutes: 40 })).toEqual({ title: 'api se quedará sin memoria', body: 'En unos 40 min · pay · shop' })
    const due = new Date(2026, 11, 27, 4, 5).toISOString()
    expect(says({ ahead: 'late', due })).toEqual({ title: 'api no se ha ejecutado', body: 'Tocaba el 27 de diciembre a las 04:05 · pay · shop' })
    expect(says({ ahead: 'disk data-api-0', full: 93 })).toEqual({ title: 'api tiene el disco casi lleno', body: 'data-api-0 al 93 % · pay · shop' })
    const cert = (days: number) => says({ ahead: 'cert shop.example.com', days })
    expect([cert(3), cert(-1)]).toEqual([{ title: 'El certificado de shop.example.com caduca', body: 'api · En 3 días · pay · shop' }, { title: 'El certificado de shop.example.com ha caducado', body: 'api · pay · shop' }])
    expect([cert(1).body, cert(0).body]).toEqual(['api · En 1 día · pay · shop', 'api · Hoy · pay · shop'])
  })

  it("a click on a fallen pod's notice takes the window to it", async () => {
    const { notifier: ntf, calls } = notifier({ s: settings({ group: false }) })
    await ntf.notify([notice('pod', { title: 'api', vars: POD }), notice('pod', { title: 'shop', vars: { cluster: 'shop', trouble: 'silent' } })])
    Fake.made[0]!.fire('click')
    Fake.made[1]!.fire('click')
    expect(calls.front).toEqual([{ kind: 'pod', cluster: 'shop', ns: 'pay', of: 'Deployment/api' }, { kind: 'pod', cluster: 'shop' }])
  })

  it('several stops are one notice that opens them all', async () => {
    const { notifier: ntf, calls } = notifier({ s: settings({ group: false }) })
    const stops = [notice('stopped', { title: 'OPS-4131', workspaceId: 'c' }), notice('stopped', { title: 'PF-1', workspaceId: 'd' })]
    await ntf.stopped(stops)
    expect(Fake.made.map((f) => [f.opts.title, f.opts.body])).toEqual([['2 trabajos se han parado', 'OPS-4131 y PF-1']])
    Fake.made[0]!.fire('click')
    expect(calls.read).toEqual([stops.map((n) => n.id)])
    expect(calls.front).toEqual([{ kind: 'notices' }])
  })

  it('permission reads macOS notification flags', () => {
    const plist = (flags: number, id = 'dev.atril.app'): string =>
      `<?xml version="1.0"?><plist><dict><key>apps</key><array>` +
      `<dict><key>bundle-id</key><string>com.other.app</string><key>flags</key><integer>${0x2000000}</integer></dict>` +
      `<dict><key>auth</key><integer>7</integer><key>bundle-id</key><string>${id}</string><key>content_visibility</key><integer>0</integer><key>flags</key><integer>${flags}</integer></dict>` +
      `</array></dict></plist>`
    expect(parseNcprefs(plist(0x2000000 | 0x6), 'dev.atril.app')).toBe('allowed')
    expect(parseNcprefs(plist(0x6), 'dev.atril.app')).toBe('blocked')
    // Another app's flags never count for Atril; no entry, no flags or no XML is «no lo sé».
    expect(parseNcprefs(plist(0x6, 'com.someone.else'), 'dev.atril.app')).toBe('unknown')
    expect(parseNcprefs(plist(0x6).replace(/<key>flags<\/key><integer>6<\/integer>/, ''), 'dev.atril.app')).toBe('unknown')
    expect(parseNcprefs('', 'dev.atril.app')).toBe('unknown')
    expect(parseNcprefs('not xml at all', 'dev.atril.app')).toBe('unknown')
    // The bundle id is literal text, not a pattern.
    expect(parseNcprefs(plist(0x6, 'devXatrilXapp'), 'dev.atril.app')).toBe('unknown')
  })

  it('a test notice skips every rule and the feed', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
    const muted = settings({ group: true, quiet: { on: true, from: '00:00', to: '23:59', days: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] }, types: { ...NOTIFY_DEFAULTS, ask: 'mute', ci: 'mute' } })
    const { notifier: ntf, calls } = notifier({ s: muted, context: () => ({ focusOn: true, windowFocused: true }) })
    // Muted, quiet, in focus and right after another: still shown at once, every time.
    expect(await ntf.test('ask', async () => 'allowed')).toBe('shown')
    expect(await ntf.test('ci', async () => 'unknown')).toBe('shown')
    expect(Fake.made.map((f) => [f.opts.title, f.opts.body])).toEqual([
      ['WEB-3535 te pregunta', '¿Uso la tabla del BOE o la de la API?'],
      ['La CI falla en tu MR', 'Festivos por provincia en la fecha prometida']
    ])
    // Its click marks nothing read: it is in no feed.
    Fake.made[0]!.fire('click')
    expect(calls.read).toEqual([])
    // Blocked by macOS: it says so.
    expect(await ntf.test('quota', async () => 'blocked')).toBe('blocked')
    // Every type has an example.
    for (const type of Object.keys(NOTIFY_DEFAULTS) as Array<keyof typeof NOTIFY_DEFAULTS>) expect(await ntf.test(type, async () => 'allowed')).toBe('shown')
    expect(Fake.made.every((f) => f.opts.title && f.opts.title !== 'Atril')).toBe(true)
  })
})
