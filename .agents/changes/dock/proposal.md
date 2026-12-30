# The dock

Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask

«Adelante con todo el rediseño para la versión 0.3 lo quiero todo» · «cada sección tiene que tener su protagonismo» · «Tiene que tener la misma funcionalidades que tenía»

## Decision log

### Session 2026-12-30
- Q: which design? → A: «No me gusta ninguno, el que más me convence es el Muelle pero me faltaría información arriba»; then approved whole, sketch `bocetos/muelle-para-tocar.html`
- Q: and the usual one? → A: «que sea en ajustes si quiere ese diseño o el anterior»
- Q: from when is it the one worn? → A: chosen in Settings while its sections are built; it becomes the first one when all of them are (assumed). If wrong: one default changes.
- Q: where does what the sidebar does go? → A: the same sidebar opens over the window from a folder button beside the works, so nothing is lost (assumed)
- Q: is «Libretto» in the dock? → A: until its ideas are in Tasks and its lessons in Skills, yes (assumed)

- Q: wide or tall? → A: «Necesito que el chat te va más height aunque tenga menos witdh»
- Q: and the works? → A: «No los trabajo los necesito grande con la info del.worktrww etc»: a column beside the chat, which gives width for height
- Q: how big is the chat? → A: «el chat es muy estrecho» · «Como podemos hacer que el chat sea más grande»: the whole width, the panel hidden at first, the works in one line when asked

## Outcomes

With the dock chosen there is no bar at the sides: the sections are below, with their names; in Work, the works are above, the open one wide with its worktrees; the bots are beside the dock, each with what it does, and the one that needs the person says so in a bubble.

## Scope boundaries

In: the window's frame. Out: what each section draws inside, the chat, the phone, the tutorial's pointing (each its own change). The number of tests that pass is not in the wide card: Atril does not count them.

## Constraints

Without the choice, nothing changes on screen.

## Prior decisions

- 2026-12-30: the look (`look`) and Batuta (`view`) are two choices: Batuta is a section, the dock is the frame of all of them.
- 2026-12-30: the sidebar is not drawn again for the dock: it is the same one, opened over the window, so what it can do stays in one place.

## Task breakdown

- the choice, kept
- the dock, the title bar
- the works above
- the bots beside it

## Verification criteria

- **W1876** `ui.json` shall keep `look: 'dock'` and drop any other value; without it the design is the usual one. MCP's `set_atril` shall take `look` as `usual` or `dock`.
  Proof: src/main/ui.test.ts the look is kept only when it is the dock
  Proof: src/main/mcp/door.test.ts another ai chooses the dock
- **W1877** Settings, Appearance shall show a group «How Atril looks» with «The usual» and «Dock», the one worn pressed.
  Proof: src/renderer/dock/dock.test.tsx the dock is chosen in settings
- **W1878** While the dock is chosen, the sections shall be in one bar below with their names in sight, the works that wait and the tasks to start counted on theirs; notices, the search and the usage shall be in the title bar with how many works wait, work and are to be reviewed, as their cards say it, and pressing it goes to what comes next.
  Proof: src/renderer/dock/dock.test.tsx the sections are below with their names
  Proof: src/renderer/dock/dock.test.tsx the title bar says who waits
  Proof: src/renderer/dock/status.test.tsx how the works go is said in words
  Proof: src/renderer/dock/status.test.tsx the sections count what waits
- **W1879** While the dock is chosen, Work shall have its works not merged in sight, in the sidebar's order: each with its project, name, branch, step, state and since when, what it asks when it needs the person, and its worktrees. The open one shall also have its key, how it was started when it is not the usual way (review, model, auto), and the lines it adds and takes. Pressing one opens it.
  Proof: src/renderer/dock/works.test.tsx each work says what it is and how it goes
  Proof: src/renderer/dock/works.test.tsx the open one has its changes and worktrees
  Proof: src/renderer/dock/works.test.tsx the open one says how it was started
  Proof: src/renderer/dock/dock.test.tsx the works are above only in work
- **W1880** While the dock is chosen, a button «Projects» beside the works (and ⌘B) shall open the sidebar over the window; Escape, leaving Work or choosing a work anywhere closes it. It is there without works too, and a close asked from outside opens it.
  Proof: src/renderer/dock/dock.test.tsx the projects open over the window
  Proof: src/renderer/dock/dock.test.tsx choosing a work anywhere closes the projects
  Proof: src/renderer/dock/dock.test.tsx without works the projects are still there
  Proof: src/renderer/dock/dock.test.tsx a close asked from outside opens the projects
- **W1881** While the dock is chosen, the bots shall be beside it, up to four with their name and what they do, those that wait first, and a button to the rest; the first that waits shall say it in a bubble that stands still, with a button to talk and another to close it; closed, it comes back only with something new.
  Proof: src/renderer/dock/bots.test.tsx the bots say what they do
  Proof: src/renderer/dock/bots.test.tsx one that waits says it in a bubble
- **W1882** While the dock is chosen, the conversation shall have the height first: the works beside it with all they say, or in one line above, each with its name and state, by a button; the box to write in one line until its words need more, and a line to read never wider than 1080 px; the panel at the right being hidden until it is asked for and then kept as it was left, and so the works.
  Proof: src/renderer/dock/dock.test.tsx the conversation has the whole width
  Proof: src/renderer/dock/works.test.tsx the works fold into one line

## Approach

`look` beside `view` in `ui.json`. `Rail` draws the same sections in both looks; `Works` and `BotCorner` are new under `src/renderer/dock/`; the rest is styles under `.win.docked`.

| Considered | Why it lost |
|---|---|
| A second `App` for the dock | every shortcut and notice would be written twice |
| Moving every section to the new look at once | nothing could be tried until the end |

Risk: a rule of the usual look reaching the dock or the other way round; caught by photos of both looks. Rollback: one revert; a kept `look` is then dropped by `clean`.

## Checklist

- [x] the frame: choice, dock, title bar, works, projects, bots · Closes: W1876, W1877, W1878, W1879, W1880, W1881, W1882
  Evidence: ui.test.ts, door.test.ts, dock.test.tsx, works.test.tsx and bots.test.tsx green; driven in the app in light and dark · Mutation: tools.ts 100.0% (0/0), ui.ts 100.0% (8/8), App.tsx 94.6% (209/221), BotCorner.tsx 97.2% (70/72), projects.ts 100.0% (0/0), Appearance.tsx 90.9% (10/11), Footer.tsx 100.0% (4/4), Rail.tsx 100.0% (20/20), SideButton.tsx 100.0% (6/6), Workspace.tsx 100.0% (3/3), Status.tsx 100.0% (68/68), Works.tsx 98.7% (155/157), ui.tsx 100.0% (2/2); survivors justified in the allowlist
