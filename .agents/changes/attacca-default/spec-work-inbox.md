# work-inbox

## Verification criteria

- **I6** (amended) When Start is confirmed, Atril shall launch `claude` with the bundled Libretto plugin,
  its hooks and the prompt `/libretto:libretto-attacca <KEY>`, or `/libretto:libretto-flow <KEY>` where Manual
  was chosen, in the new workspace's agent session — the plugin-namespaced name observed in box 4, because the
  bare command exists only where Libretto is installed globally.
  Proof: src/main/jira/start.test.ts start launches libretto with the key
- **W766** (amended) The Start dialog's «Lanza» line shall show exactly `/libretto:libretto-attacca <KEY>`, or `/libretto:libretto-flow <KEY>` while Manual is chosen, built in main by the prompt the start sends; it shall hold no `claude`, flag or path, whatever the repo, model, effort or lessons file. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/start.test.ts the shown command is the libretto command alone
