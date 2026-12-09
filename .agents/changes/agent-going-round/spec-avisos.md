# agent-going-round — avisos

Targets: avisos

## Verification criteria

- **W935** Avisos shall show a `stuck` notice as «{work} está atascado» with its `detail` localised under it as V13 does, label its kind «Atascado» in the filter, (V13, V14), count it as an agent notice (V20) and mark it read when its work is opened (V21); `typeOf('stuck')` shall be `ask`, so the «Te pregunta» setting routes and mutes it (V9, V10).
  Proof: src/renderer/avisos/avisos.test.ts a stuck notice says its work is stuck
  Proof: src/main/avisos.test.ts a stuck notice follows the ask setting
- **V11** (amended) When a workspace's agent state changes to any state but `needs-you` and `done`, or it leaves the workspace list, Atril shall mark read every unread `ask`, `done`, `idle`, `stuck` and legacy `agent` notice of that workspace, and leave its other notices as they were; entering `done` marks nothing read. (Bug 1.)
  Proof: src/main/avisos.test.ts answered questions stop counting as unread
  Proof: src/main/status.test.ts entering done adds one done notice
- **V18** (amended) When Atril adds an `ask`, `done`, `idle` or `stuck` notice for a workspace that already has an unread `ask`, `done`, `idle`, `stuck` or legacy `agent` notice, it shall replace that notice (new kind, title, detail and time, unread, moved to the top) instead of adding another, so a workspace never holds more than one unread agent notice.
  Proof: src/main/avisos.test.ts one unread agent notice per workspace
- **V13** (amended) The Avisos screen shall show, under the title of an `ask`, `done` or `stuck` notice that has a `detail`, that text localised as the needs-you body is (S28), as plain text; a notice without `detail` shows its title alone. (Bug 4.)
  Proof: src/renderer/avisos/avisos.test.ts a question keeps what it asked
- **V20** (amended) The Avisos badge count shall be the number of workspaces with an unread agent notice (`ask`, `done`, `idle`, `stuck`, legacy `agent`) plus the other unread notices, counted once per notice (so with V18 it never exceeds one per workspace for agents). The count is computed in the window (`src/renderer/avisos/Avisos.tsx`).
  Proof: src/renderer/avisos/avisos.test.ts the badge counts what waits for you
- **V21** (amended) When the person opens a workspace (selects it in Trabajo or its notice), Atril shall mark read every unread `ask`, `done`, `idle`, `stuck` and legacy `agent` notice of that workspace. The window tells main through `avisos.seen(workspaceId)`.
  Proof: src/main/avisos.test.ts opening a work reads its agent notices
