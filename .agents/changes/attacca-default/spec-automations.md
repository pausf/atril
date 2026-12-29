# automations

## Verification criteria

- **AU11** (amended) When a task is left in line, main shall keep it in `line.json` with an id, its text of 1 to 2000 characters, its project, its branch, model, effort and mode (automatic unless it says `false`), 50 waiting at most and no two of a project with the same branch, and refuse anything else, a branch name git would not take among it, saying what is wrong; a task that waits shall be able to go up, go down and be removed. A file it cannot parse shall be set aside with another name and never written over. Those that had their turn shall stay in it, the newest 50. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts a task in line is kept only when it is whole
- **W1731** When the line opens a task kept without a mode (left before Automatic was the default), or one that had no turn is put back in line, Atril shall keep it Manual.
  Proof: src/main/automations-start.test.ts a task left in line before the default stays manual
  Proof: src/renderer/automations/line.test.tsx a task put back keeps its mode
