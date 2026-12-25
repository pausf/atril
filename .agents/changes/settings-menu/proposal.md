# settings-menu

Tracker: none
Targets: settings
Durable decisions: the one in Prior decisions below

## The ask, verbatim

> El menú de ajustes curratelo

## Reading

Settings is two columns of cards of very different height: to reach the language or a repo one scrolls through everything, and
nothing says what is there. It becomes an index of sections at the left and one section at a time at the right.

## Decision log

### Session 2026-12-25
- Q: what does «curratelo» ask for? → A: a menu worth the name: sections, each with its icon and how it stands, and the content with room (assumed)
- Q: which sections? → A: Conexiones, Repos, Avisos del Mac, Apariencia e idioma, Ayuda (assumed)
- Q: the tutorial's steps for the repos and the appearance point at cards now hidden → A: the step opens their section (assumed)
- Q: one long page with an index, or one section at a time? → A: one at a time; the notifications alone are taller than the window (assumed)

## Outcomes

- On opening Settings the person sees five sections and how each stands, without scrolling; one press shows it.
- What is half typed in a section is there on coming back to it.

## Scope boundaries

In: how Settings is laid out, its index, what the index says.
Out: any setting's behaviour or text; new settings; a search box in Settings (the palette, ⌘K, finds them).

## Constraints

- Every section stays mounted, hidden with `hidden`: a token half typed must not be lost, and must not be reachable with Tab.
- No new call to the forges or to Jira: the index says what the cards already read. They do not know whether a saved token
  still works, so the index does not say it either.

## Prior decisions

- Settings opens where it is asked for (the palette, «Conectar» on an empty screen, the tutorial). That stays.

## Task breakdown

- the index and its sections
- how each section stands

## Verification criteria

- **S51** Ajustes shall show an index «Secciones de Ajustes» with, in this order and each with its icon, «Conexiones», «Repos»,
  «Avisos del Mac», «Apariencia e idioma» and «Ayuda», and beside it only the section chosen, from its top, the others mounted and hidden:
  the connections, under the sentence about the tokens, which leaves the header; the repos; the notifications; the appearance and the language; the
  crash reports and the diagnostics. Ajustes shall open on «Conexiones». One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx one section at a time
- **S52** When a connection is asked for from outside (the palette, or «Conectar» on a screen that needs it), Ajustes shall
  show «Conexiones», also when it was already open on another section; when what asks is about a repo (one to add, or whose folder is
  missing or is not a git repo), it shall show «Repos». While the tutorial is on a step about a card of Ajustes, the section of that card
  shall be the one shown, so that the step points at the card itself. One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx what is asked for from outside opens its section
- **S53** The index shall say under each name how it stands, from what Ajustes has already read: the connections, how many of
  the three are connected; the repos, how many; the appearance, the theme
  and the language chosen; the notifications, how many kinds the person has set to
  «Mac», whatever macOS then lets through; the help, «Fallos y diagnóstico». Until it is
  read, or if it could not be, nothing. One test holds a case per clause.
  Proof: src/renderer/settings/menu.test.tsx the index says how each stands
- **S31** (amended) `.ajustes` shall show the index at the left, 220 px wide, and the section at its right, 760 px wide at most,
  while the window is at least 1000 px wide; below that the index shall be a row over the section, with its icons and names
  and without how they stand, which scrolls sideways if it does not fit. Its rows shall not move when how each stands is read,
  and the one under the pointer shall not look like the one chosen.
  Proof: src/renderer/settings/menu.test.tsx the index is beside the section, or a row over it in a narrow window
- **S47** (amended) Ajustes shall show the «Fallos» card (crash R6) in «Ayuda», before the diagnostics.
  Proof: src/renderer/crash/crash.test.tsx "the Fallos card asks before sending and shows the last send"

- **W1024** (amended) its card shall be the last one of «Ayuda». The rest of the criterion stays as it is.
  Proof: src/renderer/settings/diagnostics.test.ts the card copies and says so

## Approach

### Summary

`Ajustes.tsx` keeps its cards and gains a list of sections; a `SettingsIndex` draws it. Sections are `<div hidden>`.

### Technical context

`Ajustes.tsx`, `Repos` (already hands its list up), `Connection.tsx`,
`Language`, `Notifications`, `Fallos`, `Diagnostico`, `styles.css`, `i18n-es.ts`, `App.tsx` (who asks, and the tutorial's step). Tests that fix the
two columns: `connections.test.ts`, `diagnostics.test.ts`, `crash.test.tsx`, `screens.test.ts`.

### The approach

- `Ajustes` holds `section` and, from each card, what it reports: `onSaved(id, saved)`, the repos, the kinds of
  notification that reach the Mac. The theme and the language come from `useUi`.
- A change of `reveal`, or `jiraOpen` on opening, sets the section to the connections.
- The index is a `<nav>` of buttons with `aria-current`. Under 1000 px, CSS alone turns it into a row.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| One long page with an index that scrolls to each part | The notifications fill the window and more: the index would jump over a wall |
| Tabs (`role="tablist"`) | Arrow keys would leave a section while a radio group inside it uses them too; plain buttons are enough |
| Mount only the section chosen | A half-typed token would be lost, which is why it is `hidden` |

### Risks

| Risk | What catches it |
|---|---|
| Something points at a card that is now hidden | S52, and `usermap.test.ts` |
| Tests that look for a card on opening | They break and are pointed at their section |

### Validation and rollback

Its four tests, red first; the real app at three widths and both themes. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] the index and its sections · Closes: S51, S52, S31, S47, W1024
  Evidence: the four tests of the menu green, each red first; driven in the real app at 1440x900, 1240x700 and 960x640 in both themes: no overflow, nothing cut, the rows do not move when read · Mutation: App.tsx 98.0% (49/50), Problem.tsx 100.0% (20/20), Setup.tsx 100.0% (4/4), StartDialog.tsx 100.0% (6/6), Libretto.tsx 100.0% (8/8), Ajustes.tsx 97.6% (120/123), Forges.tsx 100.0% (4/4), Notifications.tsx 100.0% (11/11), Tour.tsx 90.9% (10/11), OwnTaskDialog.tsx 100.0% (8/8), floor 80, every survivor justified in the allowlist
- [x] how each section stands · waits on box 1 · Closes: S53
  Evidence: «the index says how each stands» green in both languages, with a read that failed and one that had not come · Mutation: in the box above

## Review findings

Cold spec-reviewer, 2026-12-25: 7 findings, settled in the criteria before the code. Cold work-reviewer, same day: 2 findings (a
proof that could not fail, the tutorial opened on a step by a dev snapshot) and one question (where a section opens after a long
one), all fixed.
