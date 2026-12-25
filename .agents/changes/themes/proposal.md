# themes

Tracker: none
Queued: 2026-12-24
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> temas para atril, porque ahora solamente está en blanco y en negro, pero no me convence mucho. O sea, muéstrame como una
> pantalla donde pueda haber temas. Y esto enséñamelo antes en el boceto.

> (ten colour sheets) mete estos temas en atril

> me encantan los temas

- 2026-12-25: the second ask came with ten sheets of four colours each, and the last one after seeing the ten on a sample page.
  The first plan (day and night themes, a separate colour for buttons) is dropped: he chose these ten.

## Decision log

### Session 2026-12-25

- Q: replace the two palettes, or join them? → A: join them: «Original» and «Grafito» stay (assumed)
- Q: does each theme have a light and a dark side? → A: no, each sheet is one ground; its theme is always light or always dark (assumed)
- Q: names → A: names of Atril's own; no game's name, logo or picture in the repository, which is public (assumed)
- Q: do the state colours change? → A: yes, and the four stay apart from each other in every theme, as on the page he liked

## Outcomes

- Settings, Appearance shows twelve cards: Original, Graphite and ten themes, each drawn in its own colours. One press wears it.
- The choice is kept, and the whole window wears it, main buttons included.
- A theme that is only light or only dark says so instead of offering a choice that would do nothing.

## Scope boundaries

In: ten sets of colour tokens, the cards, the token of the main button, what the light and dark commands do with a one-sided theme.

Out:
- Pictures, textures, fonts or sounds.
- Themes made by the person, and a different theme by day and by night.
- The document editor and Jira's colours, the same in all.
- A command per theme in the command palette: the cards show what a name cannot.

## Constraints

- Colours live only in token blocks (W1305). A theme only overrides tokens that exist.
- Every pair of W72's contrast proof reaches 4.5:1 in every theme.
- `Palette` is stored in `ui.json`: a value an older Atril does not know falls back to Original there, as today.

## Prior decisions

- A theme is a palette with one side. It is the `data-palette` that exists already, not a second mechanism beside it.
- A card wears its theme by carrying `data-palette` and `data-theme` itself, so a preview can never differ from the theme.
- `--main` and `--on-main` are the main button's colours. In Original and Graphite they are `--text` and `--on-text`, as before.

## Task breakdown

- The ten token sets, with the contrast and the distance between states proved.
- The cards, the stored choice and the one-sided rule.

## Verification criteria

- **W1589** The stylesheet shall hold one token block for each of the ten themes vaudeville, nocturne, meadow, voxel, harvest, sumi, lagoon, dune, fog and heist, which overrides only tokens of `:root`, and every text and background pair of W72's proof, plus `--on-main` on `--main`, shall reach 4.5:1 in it.
  Proof: src/renderer/themes.test.ts every theme keeps its texts readable
- **W1590** In each of the ten themes `--run`, `--you`, `--ok` and `--bad` shall be four colours at least 0.08 apart from each other in OKLab, and each shall reach 3:1 on `--win`, `--card` and `--rail`.
  Proof: src/renderer/themes.test.ts the four states stay apart in every theme
- **W1591** Settings, Appearance shall show a group «Theme» with twelve buttons, Original and Graphite first, each carrying its own `data-palette` and the `data-theme` it is worn with; when one is pressed the window shall wear it at once, `ui.set` shall get `{ palette }`, and it shall survive a restart.
  Proof: src/renderer/themes.test.ts a theme is worn on one press and remembered
- **W1592** While a one-sided theme is worn, the window's `data-theme` shall be that theme's side whatever the light and dark choice and the Mac say, and Appearance shall say «{theme} is always light» or «{theme} is always dark» in place of the Light, Dark and Auto buttons.
  Proof: src/renderer/themes.test.ts a one-sided theme ignores light and dark
- **W1593** When light, dark or auto is asked for from the command palette while a one-sided theme is worn, Atril shall go back to Original with that choice, in one `ui.set` call.
  Proof: src/renderer/themes.test.ts light and dark from the palette leave a one-sided theme
- **W1594** The main button (`.btn.p`) shall be painted with `--main` and `--on-main`, which are `--text` and `--on-text` in Original and Graphite.
  Proof: src/renderer/themes.test.ts the main button wears the theme
- **W73** (amended) Ajustes → Apariencia shall offer «Original» and «Grafito» among the themes of W1591 as pressed-state buttons, above the light and dark choice; the choice sets `data-palette` in the click itself and is kept in `ui.json`.
  Proof: src/renderer/theme.test.ts the palette is chosen in appearance and remembered

## Approach

### Summary

Ten more values of `Palette`, ten token blocks, and a grid of cards instead of two buttons.

### Technical context

`src/preload/themes.ts` (new) lists the palettes with their side; `src/main/ui.ts` validates with it; `src/renderer/ui.tsx`
works out `data-theme` from it; `Appearance.tsx` draws the cards; `styles.css` gets the blocks. Tests in `src/renderer/themes.test.ts` (new) and `src/main/ui.test.ts`.

### The approach

Token values come from the ten sheets, moved toward black or white only as far as contrast asks. `:root`'s block also
answers to `[data-theme='light']`, so a light card inside a dark window finds its tokens.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A day theme and a night theme | twice the choices, and he asked for these ten |
| Values worked out in the window with `color-mix` | contrast could not be proved by reading the file |
| A drawn thumbnail per theme | it would age apart from the theme |

### Risks

| Risk | What catches it |
|---|---|
| A state drawn with a fixed pair that a theme breaks | W1589 over every pair, and a drive of the app in the ten |
| Red main button read as danger | the button's words; failure always carries its icon and its word |

### Validation and rollback

`pnpm check`, mutation, and the real app in the ten themes. One revert; a stored theme then reads as Original.

### Complexity deliberately kept

None.

## Checklist

- [ ] the ten themes, readable and with their states apart · Closes: W1589, W1590, W1594
- [ ] the cards, the choice kept and the one-sided rule · waits on box 1 · Closes: W1591, W1592, W1593, W73
