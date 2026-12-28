import { app, BrowserWindow, type IpcMain, session, shell, systemPreferences, utilityProcess } from 'electron'
import { join } from 'node:path'
import { guardPermissions } from '../permissions'
import { readRepos } from '../repos'
import { createHear } from './hear'
import { createModels } from './models'

/** Dictation: its models, its engine and who may use the microphone. */
export function serveDictation(ipc: Pick<IpcMain, 'handle'>): void {
  const windows = (): BrowserWindow[] => BrowserWindow.getAllWindows()
  guardPermissions(session.defaultSession, (contents) => windows().some((w) => w.webContents === contents), () => systemPreferences.askForMediaAccess('microphone'))
  const hear = createHear({
    fork: () => utilityProcess.fork(join(__dirname, 'dictation.js'), [], { serviceName: 'Atril dictation', stdio: 'ignore', allowLoadingUnsignedLibraries: true }),
    chosen: () => models.chosen(),
    projects: async () => (await readRepos()).map((r) => r.id)
  })
  const models = createModels({ fetch, prepare: hear.prepare, using: hear.using, changed: (state) => windows().forEach((w) => w.webContents.send('atril:dictation:changed', state)) })
  app.on('before-quit', hear.stopAll)
  ipc.handle('atril:dictation:get', () => models.state())
  ipc.handle('atril:dictation:download', (_e, id: unknown, use: unknown) => models.download(id, use))
  ipc.handle('atril:dictation:cancel', () => models.cancel())
  ipc.handle('atril:dictation:use', (_e, id: unknown) => models.use(id))
  ipc.handle('atril:dictation:remove', (_e, id: unknown) => models.remove(id))
  ipc.handle('atril:dictation:hear', (_e, sound: unknown) => hear.hear(sound))
  ipc.handle('atril:dictation:discard', () => hear.discard())
  ipc.handle('atril:dictation:privacy', () => shell.openExternal('x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone'))
}
