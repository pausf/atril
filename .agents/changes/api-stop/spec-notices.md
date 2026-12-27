# A notice names the work as the sidebar does

Targets: notices

## Outcomes

Who reads a notice finds that work in the sidebar at a glance.

## Scope boundaries

- Out: renaming notices already kept.

## Verification criteria

- **V3** (amended) When an agent enters «te necesita» (once per entry, W15), Atril shall add a notice of kind `done` when the hook text starts with «Claude dice: » or is exactly «Claude ha terminado», and `ask` otherwise (starts with «Te pregunta: », is «Claude te necesita», is missing or anything else), titled with the work's name (its title, else its `jiraKey`, else the branch, as the sidebar names it (W1451)), linked to its workspace, and carrying the hook text as `detail` — except while Automático answers that wait by itself (W205, W206) or W199 shows it as working, when it adds none.
  Proof: src/main/notices.test.ts an agent that needs you is a notice
  Proof: src/main/notices.test.ts a question and an end of turn are different kinds
  Proof: src/main/status-lifecycle.test.ts automatic answers its own questions with the recommended option
