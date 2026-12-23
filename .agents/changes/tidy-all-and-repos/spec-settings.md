# tidy-all-and-repos · settings

Targets: settings

## Outcomes

- In Ajustes → Repos the button that removes a repo is the last and the least prominent of its row.

## Verification criteria

- **S35** (amended) Each repo row shall offer «Quitar el repo» as the last of its buttons, drawn as a quiet link (`linklike`) and not as a pill; a refusal shows under the row as a problem with «Cerrar aviso».
  Proof: src/renderer/settings/repos.test.ts any repo can be removed and a refusal can be dismissed
