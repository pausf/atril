# themes

Tracker: none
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

- Q: the sheets are not in the repository; where do the values live? → A: in this table, and then in the stylesheet (from the spec reviewer)

| Theme | Spanish | Side | Four colours of its sheet | Main button |
|---|---|---|---|---|
| Vaudeville | Vodevil | light | #C82834 #2E5B9A #F4DFB0 #1D1B1A | red |
| Nocturne | Nocturno | dark | #E4EAF0 #5B7F9E #1F344D #DF7E2E | blue |
| Meadow | Pradera | light | #7DA65D #3778B5 #C69D48 #DDE8D0 | blue |
| Voxel | Vóxel | dark | #5D9B3A #8B5A2B #7444C4 #E57A28 | green |
| Harvest | Cosecha | light | #E8AD32 #4D8E34 #9E3E22 #2A4E85 | green |
| Sumi | Sumi | light | #2E9BE6 #C43628 #E5DCC7 #1C1915 | vermilion |
| Lagoon | Laguna | dark | #CBF5EE #2FA9B3 #1B5D55 #F0B85A | teal |
| Dune | Duna | light | #D8A267 #BF6736 #9E2B25 #F3E4CE | crimson |
| Fog | Niebla | dark | #E4E4E4 #969696 #4A4A4A #090909 | white |
| Heist | Golpe | dark | #E21836 #EE96A4 #FAF7F2 #0C0708 | red |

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
- **W1591** Settings, Appearance shall show a group «Theme» with twelve buttons, Original and Graphite first, each drawing a small window (sidebar with the three marks, sheet with its main button) from its own tokens and carrying its own `data-palette` and the `data-theme` it is worn with; when one is pressed the window shall wear it at once, `ui.set` shall get `{ palette }`, and it shall survive a restart.
  Proof: src/renderer/themes.test.ts a theme is worn on one press and remembered
- **W1592** While a one-sided theme is worn, the window's `data-theme` shall be that theme's side whatever the light and dark choice and the Mac say, and Appearance shall say «{theme} is always light» or «{theme} is always dark» in place of the Light, Dark and Auto buttons, whose group is now named «Light or dark».
  Proof: src/renderer/themes.test.ts a one-sided theme ignores light and dark
- **W1593** When light, dark or auto is asked for from the command palette while a one-sided theme is worn, Atril shall go back to Original with that choice, in one `ui.set` call.
  Proof: src/renderer/themes.test.ts light and dark from the palette leave a one-sided theme
- **W1594** The filled buttons (`.btn.p`, the chat's `.send` and the code panel's) shall be painted with `--main` and `--on-main`, which are `--text` and `--on-text` in Original and Graphite; `.btn.p` has its border in `--main` too.
  Proof: src/renderer/themes.test.ts the main button wears the theme
- **W1595** The count of lines changed and the letter of each file, in the Libretto panel and in Code, shall be written with `--ok-text`, `--you-text` and `--bad-text`, readable on every theme; the big view of the code, dark in all, keeps the editor's own.
  Proof: src/renderer/themes.test.ts the counts of a change are read on light themes
- **W1596** While a theme card has the keyboard's focus, its outline shall take the colour of the theme worn, not the card's own.
  Proof: src/renderer/themes.test.ts the focus on a card is drawn in the colour of the window
- **W73** (amended) Ajustes → Apariencia shall offer «Original» and «Grafito» among the themes of W1591 as pressed-state buttons, above the light and dark choice; the choice sets `data-palette` in the click itself and is kept in `ui.json`, and main reads an unknown stored value as Original.
  Proof: src/renderer/theme.test.ts the palette is chosen in appearance and remembered
- **W35** (amended) The colour blocks are `:root` (answering also to `[data-theme='light']`), `[data-theme='dark']`, Grafito's two and one per theme of W1589; Light, Dark and Auto are offered while the theme worn has both sides (W1592).
  Proof: src/renderer/theme.test.ts theme follows the choice and the system
- **W1305** (amended) A selector list made only of the token selectors is a token block too.
  Proof: src/renderer/theme.test.ts colour literals live only in the token blocks
- **W742** (amended) The light, dark and auto items call `ui.set({ theme })`; while a one-sided theme is worn they add `palette: 'original'` (W1593), which is what Settings offers there by its cards (W57).
  Proof: src/renderer/palette/palette.test.ts theme palette and language items set their value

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

- [x] one theme to choose, worn and remembered, and the ten readable · Closes: W1589, W1590, W1591, W1592, W1593, W1594, W1595, W1596, AU19, W35, W73, W742, W1305
  Evidence: the ten themes driven in the real app, 1240x800 and Settings at 900x520; pnpm check green · Mutation: themes.ts 100.0% (13/13), Appearance.tsx 100.0% (36/36), Ajustes.tsx 100.0% (11/11), Tour.tsx 100.0% (5/5)

## Spec review

Cold spec-reviewer, 2026-12-25: seven findings, all taken: the table of sheets, W35, W1305, W742 and W73 amended, the group renamed,
what a card draws said, and the two boxes made one, because the first could not be used without the second.

## Review findings

Cold work-reviewer, 2026-12-25: three findings, all fixed, the two of the stylesheet red first; one lesson each.

- should-fix · sometimes · sticks: The focus of a card used the card's own ring, drawn on the window: 1.68:1 at worst. Fixed; «the focus on a card is drawn in the colour of the window».
- nit · always · sticks: The main button kept a border in the text's colour. Fixed; «the main button wears the theme».
- nit · rare · sticks: No test kept a new theme in `ui.json`. Added; «keeps the palette and reads an unknown one as the original».

Found by driving the app: the counts of a change were pale on every light theme, Original too (W1595).

Found by the gates: automations read a run as finished before it was kept, a race already in main (AU19, `spec-automations.md`). Red first, fixed with one line.
