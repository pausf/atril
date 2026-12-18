# sync-libretto-payload

Tracker: none
Queued: 2026-12-18

## The ask, verbatim

> en atril van habiendo cmbios de skills etc

Asked back: "¿Quieres que Atril coja automáticamente los cambios de skills de Libretto (en vez de sincronizarlos a mano en cada rama)…?" Answer: "si".

## Reading

Atril bundles a copy of the Libretto payload (`resources/libretto`: skills, agents, commands), synced by hand from Libretto `main` (e.g. in `session-guard`) while Libretto keeps changing. Atril should pick those changes up without a manual sync per branch.
