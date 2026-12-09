# plain-errors-rest — skills

## Verification criteria

- **W656** If creating a skill rejects, then the «Nueva skill» dialog shall show a `Problem` «No he podido crear la skill.» / «No se ha creado nada.» with «Volver a intentar», which creates with the same name again, and the rejection folded as W654.
  Proof: src/renderer/skills/skills.test.tsx a rejected new skill is a problem with a retry
