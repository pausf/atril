# small-things · mr

Targets: mr

## Verification criteria

- **M107** When an MR's page is opened, from a notice, a card, the palette, its row or J/K, the keyboard focus shall be on its heading, unless it is in a dialog or a text field in sight.
  Proof: src/renderer/mr/openmr.test.ts an opened mr takes the focus
  Proof: src/renderer/mr/openmr.test.ts an opened mr leaves the focus of whoever types or has a dialog open
