# slow-git · flow-status

## Verification criteria

- **F48** (amended) At most forty workspaces shall have a watcher open; one more, asked, shall take the place of the least recently asked only if that one has not been asked for 30 s, and else shall have none and compute on each ask; closing or forgetting a workspace shall close its watcher and drop its saved answer.
  Proof: src/main/flow/quiet.test.ts watchers are bounded and close with their work
  Proof: src/main/reads.test.ts past forty works only those without a watcher are computed again
- **W1796** When reading the panel's boxes or its new tests fails, the panel shall keep what it showed and ask again at its next turn.
  Proof: src/renderer/flow/newtests.test.ts a read that fails keeps what was shown and is asked again
- **W1126** (amended) An `{ error, detail }` answer, or an ask that rejects (then with «No he podido leer las pruebas nuevas de este trabajo.» and the rejection's text as `detail`), shall show in that section's place a `Problem` with main's text, «Sus puntos rojo y verde no se ven hasta que se lean.», «Volver a intentar», which asks main again at once even while a poll's ask is pending (only the newest ask's answer shows), and `detail` under «Ver detalle»; the next answer replaces it: with files, by the list; with no files or `null`, by nothing. While a list is on screen, an error or a rejection shall leave it there. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/newtests.test.ts a failed listing shows a problem that retries
  Proof: src/renderer/flow/newtests.test.ts an error then a null answer leaves nothing, and a rejected ask is a problem
  Proof: src/renderer/flow/newtests.test.ts volver a intentar asks at once even while a poll ask is pending
  Proof: src/renderer/flow/newtests.test.ts a list on screen outlives an answer that git could not give
