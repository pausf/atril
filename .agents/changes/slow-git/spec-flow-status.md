# slow-git · flow-status

## Verification criteria

- **F48** (amended) At most forty workspaces shall have a watcher open; one more, asked, shall take the place of the least recently asked only if that one has not been asked for 30 s, and else shall have none and compute on each ask; closing or forgetting a workspace shall close its watcher and drop its saved answer.
  Proof: src/main/flow/quiet.test.ts watchers are bounded and close with their work
  Proof: src/main/reads.test.ts past forty works only those without a watcher are computed again
- **W1796** When reading the panel's boxes or its new tests fails, the panel shall keep what it showed and ask again at its next turn.
  Proof: src/renderer/flow/newtests.test.ts a read that fails keeps what was shown and is asked again
