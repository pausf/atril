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

- Q: (spec-reviewer) one with `/files` after the number? → A: the same MR and one card: its `url` is cut at the number, as the lists have it (assumed)
- Q: (spec-reviewer) which GitLab hosts? → A: `gitlab.com` and the connected one, which does not wait for the lists (assumed)
- Q: (spec-reviewer) a card drawn before the lists are read? → A: asked again when they are (assumed)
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

- **W1641** When `atril:chat:links` is asked with a list of addresses, main shall answer, without making any request, `{ url, kind, ref, title?, state?, tone?, here? }` for the first six different ones that are `https:` and of one of these kinds, in their order. `mr`: a GitHub pull request, `github.com/<owner>/<repo>/pull/<n>`, or a GitLab merge request, `<host>/<group…>/<project>/-/merge_requests/<n>`, the host being `gitlab.com` or the connected GitLab's; its `url` is the address up to the number, whatever comes after, or the list's own, capitals apart, when it is in one; and its `ref` is `<project>#<n>` or `<project>!<n>`. `task`: `<site>/browse/<KEY>`, the site being the connected Jira's; its `url` is the address up to the key, and its `ref`, the key. `figma`: `figma.com` or `www.figma.com` at `/design/`, `/file/`, `/board/`, `/proto/` or `/slides/`; its `url` is the address as it is, its `ref` is «Figma» and its title the name in it with its hyphens as spaces, none when it has none. An MR in the last lists read (the person's own, to review or followed) shall have its title, `here`, and its state in the person's language: in conflict, else its checks fail, else ready to merge, else none; a task in the last list read, its title and its Jira status. Anything else shall have no card, and what is not a list of texts shall answer none. An address counts by its whole origin.
  Proof: src/main/links.test.ts each address says what it is without asking anybody
- **W1642** Under an agent's message, once it is whole, and under a person's, the chat shall show the cards W1641 answers for the links that its text draws (W1472), those in code left out: an icon, the title, or the `ref` when it has none, and below, the `ref` beside a title, and its state in words. There shall be no card and no room for it while it is not known, when there is none, or if it cannot be asked. It shall be asked again when the lists of MRs or of tasks are read again. The card of one that is `here` shall open it in the MR screen; any other, in the browser through `atril:chat:open`.
  Proof: src/renderer/chat/links.test.tsx a message shows what its links are
- **W52** (amended) Main shall open in the browser only a link it returned from a create or that is in its latest MR listing — a link from an earlier listing no longer counts — and clone only into the folder its own picker returned last; anything else from the window shall be ignored. It shall also open, only on the press of a link of the conversation (W1472) or of its card (W1642), an address whose parsed protocol is `http:` or `https:`.
  Proof: src/main/forge/guards.test.ts only links and folders main handed out are accepted
  Proof: src/main/chat.test.ts a link of the conversation opens only over http

## Approach

`src/main/links.ts`: `cardsOf(urls, known)` is pure (addresses, the last lists, the two sites) and `serveLinks(ipc, known)` its door. `linksIn(text)` in `Markdown.tsx` walks what it draws and takes its links, so that a card and a link never disagree. `src/renderer/chat/Links.tsx` asks once per message and draws the cards with the look of the changed files' (W1498). The lists and the way into the MR screen (App's `openUrl`) reach it through a context, like `CodeLinks`.

| Considered | Why it lost |
|---|---|
| asking the forge for each link | a model's text would make Atril call out, with the person's token |
| replacing the link in the text | the sentence breaks; a card in the middle of a line moves everything |
| the page's own title and picture | a request to anywhere |

| Risk | What catches it |
|---|---|
| a host that looks like the real one | the host is compared whole; its cases are in the test |
| the lists are not read yet | the card says what its address says, and is asked again when they are |

Rollback: revert; nothing is stored.

## Checklist

- [x] a message shows what its links are · Closes: W1641, W1642
  Evidence: pnpm check green (1147 + 495); both proofs red first, then green; driven in the real app at 1240 and 900, light and dark · Mutation: Links.tsx 100.0% (36/36), links.ts 99.4% (162/163), App.tsx 85.7% (6/7), Chat.tsx 100.0% (4/4), Markdown.tsx 100.0% (14/14); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

Cold review, 2026-12-26: every proof passed; five findings and a question.

- should-fix · rare · sticks: an address with other capitals was another MR, with no title and in the browser. Fixed: they are compared without them, and it opens by the list's own address.
- nit · sometimes · self-heals: a task's card kept its old state until the MRs were read. Fixed: the list of tasks counts too.
- nit · rare · sticks: nothing tested that an arriving message has no card. Fixed.
- nit · rare · sticks: nothing tested the App's side of asking again. Fixed; what main hands over in `index.ts` has no test, as the rest of that file.
- nit · always · sticks: box 1 did nothing by itself. Fixed: one box.
- Question: the focus after opening an MR from a card is on the page, as from a notice or the palette: it was so before, and is left for its own change.
