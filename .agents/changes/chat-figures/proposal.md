# Diagrams, bars and prototypes in the chat

Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask

"Enséñame cómo quedaría en el chat todo, todas las posibilidades" · "Ok, añádelo para desarrollar" · "Haz esto: el resto de tipos de mensaje del chat" (Pau, 2026-12-30 and 31), over the sketch's group «Diagrams and data».

## The reading

When the agent explains with a diagram, the chat shows its source text; a table of figures is read number by number; and a page it proposes has to be saved and opened elsewhere. He wants to see the diagram, compare the figures at a glance and touch the page, without leaving the chat.

## Decision log

### Session 2026-12-31
- Q: a library for the diagrams, or our own? → A: our own, for flowcharts only; any other kind stays as its text (assumed: a library weighs several MB and writes HTML of its own; if other kinds turn out to be common, this changes)
- Q: where do the bars come from? → A: from a table of the message; the agent needs no new word for it (assumed)
- Q: does a page run by itself? → A: never: on a press, each time (assumed)
- Q: what may a page do? → A: be seen and touched; it reaches nothing of Atril, and is given no way to the internet (assumed)
- Q: what if a page is made on purpose to get something out? → A: it has nothing of the person but what is typed in it; what the browser does not let us shut is named in W1928 (assumed, after the cold reading)

## Outcomes

- One reads how something works in a drawing, and makes it large.
- One sees which figure is the largest without reading them all.
- One presses the button of a page the agent proposes, in the chat, with nothing to fear.

## Scope boundaries

In: flowcharts from the left or from the top and tables of two columns, wherever Atril draws a text (the chat, MRs, bots, the phone); pages in a block `html`, only of an agent's message in the Mac's chat. Out: the other kinds of diagram, bars of several series, pages that are files of the work, pages on the phone or in an MR, saving any of them as a picture, asking the agent to use them.

## Constraints

- No text of an agent becomes HTML in Atril's own page (W1472).
- What cannot be read is shown as today, never half drawn.
- No new dependency. Colours only from the theme, and never the only sign.
- Everything by keyboard; what is drawn is said in words to who listens.

## Prior decisions

- Diagrams are read and laid out by Atril, flowcharts only, up to 30 boxes; beyond that the text is shown. A library is the way out if other kinds are asked for.
- A page of an agent runs only in a frame of its own origin, with no network, after a press. It is the only text of an agent that ever runs.
- Bars are another way to see a table, never in its place.

## Task breakdown

- a flowchart drawn
- a table seen as bars
- a page touched in the chat

## Verification criteria

- **W1924** Where a text is drawn (W1472), a block of code whose language is `mermaid` and that is a flowchart Atril can read shall be drawn as a diagram: a box for each node with its text and an arrow for each link, with its label: with a head, but for `---`; dashed for `-.->`; thick for `==>`. Atril can read it when its first line is `graph` or `flowchart` with `LR`, `TD` or `TB`, each other line is a chain of nodes (`a`, `a[x]`, `a(x)`, `a([x])`, `a((x))`, `a{x}`, with or without quotes, a `<br>` in it being a space) joined by `-->`, `---`, `-.->` or `==>`, with or without `|label|`, or one to leave out (blank, `%%`, `style`, `classDef`, `class`, `linkStyle`), and it has 1 to 30 nodes, at most 60 links and no two from one node to itself. Any other shall show as code, as before.
  Proof: src/renderer/chat/figures.test.tsx a flowchart is drawn
  Proof: src/renderer/chat/diagram.test.ts what is no flowchart of ours stays as its text
- **W1925** In a diagram each node shall be one place further than the furthest of those that point at it, to the right with `LR` and down with the others, leaving out the links that close a loop, in the order they are named; no two boxes shall be on top of one another. A link that closes a loop, that skips a place or that is not the first between the same two shall go round by the side of the boxes, and one from a node to itself shall come out of it and back, so that neither is under a box nor on another link. A text that does not fit in its box shall be cut and have it whole as its title. The diagram shall scroll in its own box when it is wider than the message, shall be said to who listens as its links in words and then the nodes that have none, and shall have «Enlarge», which opens it over the window at the largest size that fits, never less than its own, until Escape or «Close», the focus going back to «Enlarge»; and «See its text», which shows the code with its «Copy», and «See the diagram» back. Ceiling: jsdom has no layout, so that a text is cut and the size when large are measured in the real app.
  Proof: src/renderer/chat/diagram.test.ts each box has a place of its own
  Proof: src/renderer/chat/diagram.test.ts a link that closes a loop goes round
  Proof: src/renderer/chat/figures.test.tsx a diagram is made large and shows its text
- **W1926** Where a text is drawn, a table of two columns and 2 to 12 rows whose second one has a number in every row, and either the same unit in all of them (`%`, `ms`, `s`, `min`, `h`, `KB`, `MB`, `GB`, `€`, `$`, before or after it) or none in any, bold and code marks aside, none negative and one at least over zero, shall have «See as bars», which draws in the place of the table a bar for each row, in its order, as long as its number over the largest, with its name and what the table says; and «See the table» back. Seen either way, it shall be read aloud (W1920) and have the cards of its links (W1642) as the table does. A number is digits with at most one point or comma and one or two digits after it; one written in any other way, such as `1.234`, which may be either of two, shall leave the table without the button.
  Proof: src/renderer/chat/figures.test.tsx a table is seen as bars
  Proof: src/renderer/chat/figures.test.tsx a table that is not of figures has no bars
  Proof: src/renderer/chat/figures.test.tsx a table seen as bars is still read and has its links
- **W1927** In the chat of a work and in that of a project, a block of code of an agent's message whose language is `html` and whose text is at most 200 KB shall have «Try it here»; until it is pressed nothing of it shall run. When it is pressed, the page shall be shown in the place of its code, with «Enlarge», as in W1925 and without starting it again, and with «Close» always in sight, since while the page has the keys Escape is the page's; and «See its code», which stops it. If main refuses the page (it is empty or over 200 KB, or it is not Atril's window that asks) or cannot be asked, then the block shall stay as code and say that it could not be opened. On the phone, in an MR, in a bot's talk and in the message of a subagent there shall be no such button.
  Proof: src/renderer/chat/figures.test.tsx a page is tried in its message
  Proof: src/renderer/chat/figures.test.tsx a page that cannot be opened stays as code
  Proof: src/renderer/chat/figures.test.tsx only the agent's pages can be tried in the chat
- **W1928** Main shall serve a page (W1927) only at an address of a scheme of its own with a random name, given to the window for that text, and shall keep the last 20. It shall answer with a policy that lets it run its own scripts and styles and see pictures and fonts written in it (`data:`), and nothing else: no connection, no frame, no form, no address of another place, no look-up of names in advance; and before any script of the page it shall take away what the policy does not govern, `RTCPeerConnection` and its older names, and every way for the page to put in itself a frame with its own text, where they would be back. The window shall show it in a frame that may only run scripts, and shall let no frame of its own go to any other scheme; what a frame asks permission for shall be refused. An address it does not know shall be answered as not found. Ceiling: a page made on purpose may still find a way the browser does not let us shut, such as saying a name to the network; it knows nothing but its own text and what is typed in it, and Atril says so beside «Try it here».
  Proof: src/main/trial.test.ts a page is served with nothing but itself
  Proof: src/main/trial.test.ts only the last twenty are kept
  Proof: src/main/trial.test.ts what is too large or not from the window is refused
  Proof: src/main/trial.test.ts the window lets its frames go nowhere else
  Proof: src/main/permissions.test.ts a frame is given nothing
  Proof: src/renderer/chat/figures.test.tsx the frame may only run scripts

## Approach

### Summary

Three pieces in `Markdown.tsx`, each a block that falls back to what there is today: `Diagram` for `mermaid`, `Bars` beside a table, `Trial` for `html` where a context allows it. Main gains `trial.ts`: a scheme that serves the text it was given, with a policy that shuts everything.

### Technical context

`Markdown.tsx` turns text into React elements; `Code` is the block of today. `isWhole` keeps code and tables whole while a message arrives (W1486), and `saidIn` leaves code out of what is read aloud (W1920): the diagram and the page count as code; the table goes as a child of `Bars`, so that what walks the elements still finds it, and `linksIn` its links. `OpenWeb` is the precedent of a context that the phone changes. The window's policy is a `<meta>` in `src/renderer/index.html`: it gains `frame-src atril-trial:`. `guardPermissions` decides by window; it must look at the frame too. `src/main/index.ts` has a cap of lines: one line to register the scheme, one to serve it. The channel `atril:chat:trial` goes to `LEFT_OUT` of the MCP list: it is for the window to paint.

### The approach

`diagram.ts` is pure: text to `{ across, nodes, links }` or null, and places by longest path, with a depth-first walk that marks the links that close a loop. Boxes are HTML of a fixed size placed by hand, so that text wraps and is cut by CSS; arrows are one SVG below them. `Figures.tsx` holds the three components and what makes them large: each is always inside a native `<dialog open>`, drawn in its place in the text; «Enlarge» closes it and calls `showModal()` on the same element, and its `close` event shows it in its place again. Nothing moves in the document, so a frame does not start again; what is behind cannot be pressed, and what is in it can.

`trial.ts` keeps a `Map` of random name to text. The frame has `sandbox="allow-scripts"` with no `allow-same-origin`: its origin is none, it has neither storage nor windows nor forms, and Chromium gives it another process, so a page in a loop does not stop Atril; that is seen in the real app, with the leaving by `location` and `<meta refresh>`, which the window's `frame-src` stops.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| the library of mermaid | several MB, HTML and styles of its own in Atril's page, and colours that are not the theme's |
| `srcdoc` for the page | it takes the policy of Atril's page, which forbids its scripts; opening that policy opens it for Atril |
| a new block of code for charts | the agent would have to be told, and that spends; tables are what it writes already |
| the page in the person's browser | it leaves the chat, with the network open |

### Risks

| Risk | What catches it |
|---|---|
| a page reaches Atril | the policy and the frame are tested; a hostile page is tried in the real app |
| a page reaches the network by a way the policy does not govern | `RTCPeerConnection` is taken away, also in what the page opens inside itself if the app shows it can; the rest is named in W1928 |
| a page in a loop stops Atril | tried in the real app; if it does, W1927 does not land |
| a long link is lost under a box | it goes round, by a lane of its own; in the test |

### Validation and rollback

Red first; driven in the app at 1440, 1000 and 760 px, light and dark, with a hostile page that tries to connect, also by `RTCPeerConnection`, to leave, to open a window, to ask for the microphone and to loop. One revert, nothing kept.

### Complexity deliberately kept

A scheme of its own for the pages: it is what keeps Atril's policy shut.

## Checklist

- [x] a flowchart drawn, large and as its text · Closes: W1924, W1925
  Evidence: chat/diagram.test.ts, chat/figures.test.tsx, main/trial.test.ts and main/permissions.test.ts green; driven in the real app at 1440, 1000 and 760 px, with a hostile page and a listener that got nothing · Mutation: trial.ts 100.0% (60/60), trial.ts 100.0% (0/0), Figures.tsx 100.0% (159/159), Markdown.tsx 96.6% (28/29), diagram.ts 98.9% (267/270), permissions.ts 100.0% (20/20); survivors justified in the allowlist
- [x] a table seen as bars · Closes: W1926
  Evidence: chat/diagram.test.ts, chat/figures.test.tsx, main/trial.test.ts and main/permissions.test.ts green; driven in the real app at 1440, 1000 and 760 px, with a hostile page and a listener that got nothing · Mutation: trial.ts 100.0% (60/60), trial.ts 100.0% (0/0), Figures.tsx 100.0% (159/159), Markdown.tsx 96.6% (28/29), diagram.ts 98.9% (267/270), permissions.ts 100.0% (20/20); survivors justified in the allowlist
- [x] a page tried in its message, with nothing but itself · Closes: W1927, W1928
  Evidence: chat/diagram.test.ts, chat/figures.test.tsx, main/trial.test.ts and main/permissions.test.ts green; driven in the real app at 1440, 1000 and 760 px, with a hostile page and a listener that got nothing · Mutation: trial.ts 100.0% (60/60), trial.ts 100.0% (0/0), Figures.tsx 100.0% (159/159), Markdown.tsx 96.6% (28/29), diagram.ts 98.9% (267/270), permissions.ts 100.0% (20/20); survivors justified in the allowlist
