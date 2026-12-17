#!/usr/bin/env node
// pnpm check [--fast]: typecheck, lint and both test projects side by side (W1323); --fast leaves out the slow project.
import { spawn } from 'node:child_process'
import console from 'node:console'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

export function steps(fast) {
  return [
    { name: 'typecheck node', cmd: ['pnpm', '-s', 'exec', 'tsc', '--noEmit', '-p', 'tsconfig.node.json'] },
    { name: 'typecheck web', cmd: ['pnpm', '-s', 'exec', 'tsc', '--noEmit', '-p', 'tsconfig.web.json'] },
    { name: 'lint', cmd: ['pnpm', '-s', 'lint'] },
    { name: 'test unit', cmd: ['pnpm', '-s', 'vitest', 'run', '--project', 'unit'] },
    ...(fast ? [] : [{ name: 'test slow', cmd: ['pnpm', '-s', 'vitest', 'run', '--project', 'slow'] }])
  ]
}

/** Starts every step at once; each result keeps its exit code, combined output and seconds. */
export function runAll(list, cwd = process.cwd()) {
  return Promise.all(
    list.map(
      ({ name, cmd }) =>
        new Promise((done) => {
          const started = Date.now()
          let out = ''
          const child = spawn(cmd[0], cmd.slice(1), { cwd, env: process.env })
          child.stdout.on('data', (b) => (out += b))
          child.stderr.on('data', (b) => (out += b))
          const end = (code) => done({ name, code, out, seconds: (Date.now() - started) / 1000 })
          child.on('error', (e) => ((out += String(e)), end(127)))
          child.on('close', (code) => end(code ?? 1))
        })
    )
  )
}

export function report(results) {
  const lines = results.map((r) => `${r.code === 0 ? 'ok  ' : 'FAIL'} ${r.name}  ${r.seconds.toFixed(1)} s`)
  const red = results.filter((r) => r.code !== 0)
  for (const r of red) lines.push('', `── ${r.name} (exit ${r.code}) ──`, r.out.trimEnd())
  lines.push('', red.length ? `red: ${red.map((r) => r.name).join(', ')}` : 'all green')
  return { text: lines.join('\n'), code: red.length ? 1 : 0 }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const started = Date.now()
  const { text, code } = report(await runAll(steps(process.argv.includes('--fast'))))
  console.log(`${text}\n(${((Date.now() - started) / 1000).toFixed(1)} s in all)`)
  process.exitCode = code
}
