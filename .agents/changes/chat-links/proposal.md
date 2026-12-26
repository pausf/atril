# A link that says what it is

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> añade mucha feature en el chat es importante que sea amigable nueva feature de interaccion con el exterior etc.... haz todo lo posible casos

> me gusta mucho desarolla todo esto

## Reading

Fifth landing of the visual conversation (visual-chat, box 5; files, pictures and `@` are already in). A message that links a Jira task, an MR or a Figma file shows, under its text, a card with what it is and how it stands, instead of only a long address.

## Decision log

### Session 2026-12-26

- Q: where do the title and the state come from? → A: from the last lists of tasks and MRs that Atril has already read; no request is made because a message holds a link: its text comes from a model and from outside, and must not make Atril call anywhere (assumed). If wrong: one request per card, only to the hosts the person connected.
- Q: and one that is in no list? → A: its card says what its address says: the task's key, or the project and number of the MR, with no title and no state (assumed)
- Q: Figma? → A: Atril has no Figma account: the card says the file's name, which its address carries, and «Figma» (assumed)
- Q: which message? → A: the agent's and the person's, under their text; the text keeps its link as it is (assumed)
- Q: where does it lead? → A: an MR of the lists opens in Atril's MR screen; everything else, in the browser, as links do (assumed)

## Outcomes

- The agent says «he abierto la MR» with its address: below there is a card with its title, its project, its number and how it stands, and a press opens it inside Atril.
- A pasted task or Figma file is told apart at a glance.

## Scope boundaries

In: messages of the conversation. Out: asking any forge, Jira or Figma for a link; links in the bots' chat, in an MR's comments and in the subagents' text; other sites; a preview picture; links in code blocks.

## Constraints

- A link in a message is data: main only reads its text and looks it up in what it already has.
- A card is a button, by keyboard too; its state is said in words, not only by its colour. Both themes, colours by token.

## Prior decisions

- A link in a message never makes Atril call anywhere; its card says only what the lists already read, or its own address, say (assumed, 2026-12-26).
- An MR whose list knows it opens inside Atril; any other card opens in the browser through W1472's door (assumed, 2026-12-26).

## Task breakdown

- Main tells what each address is.
- The cards under a message.

## Verification criteria

- **W1641** When `atril:chat:links` is asked with a list of addresses, main shall answer, for each of the first 20 that is an `https:` address of one of these three kinds and in their order, one card, without making any request: `{ url, kind: 'mr', title?, project, number, state?, listed }` for a GitHub pull request (`github.com/<owner>/<repo>/pull/<n>`) or a GitLab merge request (`<host>/<group…>/<project>/-/merge_requests/<n>`, on `gitlab.com` or the host of an MR in the lists), anything after the number ignored; `{ url, kind: 'task', title?, key, state? }` for `<site>/browse/<KEY>` where the site is the connected Jira's; and `{ url, kind: 'figma', title }` for `figma.com` or `www.figma.com` at `/design/`, `/file/`, `/board/`, `/proto/` or `/slides/`, the title being the name in the address with its hyphens as spaces, «Figma» when there is none. An MR in the last lists read (the person's own, to review or followed) shall be `listed`, with its title and a state of `conflict`, `failing` (its checks), `ready` (mergeable), or none; a task in the last list read, with its title and its Jira status. Anything else shall have no card, and what is not a list of texts shall answer none.
  Proof: src/main/links.test.ts each address says what it is without asking anybody
- **W1642** Under an agent's message, once it is whole, and under a person's, the chat shall show one card per different address of W1641 in its prose (outside code), at most six, in their order: an icon, the title (or the key, or `project` and number), and below what it is and its state in words. No card and no room for it while it is not known or when there is none. The card of a `listed` MR shall open it in the MR screen; any other, in the browser through `atril:chat:open`.
  Proof: src/renderer/chat/links.test.tsx a message shows what its links are

## Approach

`src/main/links.ts`: `cardOf(url, known)` is pure (an address, the last lists and the Jira site) and `serveLinks(ipc, known)` its door. `src/renderer/chat/Links.tsx`: `webNames(text)`, beside `mediaNames` in taste (code fences out, then every `https:` address, by the same rule as `Markdown`'s bare and named links), and `Links`, which asks once per message when it is close to being seen (`useNear`, as the captures do) and draws the cards. The way into the MR screen is App's `openUrl`, through a context like `CodeLinks`.

| Considered | Why it lost |
|---|---|
| asking the forge for each link | a model's text would make Atril call out, with the person's token |
| replacing the link in the text | the sentence breaks; a card in the middle of a line moves everything |
| the page's own title and picture | a request to anywhere |

| Risk | What catches it |
|---|---|
| a host that looks like the real one | the host is compared whole; its cases are in the test |
| the lists are not read yet | the card still says what its address says |

Rollback: revert; nothing is stored.

## Checklist

- [ ] main tells what each address is · Closes: W1641
- [ ] the cards under a message · waits on box 1 · Closes: W1642
