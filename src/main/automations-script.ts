import { spawn } from 'node:child_process'
import { stripVTControlCharacters } from 'node:util'
import type { Findings } from './automations-checks'
import { getLang, t } from './lang'
import { userHome } from './paths'

const LIMIT_MS = 5 * 60_000
const LINES = 50
const WIDTH = 300
/** What is kept of a line that does not end. */
const LONG = 4000

/** The groups of processes that go on. */
const going = new Set<number>()
function end(pid: number): void {
  try {
    process.kill(-pid, 'SIGKILL')
  } catch {
    // Nobody is left in it.
  }
}
/** AU41: with Atril. */
export function endScripts(): void {
  going.forEach(end)
}

const clean = (line: string): string => stripVTControlCharacters(line).replace(/\p{Cc}/gu, ' ').trim()

/** AU41, AU42: runs a text the person approved, or tries, and what it printed. */
export function runScript({ cwd, text, url, limitMs = LIMIT_MS }: { cwd: string; text: string; url?: string; limitMs?: number }): Promise<Findings> {
  return new Promise((resolve) => {
    const found: string[] = []
    let more = 0
    let rest = ''
    let errors = ''
    let late = false
    const take = (raw: string): void => {
      const line = clean(raw)
      if (line === '') return
      if (found.length < LINES) found.push(line.slice(0, WIDTH))
      else more++
    }
    const failed = (lines: string[]): void => resolve({ found: [], unread: [], failed: lines })
    // The text goes by a pipe of its own: by the standard input, a command that reads it would eat the script.
    const child = spawn('/bin/bash', ['/dev/fd/3'], {
      cwd,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe', 'pipe'],
      env: { PATH: process.env['PATH'], HOME: userHome(), LANG: getLang() === 'es' ? 'es_ES.UTF-8' : 'en_US.UTF-8', ...(url && { ATRIL_MR_URL: url }) }
    })
    const { pid } = child
    const timer = setTimeout(() => {
      late = true
      end(pid!)
    }, limitMs)
    child.on('error', (err) => {
      clearTimeout(timer)
      failed([err.message])
    })
    if (pid === undefined) return
    going.add(pid)
    const script = child.stdio[3] as NodeJS.WritableStream
    script.on('error', () => undefined)
    script.end(text)
    child.stdout!.setEncoding('utf8').on('data', (d: string) => {
      const lines = (rest + d).split('\n')
      rest = lines.pop()!.slice(0, LONG)
      lines.forEach(take)
    })
    child.stderr!.setEncoding('utf8').on('data', (d: string) => (errors = (errors + d).slice(-LONG)))
    // What it left behind would hold the pipes open.
    child.on('exit', () => {
      clearTimeout(timer)
      end(pid)
      going.delete(pid)
      // ponytail: one that left the group (`set -m`) lives on; it only stops being waited for. A sandbox would end it.
      setTimeout(() => child.stdio.forEach((s) => s?.destroy()), 1000).unref()
    })
    child.on('close', (code) => {
      take(rest)
      if (late) return failed([t('It took more than 5 minutes and I stopped it.')])
      if (code === 0) return resolve({ found: more ? [...found, t('and {n} more', { n: more })] : found, unread: [] })
      const said = errors.split('\n').map((l) => clean(l).replace(/^\/dev\/fd\/3: line (\d+): /, (_, n: string) => `${t('Line {n}', { n })}: `)).filter(Boolean).slice(-5).map((l) => l.slice(0, WIDTH))
      failed(said.length ? said : [t('It ended with code {code} and did not say why.', { code: code ?? '—' })])
    })
  })
}
