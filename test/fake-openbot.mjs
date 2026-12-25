// A stand-in for OpenBot's local scripts API, written from its documentation (docs/automation.md, 0.96.4).
// startFake({ dir }) writes url, token and headers in `dir` as it does; `.seen` keeps what was asked of it.
import { createServer } from 'node:http'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import console from 'node:console'
import process from 'node:process'
import { setTimeout } from 'node:timers'
import { URL } from 'node:url'

export async function startFake({ dir, agents = AGENTS(), thinkMs = 1500, fail = () => undefined }) {
  const token = randomBytes(24).toString('hex')
  const seen = [], deliveries = new Map(), byKey = new Map(), pending = new Map(agents.map((a) => [a.id, { prompts: [], approvals: [], browserTakeovers: [] }]))
  let port
  const server = createServer(async (req, res) => {
    const send = (code, body) => (res.writeHead(code, { 'Content-Type': 'application/json' }), res.end(JSON.stringify(body)))
    if (req.headers.origin !== undefined || req.headers.host !== `127.0.0.1:${port}`) return send(403, { error: 'forbidden' })
    if (req.headers.authorization !== `Bearer ${token}`) return send(401, { error: 'unauthorized' })
    let raw = ''
    for await (const c of req) raw += c
    const url = new URL(req.url, 'http://x').pathname
    let body = {}
    if (req.method === 'POST' && raw !== '') {
      if (!String(req.headers['content-type']).startsWith('application/json')) return send(415, { error: 'Content-Type must be application/json' })
      try { body = JSON.parse(raw) } catch { return send(400, { error: 'invalid JSON' }) }
    }
    seen.push({ method: req.method, url, body })
    // `fail(url)`: a status to answer instead, or 'cut' for a line that falls once it has arrived.
    const no = fail(url, seen)
    if (no === 'cut') return void res.socket.destroy()
    if (no) return send(no, { error: `no ${token}` })
    if (url === '/v1/agents') return send(200, agents.map((a) => ({ id: a.id, name: a.name, routines: a.routines.map(({ id, name, active }) => ({ id, name, active })) })))
    const [, id, what, rid, verb] = /^\/v1\/agents\/([^/]+)\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?$/.exec(url) ?? []
    const a = agents.find((x) => x.id === id)
    // One that no longer allows local scripts is not listed, and every route of it is refused.
    if (!a) return send(403, { error: 'Local scripts are not allowed for this agent' })
    const deliver = (answer) => {
      const d = { id: randomUUID(), status: 'queued', turnId: null, error: null, answer: null }
      deliveries.set(d.id, { ...d, agent: id })
      // 0: whoever holds `deliveries` moves them by hand.
      if (thinkMs > 0) {
        setTimeout(() => Object.assign(deliveries.get(d.id), { status: 'running', turnId: randomUUID() }), thinkMs / 3)
        setTimeout(() => Object.assign(deliveries.get(d.id), { status: 'completed', answer }), thinkMs)
      }
      return d.id
    }
    if (what === 'messages') {
      if (typeof body.text !== 'string' || body.text === '' || body.text.length > 100_000) return send(400, { error: 'text is required' })
      const key = `${id} ${body.clientMessageId}`
      if (!byKey.has(key)) byKey.set(key, { messageId: randomUUID(), deliveries: [{ id: deliver(a.answer(body.text)), recipientAgentId: id, status: 'queued', position: null }] })
      return send(202, byKey.get(key))
    }
    if (what === 'deliveries') {
      const d = deliveries.get(rid)
      if (!d || d.agent !== id) return send(404, { error: 'delivery not found' })
      return send(200, { ...d, agent: undefined })
    }
    if (what === 'profile') {
      if (Object.keys(body).some((k) => !['name', 'title', 'description'].includes(k))) return send(400, { error: 'unknown field' })
      Object.assign(a, body)
      return send(200, { id: a.id, name: a.name, title: a.title ?? '', description: a.description ?? '' })
    }
    if (what === 'instructions') {
      const file = () => ({ fileName: 'AGENTS.md', exists: a.text !== undefined, text: a.text ?? '' })
      if (req.method === 'GET') return send(200, file())
      if (typeof body.text !== 'string' || body.text.length > 32_000) return send(400, { error: 'text is required' })
      if (body.expected !== undefined && body.expected !== (a.text ?? '')) return send(409, { error: 'The file changed after you read it.' })
      a.text = body.text
      return send(200, file())
    }
    if (what === 'pending') return send(200, pending.get(id))
    if (what === 'prompts' || what === 'approvals') {
      const list = pending.get(id)[what], i = list.findIndex((p) => p.requestId === rid)
      if (i < 0) return send(409, { error: 'The request expired.' })
      list.splice(i, 1)
      return send(200, { ok: true })
    }
    if (what === 'routines') {
      if (rid === undefined && req.method === 'GET') return send(200, a.routines)
      if (rid === undefined) {
        const r = { id: randomUUID(), active: true, timezone: 'Europe/Madrid', name: body.name, instruction: body.instruction, trigger: { schedule: body.schedule } }
        a.routines.push(r)
        return send(201, r)
      }
      const r = a.routines.find((x) => x.id === rid)
      if (!r) return send(verb === 'run' ? 404 : 400, { error: 'routine not found' })
      if (verb === 'run' && r.skip) return send(202, { runId: randomUUID(), deliveryId: null, status: 'cancelled', reason: r.skip })
      if (verb === 'run') return send(202, { runId: randomUUID(), deliveryId: deliver(r.answer ?? 'Hecho.') })
      if ('active' in body) r.active = body.active
      return send(200, r)
    }
    send(404, { error: 'not found' })
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  port = server.address().port
  await mkdir(dir, { recursive: true, mode: 0o700 })
  for (const [name, text] of [['url', `http://127.0.0.1:${port}`], ['token', token], ['headers', `Authorization: Bearer ${token}`]]) await writeFile(join(dir, name), text, { mode: 0o600 })
  return { seen, pending, agents, deliveries, token, port, stop: async () => { server.closeAllConnections(); await new Promise((ok) => server.close(ok)); await rm(dir, { recursive: true, force: true }) } }
}

const AGENTS = () => [
  { id: 'agent-ada', name: 'Ada', text: '# Ada\n\nMira la CI antes de contestar.', answer: (t) => `He mirado **${t.slice(0, 60)}** y las pruebas pasan.\n\n- 412 en verde\n- 0 en rojo`, routines: [
    { id: 'r-dep', name: 'Dependencias', instruction: 'Mira si hay dependencias con fallos de seguridad', active: true, timezone: 'Europe/Madrid', trigger: { schedule: { kind: 'weekdays', time: '09:00' } }, answer: 'Dos dependencias con aviso.' },
    { id: 'r-week', name: 'Resumen de la semana', instruction: 'Resume lo fusionado', active: false, timezone: 'Europe/Madrid', trigger: { schedule: { kind: 'weekly', weekday: 5, time: '14:00' } } }] },
  { id: 'agent-otto', name: 'Otto', answer: () => 'Nada raro en shop-web.', routines: [] }
]
if (import.meta.url === `file://${process.argv[1]}`) console.log((await startFake({ dir: process.argv[2] })).port)
