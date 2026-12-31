import type { IpcMain } from 'electron'
import type { KeyKept } from '../preload/api'
import { isKeyName } from '../preload/key'
import type { Runner } from './run'

/** `security -i` cuts a line at 4 096 bytes and runs the rest as another command: twice this and the words around stay far from it. */
const KEY = /^[!-~]{1,1000}$/

/**
 * W1939: a key for the agent's own commands, in the person's login Keychain. It goes by the standard input, in
 * hexadecimal, and nothing `security` writes is passed on: it can repeat what it was given.
 */
export async function keepKey(name: string, key: string, replace: boolean, run: Runner): Promise<KeyKept> {
  if (!isKeyName(name) || !KEY.test(key)) return 'refused'
  const of = ['-a', 'atril', '-s', `atril-${name}`]
  if (!replace && (await run('security', ['find-generic-password', ...of], { secret: true })).code === 0) return 'taken'
  await run('security', ['-i'], { secret: true, input: `add-generic-password -U ${of.join(' ')} -X ${Buffer.from(key).toString('hex')}\n` })
  // It ends well also when that line failed.
  const back = await run('security', ['find-generic-password', ...of, '-w'], { secret: true })
  return back.code === 0 && back.stdout.trimEnd() === key ? 'kept' : 'failed'
}

export function serveKeys(ipc: Pick<IpcMain, 'handle'>, run: Runner): void {
  ipc.handle('atril:chat:key', (_e, name: unknown, key: unknown, replace: unknown) => keepKey(String(name), String(key), replace === true, run))
}
