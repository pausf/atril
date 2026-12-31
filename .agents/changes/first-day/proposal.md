# first-day

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> Pues sigue con todo y no pares cuando esté todo ha la 0.3 y instalamos dmg para probar atril.mañana

> Ves quedándote dos subagentes QAs que te van revisando lo tuyo en fresco.

> Una herramienta por instalar de ve mal y choca con el chat,los agentes el último sale partidoc cache de tarifas

> Puede que quede bien un scroll invisible? Scroll mad difuminada buena idea

## Reading

Two cold QA passes went over all of 0.3 as a person who opens it for the first time, one in each look. Nothing blocks the
release. This mends what they found that a first day would meet: a button out of sight, a line that says what is no longer
true, a tour that describes the other look.

## Decision log

### Session 2026-12-31
- Q: Batuta: move the cards that wait to the top of the column, stick them to its bottom, or bring them into sight? → A: bring them into sight once, when they come (assumed; the approved layout stays as it is)
- Q: the «/» list in English, from the skills themselves? → A: left; the words are of who wrote the skill (assumed)
- Q: pods: hide the cards while the logs are searched, or bring the search up? → A: bring it up; P105 and P107 stay (cold reading, assumed)
- Q: the Name box of a new skill had no style of its own → A: that of the other boxes, with W1912 (assumed)
- Q: open the last work again after a restart? → A: left for after 0.3 (assumed)

## Outcomes

- Whoever is asked in Batuta sees the buttons to answer without scrolling.
- A work that goes on after a permission says it works, on the Mac and on the phone, and nobody reads Markdown signs in that line.
- The tour names what is on screen in the look that is on.
- In small windows: the mode of a new task, «Pick by hand» in QA, «Ask an agent instead» and the lines found in the pods' logs are in sight.
- Escape in the new skill's dialog gives the focus back.

## Scope boundaries

In: the criteria below, in the places they name.

Out: Batuta's layout, the order of its cards and its threads; restoring the open work; the words of third-party skills; a
tour of its own for the dock (its steps, their order and the usual look's words stay).

## Constraints

- React 19, no new dependency. Texts through `t()` with their Spanish. Colours only as tokens.
- jsdom has no layout: what is only style is proved by reading the stylesheet, as the neighbours do, and looked at in the app at 1440x900, 1000x700 and 760x700.

## Prior decisions

- W460: no hook fires between a grant and the end of the tool, so the activity file still ends in the question while the state says working. The line is mended where it is shown, never in the file. (session, 2026-12-31)
- What asks the person comes into sight once, when it comes; after that the column is the person's to scroll. (session, 2026-12-31, assumed)

## Task breakdown

- What waits is in sight in Batuta.
- The line of a work says what is true, in clean words.
- What small windows hide.
- The tour, for each look.

## Verification criteria

- **W1906** When Batuta opens, or a question or a permission comes, and the end of the first card that asks in a column (its buttons, not what is under it) is below what the column shows, the column shall scroll just enough for that end to be above the column's fade, even when the card is taller than the column; when the card is above what it shows, just enough for it to be under the column's heading; what grows in the column in the 3 seconds after shall not hide it again, unless the person moves the column; after that, while that same one waits, it shall not be moved, whatever else asks under it.
  Proof: src/renderer/batuta/sight.test.tsx what asks comes into sight once
  Proof: src/renderer/batuta/sight.test.tsx what grows under it does not hide it again
- **W1907** While a work is working and the newest line of its activity is a question or a permission («Te pregunta: …» or «Claude te necesita»), the line of that work shall say «Working» in its place in the chat, in Batuta, in the works of the dock, in «All» and on the phone. The Activity tab, the notices and «What matters» tell what happened, and shall not change.
  Proof: src/preload/activity-i18n.test.ts an answered question is no longer said
  Proof: src/renderer/answered.test.tsx an answered work says it works wherever its line is
  Proof: src/main/phone/ops.test.ts an answered work says it works on the phone
- **W1908** In the places of W1907, that line shall be in the language of the app, and what Claude says, what it asks and what the person wrote shall lose Markdown's `**` and backticks; a command shall keep its own.
  Proof: src/preload/activity-i18n.test.ts the line has no markdown signs
  Proof: src/main/phone/ops.test.ts the phone reads the line in its language
- **W1909** When a search in a service's logs opens with the dock, it shall be brought to the top of what the screen shows, as the list of P107 is, and its lines shall be no taller than the window leaves them, so that the newest is in sight.
  Proof: src/renderer/pods/services.test.tsx a search comes to the top
- **W1910** The notice of missing tools shall be one line high in the title bar at any width of the window.
  Proof: src/renderer/look.test.ts the notice of missing tools is one line
- **W1911** While the dock is chosen, nothing runs and Atril does not know how to open the project, QA shall not show «Nothing is being tested now», so that «Pick by hand» has the room.
  Proof: src/renderer/qa/qa-dock.test.tsx a project it cannot open has the room
- **W1912** When the dialog of a new skill is closed without making it, the focus shall go back to the button that opened it.
  Proof: src/renderer/skills/skills-new.test.tsx a new skill left gives the focus back
- **W1913** In the dialog of a new script, «Ask an agent instead» shall come right after what to watch, before the script.
  Proof: src/renderer/automations/script.test.tsx the agent is offered before the script
- **W1914** In the dialog of a new task, the mode shall come right after what needs doing and its saved asks, before «Refine the request».
  Proof: src/renderer/inbox/own-task.test.tsx the mode is before what refines it
- **W1915** While the dock is chosen, the tour shall have other words in six steps, that say: `rail`, that the screens are in the bar below, without Libretto nor Notices, and the bots at its right; `next-up`, that who waits for you is at the top left; `workspaces`, that the works are at the left and the projects behind the arrow beside «New task», under the title «Your works»; `flow`, that the panel opens with its button at the top right and has Code, Libretto, Tests and Activity; `notices`, that they are behind the bell; `usage`, that it is at the top. It shall leave out `libretto`. In the usual look its steps and words shall be those of W23.
  Proof: src/renderer/tutorial.test.ts the tour of the dock names the dock
- **W1916** While the dock is chosen and the tour is at a step that points inside the panel (`flow`, `stages`, `flow-checklist`, `flow-subagents`, `activity`), the panel shall be open, and it shall be as the person had it when the tour ends; `workspaces` and `new-work` shall point at the column of works and its button.
  Proof: src/renderer/tour/dock-tour.test.tsx the tour of the dock opens the panel it tells about
- **W23** (amended) When Atril launches for the first time, it shall run the tutorial over the 26 steps of «Pasos» in that order (25 with the dock, W1915), after a welcome whose button reads «Enséñamelo · 3 min», each with its title and a text of two or three sentences (a sentence ends in «.», «?» or «!» before a space or the end), highlighting the step's `data-tour` element when it is on screen; the `workspaces` step shall highlight the list of projects and tell the project, its tasks, the mark and the fact, and the `terminal` step the centre, naming the chat and the terminal; a step that is not optional and has no element (start-mode and palette always, mr-tools while no MR is listed) shows centred, and the optional steps whose target is missing are skipped (W540). One test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
  Proof: src/renderer/tutorial.test.ts the centre step names the chat and the terminal
- **W1917** While the dock is chosen and the column of works, in Work or in QA, has more of them below what fits, it shall show no scroll bar and its end shall fade out instead of cutting a card; once scrolled, what is gone above shall fade out too, and at its end the last card shall be whole and without fade.
  Proof: src/renderer/look.test.ts the column of works fades out at its end

## Approach

### Summary

One function says the line of a work, and everybody who shows it uses it; the rest are moves of what already exists.

### Technical context

`src/preload/activity-i18n.ts` (the line, shared by window and phone), `src/main/phone/ops.ts`, `chat/Chat.tsx`,
`batuta/Batuta.tsx`, `dock/Works.tsx`, `components/AgentsOverview.tsx`, `pods/Services.tsx` + `Pods.tsx`, `qa/QaScreen.tsx`,
`skills/Skills.tsx`, `automations/AutomationDialog.tsx`, `inbox/OwnTaskDialog.tsx`, `tour/Tour.tsx`, `styles.css`.

### The approach

- `workLine(text, state, t)`: «Working» when the state is `working` and the line begins with «Te pregunta: »; else `localiseActivity` without `**` and backticks when the line is «Claude dice», «Te pregunta» or «Le has escrito». `localiseActivity` itself does not change (S27).
- Batuta: an effect per work, keyed by the question it holds, measures the end of its card against its column and adds the difference (and the fade's height) to `scrollTop`.
- Pods: the search scrolls itself into sight as it mounts, as the list does.
- The tour: `stepsOf(t, dock)` gives other words to six steps and leaves one out; the panel is unfolded while a step of it is on, without keeping it.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| The card stuck to the column's bottom with CSS | a tall one covers the names; two of them pile up |
| Cards that wait first in the column | changes the layout he approved |
| The hook writes «Working» after an answer | the file is the agent's; the window would race with it |
| A tour written anew for the dock | the 0.3 waits; what is wrong is six texts and a step |

### Risks

| Risk | What catches it |
|---|---|
| The plan loads above the card after the scroll | seen in the app with a plan; if so the effect waits for it |
| Moving a column the person is reading | once per question; the test counts it |

### Validation and rollback

The tests above, red first; the mutation gate; the app at the three sizes, in both looks. One revert, nothing migrates.

### Complexity deliberately kept

None.

## Checklist

- [x] what waits is in sight in Batuta · Closes: W1906
  Evidence: the unit project of the window green (1494); driven in the app at 1440, 1000, 900 and 760 px · Mutation: Batuta.tsx 96.9% (31/32), Tour.tsx 96.9% (31/32), ops.ts 100.0% (46/46), activity-i18n.ts 100.0% (14/14), App.tsx 85.0% (17/20), AutomationDialog.tsx 100.0% (10/10), Chat.tsx 100.0% (14/14), AgentsOverview.tsx 100.0% (7/7), Works.tsx 100.0% (21/21), OwnTaskDialog.tsx 100.0% (4/4), Logs.tsx 93.8% (15/16), Pods.tsx 87.5% (7/8), QaScreen.tsx 100.0% (3/3), Skills.tsx 100.0% (7/7); survivors justified in the allowlist
- [x] the line of a work says what is true, in clean words · Closes: W1907, W1908
  Evidence: the unit project of the window green (1494); driven in the app at 1440, 1000, 900 and 760 px · Mutation: Batuta.tsx 96.9% (31/32), Tour.tsx 96.9% (31/32), ops.ts 100.0% (46/46), activity-i18n.ts 100.0% (14/14), App.tsx 85.0% (17/20), AutomationDialog.tsx 100.0% (10/10), Chat.tsx 100.0% (14/14), AgentsOverview.tsx 100.0% (7/7), Works.tsx 100.0% (21/21), OwnTaskDialog.tsx 100.0% (4/4), Logs.tsx 93.8% (15/16), Pods.tsx 87.5% (7/8), QaScreen.tsx 100.0% (3/3), Skills.tsx 100.0% (7/7); survivors justified in the allowlist
- [x] what small windows hide · Closes: W1909, W1910, W1911, W1912, W1913, W1914, W1917
  Evidence: the unit project of the window green (1494); driven in the app at 1440, 1000, 900 and 760 px · Mutation: Batuta.tsx 96.9% (31/32), Tour.tsx 96.9% (31/32), ops.ts 100.0% (46/46), activity-i18n.ts 100.0% (14/14), App.tsx 85.0% (17/20), AutomationDialog.tsx 100.0% (10/10), Chat.tsx 100.0% (14/14), AgentsOverview.tsx 100.0% (7/7), Works.tsx 100.0% (21/21), OwnTaskDialog.tsx 100.0% (4/4), Logs.tsx 93.8% (15/16), Pods.tsx 87.5% (7/8), QaScreen.tsx 100.0% (3/3), Skills.tsx 100.0% (7/7); survivors justified in the allowlist
- [x] the tour, for each look · Closes: W23, W1915, W1916
  Evidence: the unit project of the window green (1494); driven in the app at 1440, 1000, 900 and 760 px · Mutation: Batuta.tsx 96.9% (31/32), Tour.tsx 96.9% (31/32), ops.ts 100.0% (46/46), activity-i18n.ts 100.0% (14/14), App.tsx 85.0% (17/20), AutomationDialog.tsx 100.0% (10/10), Chat.tsx 100.0% (14/14), AgentsOverview.tsx 100.0% (7/7), Works.tsx 100.0% (21/21), OwnTaskDialog.tsx 100.0% (4/4), Logs.tsx 93.8% (15/16), Pods.tsx 87.5% (7/8), QaScreen.tsx 100.0% (3/3), Skills.tsx 100.0% (7/7); survivors justified in the allowlist
