# sync-libretto-payload

Tracker: none

## The ask, verbatim

> en atril van habiendo cmbios de skills etc

Asked back: "¿Quieres que Atril coja automáticamente los cambios de skills de Libretto (en vez de sincronizarlos a mano en cada rama)…?" Answer: "si".

Asked again 21 Dec, the scope given with it:

> vale pues sigue hacia delante pero ten en cuenta esto [the BettaTech «Software Factory» notes: critical rules as deterministic code, not Markdown] es bastante importante para nuestro atril y libretto, y por cierto vigita libretto que se han hecho nueevas cosas actualiza atril con lo nuevo de libretto

## Reading

Atril bundles a copy of the Libretto payload (`resources/libretto`: skills, agents, commands), synced by hand from Libretto `main` (e.g. in `session-guard`) while Libretto keeps changing. Atril should pick those changes up without a manual sync per branch.

Seen 18 Dec while opening #63: `src/main/libretto-bundle.test.ts` «the synced skills match libretto» compares the bundle with the local `~/gitrepos/libretto-automata` checkout, so it goes red on `session-guard` every time Libretto lands a skill change (record-work 1.10 → 1.13).
