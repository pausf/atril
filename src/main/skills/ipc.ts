import { existsSync } from 'node:fs'
import { dirname } from 'node:path'
import type { IpcMain, Shell } from 'electron'
import type { PluginRequest, SkillCopy, SkillCreate, SkillFileRef, SkillRef, SkillSave, SkillSet, SkillTo } from '../../preload/api'
import { librettoDir } from '../agent'
import type { Runner } from '../run'
import { createSkill, readSkillFile, saveSkill } from './edit'
import { createPlugins } from './plugins'
import { listSkills, type RepoList } from './read'
import { createBin } from './trash'
import { createUsage } from './usage'
import { revealFile, setMany, setSkill } from './write'

/** Every channel of the Skills screen. */
export function registerSkills({ ipcMain, shell, run, repos }: { ipcMain: IpcMain; shell: Shell; run: Runner; repos: () => Promise<RepoList> }): void {
  const libretto = librettoDir()
  const usage = createUsage()
  const plugins = createPlugins({ run, repos, libretto })
  const bin = createBin({ trash: (path) => shell.trashItem(path), repos, libretto })
  void bin.empty()
  const id = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined)
  ipcMain.handle('atril:skills:list', (_e, repoId: unknown) => listSkills(id(repoId), repos, libretto))
  ipcMain.handle('atril:skills:usage', () => usage.read())
  ipcMain.handle('atril:skills:set', (_e, req: unknown) => setSkill(req as SkillSet, repos, libretto))
  ipcMain.handle('atril:skills:setMany', (_e, repoId: unknown, items: unknown) => setMany(id(repoId), items as SkillTo[], repos, libretto))
  ipcMain.handle('atril:skills:read', (_e, req: unknown) => readSkillFile(req as SkillFileRef, repos, libretto))
  ipcMain.handle('atril:skills:save', (_e, req: unknown) => saveSkill(req as SkillSave, repos, libretto))
  ipcMain.handle('atril:skills:create', (_e, req: unknown) => createSkill(req as SkillCreate, repos, libretto))
  ipcMain.handle('atril:skills:trash', (_e, ref: unknown) => bin.trash(ref as SkillFileRef))
  ipcMain.handle('atril:skills:untrash', (_e, undo: unknown) => bin.untrash(undo as string))
  ipcMain.handle('atril:skills:copy', (_e, req: unknown) => bin.copy(req as SkillCopy))
  ipcMain.handle('atril:skills:catalog', (_e, repoId: unknown) => plugins.catalog(id(repoId)))
  ipcMain.handle('atril:skills:plugin', (_e, req: unknown) => plugins.action(req as PluginRequest))
  ipcMain.handle('atril:skills:marketplace', (_e, req: unknown) => plugins.marketplace(req as { source: string; repoId?: string }))
  ipcMain.handle('atril:skills:plugin-terminal', (_e, req: unknown) => plugins.terminal(req as PluginRequest))
  ipcMain.handle('atril:skills:reveal', async (_e, ref: unknown) => {
    const file = await revealFile(ref as SkillRef, repos)
    if (existsSync(file)) shell.showItemInFolder(file)
    else void shell.openPath(dirname(file))
  })
}
