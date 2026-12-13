# work-report — workspaces

Targets: workspaces

## Verification criteria

- **W1043** While a work is selected and its flow names a change, the palette shall list the action «Copiar informe» («Copy report»; either language's words find it, W741) after W740's actions and before the works; with no work selected, or a selected work whose flow names no change, it is not listed. Running it shall show that work on Trabajo in «Uno», as opening its palette item does, open the panel drawer on a narrow window (W521), switch the panel to its Libretto tab and copy exactly as W1042's button does, whose «Copiado» or problem then shows on the «Cambio:» line; while a copy waits, running it still shows the work, the drawer and the tab but asks nothing more. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/report.test.ts the palette copies the selected work's report on its panel
- **W55** (amended) The palette shall list the five screens, the actions Nuevo trabajo, Nueva tarea, Actualizar MR, Marcar avisos leídos and Tutorial (W740's settings actions follow them, then W1043's when it applies; that clause is proved by W1043's proof), every workspace («{branch} · {repo}», W744, W745), every MR of the latest listing («{title} · {project}») and every Jira task already loaded («{key} {title}»); typing shall keep only the items whose text, or hidden search text in either language (W741, W746), contains every typed word, ignoring case and accents; the list shall show at most 50 after filtering (the first 50 with an empty box). (The proof asserts the screens, the actions, one item of each other kind with an empty box, a two-word query matching across accents and case, and 60 tasks cut to 50.)
  Proof: src/renderer/palette/palette.test.ts the palette filters by every word
