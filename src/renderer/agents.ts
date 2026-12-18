import { useEffect, useState } from 'react'
import type { ActivityLine, AgentState, FlowStage, WorkspaceView } from '../preload/api'

/** Every workspace's state file, following `status.onChange`. */
export function useAgentStates(): Record<string, AgentState> {
  const [states, setStates] = useState<Record<string, AgentState>>({})
  useEffect(() => {
    void window.atril.status.list().then(setStates)
    return window.atril.status.onChange((id, state) => setStates((s) => ({ ...s, [id]: state })))
  }, [])
  return states
}

/** Without a state file, a live tmux session counts as working. */
/** W313: a merged work is done, whatever its agent says. */
export const stateOf = (states: Record<string, AgentState>, w: WorkspaceView): AgentState =>
  w.merged ? 'done' : (states[w.id] ?? (w.alive ? 'working' : 'stopped'))

/** W700: nothing runs there any more, so its subagents were cut; a merged work with no session too. */
export const isStopped = (states: Record<string, AgentState>, w: WorkspaceView): boolean =>
  stateOf(states, w) === 'stopped' || (w.merged === true && !w.alive)

/** The newest activity line of every workspace that has one. */
export function useLatestActivity(): Record<string, ActivityLine> {
  const [latest, setLatest] = useState<Record<string, ActivityLine>>({})
  useEffect(() => {
    void window.atril.activity.latest().then(setLatest)
    return window.atril.activity.onChange((id, lines) =>
      setLatest((l) => {
        const next = { ...l }
        if (lines[0]) next[id] = lines[0]
        else delete next[id]
        return next
      })
    )
  }, [])
  return latest
}

/** One flow.get per workspace, then following onChange; a missing key means not loaded yet. */
export function useFlows(ids: string[]): Record<string, FlowStage | null> {
  const [map, setMap] = useState<Record<string, FlowStage | null>>({})
  const key = ids.join(',')
  useEffect(() => {
    let live = true
    const pushed = new Set<string>()
    for (const id of key ? key.split(',') : [])
      void window.atril.flow.get(id).then((f) => live && !pushed.has(id) && setMap((m) => ({ ...m, [id]: f })))
    const off = window.atril.flow.onChange((id, f) => {
      pushed.add(id)
      setMap((m) => ({ ...m, [id]: f }))
    })
    return () => {
      live = false
      off()
    }
  }, [key])
  return map
}

/** W224: the sidebar's order, «Trabajo en marcha» then «Terminados»; nothing the agents do moves a card. */
export const overviewOrder = (workspaces: WorkspaceView[]): WorkspaceView[] => [...workspaces.filter((w) => !w.merged), ...workspaces.filter((w) => w.merged)]
