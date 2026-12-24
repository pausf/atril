# avisos

Targets: avisos

## Verification criteria

- **V9** If a notice's type is set to «Nada» (`mute`), then Atril shall neither store it in Avisos nor show it on the Mac, while still updating every reference V1, V16 and V17 compare against (so unmuting never fires a stale difference); `merged`, `closed` and `gone` follow the `merged` setting, and while it is `mute` W184 asks no forge, unless an automation is on for a merged MR. What a muted notice would have told still reaches the automations (AU3). (amended)
  Proof: src/main/avisos.test.ts a muted type is neither stored nor shown
- **V26** The type `auto`, «Automatizaciones», shall go to the Mac by default; its notice shall carry the automation's name, its project and what it found, and pressing it, in Avisos or on the Mac, shall open that run in «Ejecuciones».
  Proof: src/main/avisos.test.ts an automation leaves its notice
  Proof: src/renderer/automations/automations.test.tsx its notice opens the run
