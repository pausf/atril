# forge-tabs

Tracker: none
Targets: mr
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> Si conecto gitlab que RB me deje conectar GitHub , así que se muestre separado

> Propone un dieño para ver la separación

> La 1 pero que pueda elegir yo cual será la de por defecto

## Reading

With one forge connected, the MR screen no longer offers the other, and the MRs of both come mixed. A selector over the list keeps them apart, offers the one that is missing, and the person says which one it opens on. Sketch 1 of `bocetos/mr-github-gitlab-separados.jpg` (local).

## Decision log

### Session 2026-12-30
- Q: one under the other, side by side, or a selector? → A: «La 1»: a selector with all, GitLab and GitHub
- Q: which does it open on? → A: «que pueda elegir yo cual será la de por defecto»
- Q: where is that chosen? → A: beside the selector, «Always open on GitLab», shown only when what is chosen is not the default; not in Settings, which would be a trip for one press (assumed)
- Q: and until somebody chooses? → A: «All», as today (assumed)
- Q: leaving the screen and coming back? → A: it opens on the default again: that is what a default means (assumed)
- Q: pressing the forge that is not connected? → A: Settings, on its row with the form open, as in the empty screen (assumed)
- Q: an MR of the hidden forge opened from a notice? → A: the choice goes to «All» (the cold reader's finding, assumed)
- Q: the order of the buttons? → A: the sketch's: all, GitLab, GitHub

## Outcomes

- With only GitLab connected, the MR screen says that GitHub is not and connects it in one press, and the other way round.
- Each forge's MRs can be seen alone, or all together knowing whose each is.
- The screen opens on the one the person chose, also after closing Atril.

## Scope boundaries

In: the list of the MR tab of the MR screen. Out: the «Branches» tab, the phone, the MCP tools, the MR page, notices (one that opens an MR opens it whatever is chosen), more than one account per forge.

## Constraints

- No reading more: the lists already come with the forge of each MR.
- Colours only as tokens; 44 px is not asked on the Mac; no sideways scroll at 640 px of window.

## Prior decisions

- **The forges are kept apart by a selector, not by sections**, 2026-12-30, chosen by the user from three sketches. Whose turn it is stays the first order inside each.
- **The default is chosen where it is used, and stored with the interface's state** (assumed), 2026-12-30.

## Task breakdown

- The selector and what it leaves out.
- The default.

## Verification criteria

- **M110** While at least one forge is connected, the MR list shall have over it a group of buttons «All», «GitLab» and «GitHub», in that order, the chosen one pressed, «All» and each connected forge with how many MRs it has in the lists; a forge whose reading failed shows no number, nor does «All» then. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mr-forges.test.tsx each forge can be seen alone
- **M111** When the person presses a forge, the sections, their counts, «Score the {n} left», J/K and «There are more» shall be of that forge only; «All» brings back both. An empty section says «Nothing here.» unless a forge in sight could not be read (M6). What M43, M69, M72 and M73 say of the lists, they say of the ones chosen. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mr-forges.test.tsx each forge can be seen alone
- **M112** While a forge is not connected and the other is, its button shall say «Connect» in place of the number, and pressing it shall open Settings on that connection with its form open.
  Proof: src/renderer/mr/mr-forges.test.tsx the forge that is missing is connected from here
- **M113** While «All» is chosen and both forges are connected, each row's small line shall begin with the name of its forge; otherwise it shall not say it.
  Proof: src/renderer/mr/mr-forges.test.tsx together, each row says whose it is
- **M114** Once the person has pressed one that is not the default, and while it is the one chosen, a button beside the group shall say «Always open on {name}»; pressing it shall make it the default, and it goes, the focus passing to the button of what was chosen. Until somebody chooses, the default is «All». With nothing pressed it is not there, not even when the default could not be shown (M115). Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mr-forges.test.tsx the person says which one it opens on
- **M115** When the MR screen opens, it shall show the default; if that forge is not connected, «All», without forgetting the default.
  Proof: src/renderer/mr/mr-forges.test.tsx the person says which one it opens on
- **M117** When an MR of the forge out of sight is opened from outside the list (a notice, a card, one just created), the choice shall go to «All», so that it has its place among the others and the list to go back to.
  Proof: src/renderer/mr/mr-forges.test.tsx an mr opened from outside has its place
- **M116** The default shall outlive a restart, and a stored value that is neither forge shall read as «All». Ceiling: one test holds both.
  Proof: src/main/ui.test.ts the forge the mrs open on is kept

## Approach

### Summary

`MrScreen` filters the lists by forge before `groupsOf`, so everything downstream follows; the group of buttons is a small component beside it. The default is one more field of `ui.json`.

### Technical context

`MrItem.forge` and `MrLists.connected`, `.errors`, `.more` already say all that is needed. Blast radius: `src/renderer/mr/MrScreen.tsx`, a new `src/renderer/mr/ForgeTabs.tsx`, `src/renderer/ui.tsx`, `src/main/ui.ts`, `src/preload/api.ts` (`UiState.mrForge?: ForgeId`), `src/preload/i18n-es.ts`, `styles.css`.

### The approach

`chosen` is the screen's state, first read from `ui.mrForge` when connected; `ui` can arrive after the first drawing, so until the person presses something the default is read at each drawing and not copied. «All» is the absence of the field: choosing it as default removes it. `openConnection` of `NavigationContext` opens the form (empty-screens). A forge whose problem is on screen (M6) keeps it on screen whatever is chosen.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Two sections, one under the other | the second forge ends far below a long first one |
| Two columns | long titles are cut |
| The default in Settings | a trip for one press |

### Risks

| Risk | What catches it |
|---|---|
| A new MR of the forge out of sight is missed | «All» carries its number, notices go on, and the default is «All» until chosen |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1280 and 640 px in both themes, a video. One revert; the field left in `ui.json` is ignored.

### Complexity deliberately kept

None.

## Checklist

- [x] the selector, what it leaves out and the forge that is missing · Closes: M110, M111, M112, M113, M117
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ui.ts 100.0% (15/15), ForgeTabs.tsx 100.0% (42/42), MrScreen.tsx 99.2% (126/127), ui.tsx 100.0% (2/2); survivors justified in the allowlist
- [x] the one it opens on · waits on the first · Closes: M114, M115, M116
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ui.ts 100.0% (15/15), ForgeTabs.tsx 100.0% (42/42), MrScreen.tsx 99.2% (126/127), ui.tsx 100.0% (2/2); survivors justified in the allowlist
