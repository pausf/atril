# saved-asks

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> haz todo

(said on 2026-12-24 to the list of proposals this one comes from)

## Reading

A request done often is saved with a name and put in the message box of any work, or in the box of a new task of any project.
What changes each time is written as `{{word}}`, and Atril asks for it when the request is used.

## Decision log

### Session 2026-12-24
- Q: One store with the automations? → A: no. An automation has a time, a project and runs; a saved request has a name and a text. Sharing would make every reader of one skip the other (assumed). If wrong: «Make it automatic» on a saved request opens the automation dialog with its text.
- Q: Where is it kept? → A: in `ui.json`, name to text, with the patch queue it already has (assumed). If wrong: a file of its own, same shape.
- Q: Does picking one send it? → A: no. It fills the box; the person reads it and sends (assumed).
- Q: What is written already in the box? → A: it stays; the request goes at the end, after a line break (assumed).
- Q: How is a blank written? → A: `{{word}}`, because one brace and brackets are common in code (assumed).
- Q: Same name again? → A: it replaces the text, and the button says «Replace» before (assumed).

- (spec-reviewer) six findings, all settled in the criteria: limits, a new task's 2000, the focus, a stopped agent, what a blank is, an unreadable file.

## Outcomes

- In the message box and in the new-task dialog a «Saved» button opens a small panel with the person's saved requests.
- Picking one with no blanks puts its text in the box and closes the panel, with the keyboard in the box. One with blanks shows a field for each first.
- With something written in the box, the same panel saves it with a name.
- A request can be deleted there. It is the same list in every project and it is there after a restart.

## Scope boundaries

In: save, use, blanks, replace, delete, in the two boxes.
Out: editing in place (use it, change it, save it with the same name), folders, sharing with a team, ready-made ones, the command palette, automations.

## Constraints

- No Claude call: it only writes in a box. The two boxes keep their own limits: a new task's 2000 characters.
- `src/main/index.ts` does not grow; `atril:ui:set` already carries the patch.

## Prior decisions

- Saved requests live in `ui.json` as `asks`, name to text; an empty text deletes. Ceiling: meant for tens, not thousands; a file of its own when they need folders or sharing.
- `{{word}}` is the blank; the same word twice is one field.

## Task breakdown

- Save, use with blanks and delete, in both boxes.

## Verification criteria

- **W1550** WHEN the person saves the text of a box under a name THE SYSTEM shall keep it in `ui.json` under that name, trimmed, up to 60 characters of name and 4000 of text, and WHEN the name exists shall replace its text; an empty text shall delete it, one past those limits shall change nothing (the panel says so instead of offering to save), and no other setting shall change.
  Proof: src/main/ui.test.ts saved requests merge by name and an empty one goes
- **W1551** WHEN `ui.json` cannot be parsed and a setting is about to be written THE SYSTEM shall first keep the damaged file beside it as `ui.damaged-<ms>.json`; IF it is there and cannot be read THEN it shall write nothing and say it failed.
  Proof: src/main/ui.test.ts a damaged file is kept before it is written over
- **W1552** WHEN the person picks a saved request without blanks, in the message box or in the new-task dialog, THE SYSTEM shall add its text at the end of what the box holds, on a line of its own if it held something, close the panel, leave the focus in the box and send nothing; a new task that goes past its 2000 characters shall keep it all and say so, with «Start» disabled. While the agent is stopped the message box and this button are both disabled.
  Proof: src/renderer/asks/asks.test.tsx a saved request fills the box
- **W1553** WHEN it has blanks THE SYSTEM shall show one field per different `{{word}}` (letters, digits, spaces, `_` and `-`; anything else between braces is text), labelled with the word, keep «Use» disabled until every field has text, and put the text with each blank filled as written.
  Proof: src/renderer/asks/asks.test.tsx a saved request asks for its blanks
- **W1554** WHEN the box holds text THE SYSTEM shall offer to save it with a name, say «Replace» when that name exists, and IF the settings cannot be written THEN say so in the panel and keep what was typed.
  Proof: src/renderer/asks/asks.test.tsx what is written is saved with a name
- **W1555** WHEN the panel is open THE SYSTEM shall close it, and only it, with Escape, a click outside or the keyboard leaving it, keep the keyboard inside while it is open, giving the focus back to its button after Escape, and shall ask before deleting a request.
  Proof: src/renderer/asks/asks.test.tsx the panel closes alone and asks before deleting

## Approach

### Summary

One component, `src/renderer/asks/SavedAsks.tsx`: the button and its panel, given the box's text and a function that puts a text in it.
`Composer` renders it before its `tools`, `OwnTaskDialog` beside the label of its text. The list is read from `ui.get()` each time it opens.

### Technical context

`ui.ts` (`clean`, `patchUi`), `api.ts` (`UiState.asks`), the two boxes, `styles.css`, i18n, the user map. Tests in `ui.test.ts` and a new jsdom file.

### Alternatives

| Considered | Why it lost |
|---|---|
| Shared store with automations | different shapes; every reader would filter |
| A slash command in the box | nobody finds it; it clashes with Claude Code's own |

### Risks

| Risk | What catches it |
|---|---|
| Escape in the panel closes the new-task dialog too | W1555 is tested inside that dialog |
| The panel is cut in a small window | driven at 900×520 in the real app |

### Validation and rollback

The proofs, then the real app in both boxes and themes. One revert; `asks` in `ui.json` is ignored by an older Atril and dropped at its next write.

### Complexity deliberately kept

None.

## Checklist

- [x] save, use with blanks and delete, in both boxes · Closes: W1550, W1551, W1552, W1553, W1554, W1555
  Evidence: driven in the app: saved, used with its blank filled in and deleted; the proofs red, then green · Mutation: ui.ts 98.4% (63/64), SavedAsks.tsx 99.5% (216/217), Composer.tsx 100.0% (6/6), OwnTaskDialog.tsx 100.0% (8/8); survivors justified in the allowlist

## Review findings

Cold work-reviewer, 2026-12-24: 4 findings. Three fixed, each red first. The fourth is for the landing: the capability's «Damaged state files» says that `ui.json` is out of its scope and that nothing is lost with it; W1551 makes both false, and those two sentences change with it.
