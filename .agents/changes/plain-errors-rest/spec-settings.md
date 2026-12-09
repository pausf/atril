# plain-errors-rest — settings

## Verification criteria

- **S20** (amended) When the person saves a GitHub token, or a GitLab `https://` address and token, Atril shall check it against the forge's `/user` and store it only on a 2xx answer, then show the account name and never the token; on any other answer or a network failure it shall show S34's sentence, and for a GitLab address that is not `https://` «La dirección de GitLab debe empezar por https://» — storing nothing in all three.
  Proof: src/main/credentials/forge.test.ts a forge token is checked before it is stored
- **W657** If listing the repos, adding one from the folder picker or adding one by its path rejects, then the Repos card shall show a `Problem` — «No he podido leer tus repos.» / «No puedo enseñarte ni cambiar tus repos.», or «No he podido añadir el repo.» / «Tu lista de repos sigue como estaba.» — with «Volver a intentar», which repeats the same call, and the rejection folded as W654. Ceiling: one test holds the three calls.
  Proof: src/renderer/settings/repos.test.ts a rejected repos call is a problem with a retry
- **W658** If reading or saving the Jira connection rejects, then the Jira row shall show «No he podido leer tu conexión de Jira.» or «No he podido comprobar el token de Jira. No se ha guardado.» with the rejection folded under «Ver detalle» as W654, and no extra button («Guardar y comprobar» checks again, S34).
  Proof: src/renderer/settings/connections.test.ts a rejected jira call folds its detail
- **W662** When the Jira check gets a non-2xx answer, then main shall answer W150's sentence for Jira followed by «No se ha guardado.», with `HTTP <n>` as `detail`; and for a 401 or a 403 from Jira, GitHub or GitLab the check shall set `fix: 'token'` in place of W150's `fix: 'settings'`; `netProblem` itself and every other caller of W150 are unchanged. No sentence carries the status number. Ceiling: one test per service holds its statuses.
  Proof: src/main/credentials/check.test.ts a rejected jira token names the cause and points at the token page
  Proof: src/main/credentials/forge.test.ts a forge check failure names the cause and folds the code
- **W663** If the Keychain is not available when saving a token, then the store shall answer its sentence with `fix: 'keychain'`, and `settings.openKeychain` shall open macOS's Keychain Access (`open -b com.apple.keychainaccess`) and nothing else.
  Proof: src/main/credentials/store.test.ts refuses to save without keychain encryption
- **W664** When a connection row's error carries `fix: 'token'`, Ajustes shall show under it the row's own token button («Crear token en Atlassian», «Crear token en GitHub», «Crear token en GitLab»), which opens the same page as step 1; with `fix: 'keychain'` it shall show «Abrir Acceso a Llaveros», which calls `settings.openKeychain`; no other error shows a button there.
  Proof: src/renderer/settings/connections.test.ts a rejected token links to its token page
- **S34** (amended) If checking a GitHub or GitLab token gets an HTTP error or throws, then Ajustes shall show the W150 sentence for that forge — with «No se ha guardado.» after it — and the code under a folded «Ver detalle», never an exception name in the sentence; a 401 or a 403 shows the row's token button under it (W664), and no other fix button shows in Ajustes, where «Guardar y comprobar» already checks again. Jira keeps S32 for a thrown request and W662 for an HTTP status.
  Proof: src/main/credentials/forge.test.ts a forge check failure names the cause and folds the code
