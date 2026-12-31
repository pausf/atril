# The factory as pieces, with the list beside it

Targets: skills
Durable decisions: the three in Prior decisions below

## The ask

"Que la fábrica el diseño sea más visual, lo de las skills" · "Piensa que cada vez que se instale una skill tendrás que recolocar" · "Me gusta las piezas, pero también que se pueda ver listado para desactivar, activar" · "No me gustan los iconos de música" · "Adelante" (Pau, 2026-12-31), over a sketch he could press.

## The reading

The path of a task is a row of small boxes and labels. He wants to see big pieces with their skills plugged in, and to turn any on or off right there without going to another tab. And a skill just installed has to take its place in sight; today those that come in a plugin, which is what «To install» installs, are not in the path at all.

## Decision log

### Session 2026-12-31
- Q: belt, metro, pieces, score or stands? → A: the pieces
- Q: how are they turned on and off? → A: a list beside, with a switch each
- Q: a note as the mark of each one? → A: no icons of music; its first letter
- Q: what does a press on a plugged one do? → A: turns it off or on, when it has a switch of its own; one of a plugin or of Libretto opens its detail (assumed)
- Q: and the skills of a plugin? → A: they are plugged in too, and are turned on or off with their plugin, from its row in the list (assumed)
- Q: and one turned off, does it go last? → A: not while it is in sight: it stays where it was pressed (assumed, after the cold reading)
- Q: "cada vez que instala una skill, se replantea" → A: yes, also one installed outside Atril: it is read again on coming back to the window
- Q: one that landed in the wrong step? → A: its step is chosen by hand and kept in this Mac (assumed)

## Outcomes

- One sees the ten pieces, with what is plugged into each and the works that are there.
- One turns a skill off in the list and sees it come unplugged in its piece.
- One installs a skill and sees it, marked as new, in its step; and moves it when it is not that one.

## Scope boundaries

In: «Factory» with the dock. Out: the usual design, «Installed» and «To install», the phone, dragging a skill from one piece to another, turning on or off one skill of a plugin, telling a step what to run.

## Constraints

- A write goes the way of today: the first asks (K16), a failure says so (K17), what is locked is not pressed (K47).
- Nothing has a place of its own: more in a piece pushes what is below, and no name is on top of another.
- Colour is never the only sign of what is off or new.
- The keyboard reaches everything, and turning one does not lose its focus.

## Prior decisions

- The step of a skill is worked out from its words (K54); what the person chose wins over it, and is kept in `ui.json`, never in the skill.
- What is new is what the person has not had in front in this screen, kept by its name: the date of a file is that of its copy, not of its install.
- The factory has the skills of plugins, which K56 left out: they are what is installed.

## Task breakdown

- the pieces with what is plugged in, and the list with its switches
- what is new, and its step chosen by hand

## Verification criteria

- **K55** (amended) While the design is the dock, Skills shall open on «Factory», before «Installed» and «To install» (K45), and the arrows shall move among the three. It shall hold ten steps in order: Libretto's eight (K46) with `review-spec` after `write-tasks` and `create-pull-request` last, each with its plain name, and «Your yes» in the one that reads the contract. A step whose skill is missing or broken shall be drawn as stepped over and say that it is missing. It shall have a search of its own (K59), apart from the one of the other two (K45), which «/» (K43) and what is deleted (K49) shall take the focus to while the factory is in sight; it shall have neither the filters nor the order. In the usual design there shall be no «Factory».
  Proof: src/renderer/skills/factory.test.tsx with the dock the ten steps are a path
  Proof: src/renderer/skills/factory.test.tsx the usual design opens on the list
- **K56** (amended) Each step shall have plugged in the personal and project skills and commands, and those of the plugins that are on, that help in it (K54) and that are neither shadowed nor broken: those on (K5), then «Only when you call it», then those off, and in each the ones with most uses in 30 days first (K37) and then by name, or by name while the use is not known; that order shall be the one there was when the factory came in sight, so that one turned on or off does not move; four at most and how many more, a press on which leaves only that step in the list (K59). Each shall have its first letter and its name; one that is not on shall say how it is in words, and one that is off shall be drawn unplugged. The pieces of Libretto that are not steps, and those that help in all, shall be in «In every step», in the same way. A press on one whose switch (K47) can be pressed shall do what the switch does; a press on any other shall open its detail (K7).
  Proof: src/renderer/skills/factory.test.tsx each step has what helps in it
  Proof: src/renderer/skills/factory.test.tsx one turned off comes unplugged in its place
  Proof: src/renderer/skills/factory.test.tsx a press on one with no switch opens its detail
- **K58** Each step shall be a piece with its number, its icon, its plain name and the works in it (K57), joined to the next one of its row; a piece with works shall stand out and carry their names, and one of more than two lines shall be cut there and have it whole as its title. While the Skills screen itself, not the window, is 1180 px wide or more the pieces shall be in rows of five with the list beside them; narrower, in as many as fit, five at most, with the list below. «In every step» shall be under all the pieces. All the pieces of a row shall be as tall as the tallest, and nothing shall go past the width of the screen.
  Proof: src/renderer/skills/factory.test.tsx the ten pieces have their icon and their works
  Proof: src/renderer/look.test.ts the pieces go in rows and the list below when narrow
- **K59** With the pieces there shall be a list of all that K56 puts in them, under the name of each step in order and «In every step» last, with how many are on of how many; under a step, first the skill of Libretto that is that step, when it is there. Each row shall have its name and, under it, what it does, a press that opens its detail (K7) and, when it is personal or project, its switch (K47); one of a plugin shall say of which. The list shall end with «Plugins», one row with a switch for each, on or off, that turns it whole as the one of «Installed» does. A search shall leave the rows whose name, description or plugin has what is written, in any case, and say when there is none. A press on a piece, on «In every step» or on how many more, shall leave in the list only that step, without the plugins, with its name over the list; a second press on the piece or on «In every step», or «See all», shall bring the rest back and leave what is written in the search, which looks only in what is left. After a switch the focus shall stay on it.
  Proof: src/renderer/skills/factory.test.tsx the list has every one with its switch
  Proof: src/renderer/skills/factory.test.tsx a switch in the list unplugs it in its piece
  Proof: src/renderer/skills/factory.test.tsx a plugin is turned whole
  Proof: src/renderer/skills/factory.test.tsx a piece leaves only its own in the list
  Proof: src/renderer/skills/factory.test.tsx the search of the list
- **K60** While the factory is in sight, one that K56 puts in a piece or in «In every step» and that is not among those seen (W1923) shall be new, whether it was there on opening or came later, installed here or outside, for which the skills shall be read again when the window gets the focus while nothing is being changed: it shall be the first of its place, marked «New» in it and in the list, until the factory stops being in sight, another tab of Skills included; over the pieces it shall say «{name} helps in {step}», or how many are new when they are more than one. Those of a repo that the factory shows for the first time, the plugins that are on only there included, and all of them the first time ever, shall not be new. The detail of a personal, project or plugin skill, and the line of a single new one, shall have «Step», with the ten and «In every step»; what is chosen shall be kept (W1923) by its full name, in whatever repo, and win over K54, and «The one Atril chose» shall forget it.
  Proof: src/renderer/skills/factory.test.tsx one that was not there is new
  Proof: src/renderer/skills/factory.test.tsx the first time none is new
  Proof: src/renderer/skills/factory.test.tsx one installed outside comes on going back to the window
  Proof: src/renderer/skills/factory.test.tsx its step is chosen by hand

## Approach

### Summary

`Factory.tsx` draws the pieces instead of the boxes and gets a list as its neighbour; two more things are kept in `ui.json`.

### Technical context

`src/renderer/skills/{Factory,Skills,SkillDetail,steps}.tsx`, new `FactoryList.tsx`, `src/preload/api.ts` (`UiState`), the reader of `ui.json` in main, styles, Spanish. About eight files.

### The approach

Skills.tsx goes on owning the items and the writes, and gives the factory the same `setState` and `setPlugin` that «Installed» uses, so the dialogs, failures and locks are one. The factory works out, once, the groups `[step, items]` that both the pieces and the list draw: they cannot disagree. The step comes from `stepOf(item, chosen)`. The pieces are a CSS grid; each joins the next with a pseudo-element, and rows get their height from the grid, so there is nothing to measure.

`UiState` gets the two things of `spec-workspaces.md`. The factory compares the list with those seen each time the list comes, keeps the difference in its own state, which goes when its tab does, and writes the union. Its order is worked out by what each one was when first drawn, kept in a ref.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a belt, a metro line, a score, music stands | shown; he chose the pieces |
| the switch inside each plugged one | too small a target, and four per piece hide the rest |
| the date of the file to know what is new | a copy keeps the old date, and an update changes it |
| the step written in the skill's header | it would change a file of the person, or of their team |

### Risks

| Risk | What catches it |
|---|---|
| a press turns off by accident | it comes unplugged in sight, and the same press turns it on; the first write of all asks |
| a hundred in one step make the list slow | rows are plain, and those of a plugin are folded into its group; driven with 114 |
| one skill with the same name in two repos | the choice is by name, for both: said here |

### Validation and rollback

Window tests, `pnpm mutate`, and the real app at 1440, 1180, 1000 and 760 px, light and dark. One revert; `ui.json` keeps two keys nobody reads.

### Complexity deliberately kept

None.

## Checklist

- [x] the pieces with what is plugged in and the works, and the list with its switches, the plugins and the search · Closes: K55, K56, K58, K59
  Evidence: skills/factory.test.tsx, skills/steps.test.ts, main/ui.test.ts and look.test.ts green; driven in the real app at 1440, 1180, 1000 and 760 px, light and dark · Mutation: SkillRow.tsx 100.0% (28/28), steps.ts 97.8% (45/46), ui.ts 100.0% (57/57), Factory.tsx 98.4% (300/305), FactoryList.tsx 100.0% (131/131), SkillDetail.tsx 100.0% (4/4), SkillWriteDialog.tsx 80.0% (4/5), Skills.tsx 98.4% (120/122), StepPick.tsx 100.0% (8/8); survivors justified in the allowlist
- [x] what is new, and its step chosen by hand · waits on box 1 · Closes: K60, W1923
  Evidence: skills/factory.test.tsx, skills/steps.test.ts, main/ui.test.ts and look.test.ts green; driven in the real app at 1440, 1180, 1000 and 760 px, light and dark · Mutation: SkillRow.tsx 100.0% (28/28), steps.ts 97.8% (45/46), ui.ts 100.0% (57/57), Factory.tsx 98.4% (300/305), FactoryList.tsx 100.0% (131/131), SkillDetail.tsx 100.0% (4/4), SkillWriteDialog.tsx 80.0% (4/5), Skills.tsx 98.4% (120/122), StepPick.tsx 100.0% (8/8); survivors justified in the allowlist
