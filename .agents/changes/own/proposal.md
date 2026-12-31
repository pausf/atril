Targets: workspaces
Durable decisions: the two in Prior decisions below

# Atril to each one's taste

> «En ajustes que sea super personalizable que se pueda editar los mensajes que devuelve Claude por ejemplo […] para darle personalidad y que cada gente se lo pueda poner como quiera» · «Adwlante con Todo»

## Reading

One section of Settings with everything that can be changed of how Atril looks and speaks, a sample beside it that wears it at once, and looks with a name to save and share.

## Decision log

### Session 2026-12-30
- Q: are Claude's own messages rewritten? → A: no: how to speak is said to it when a work starts; what it has written is never changed (assumed)
- Q: where does the bar go? → A: «La barra tiene que estar abajo»
- Q: is the conversation a white sheet or grey? → A: «Vale no la primera de aquí me gusta»: a white sheet, with air over the bar

## Outcomes

Each person has Atril as they like it without losing anything of it, and can give their look to another.

## Scope boundaries

In: look, sections, cards, chat, tone, phrases, styles. Out: shortcuts, what Atril does alone, branch and commit style, putting the finished away; the phone.

## Constraints

Colours only as tokens. A style from outside is untrusted: only known values are read, and nothing Claude is told comes from it.

## Prior decisions

- What Claude is told in the person's name is written by the person alone: neither a style brought from outside nor another AI through MCP can set the tone, the name it calls them or their own words.
- How to speak is given in the system prompt when a work starts or comes back; Atril never rewrites a message of Claude.

## Task breakdown

- the choices, kept and worn
- how it speaks
- the styles

## Verification criteria

- **W1895** `ui.json` shall keep in `own` only the known choices that are not as Atril comes, and what the person writes in one line and cut at its length; a change shall touch only the keys it names. Settings shall have it as «To your taste», each choice worn at once; one that only the dock has shall say so in the usual look, and the sample shall have the shape Atril has now.
  Proof: src/preload/own.test.ts only what is known and changed is kept
  Proof: src/preload/own.test.ts what is written is short and in one line
  Proof: src/main/ui.test.ts what is to their taste stays key by key
  Proof: src/renderer/settings/personal.test.tsx a choice is worn at once and pressing the usual one takes it away
- **W1896** While a section is taken out, the bar shall not have it, the search shall, and the one in front shall never be missing; Work and Settings shall not be offered to take out. Where Atril opens, what is above and the order of the works shall be the chosen ones.
  Proof: src/renderer/settings/personal.test.tsx a section taken out leaves the bar and is still found
  Proof: src/renderer/settings/personal.test.tsx what is above is there only when it is wanted
  Proof: src/renderer/settings/personal.test.tsx atril opens where it was asked to
  Proof: src/renderer/settings/personal.test.tsx the works go in the order asked for
- **W1897** Where «↩» was chosen to send, ↩ alone shall send and ⇧↩ shall make a line; one that chooses in a list or ends an accent shall not send. The phrases written shall take the place of Atril's wherever a work of the person says how it goes in Work: on its card, on its row of the sidebar and in its header, in either look.
  Proof: src/renderer/settings/personal.test.tsx the phrases are said in the usual look too
  Proof: src/renderer/components/composer.test.tsx the return alone sends only when it was chosen
  Proof: src/renderer/settings/personal.test.tsx its phrases and its name are the ones written
- **W1898** When a work starts or comes back, the system shall tell Claude the tone, the name and the words chosen, in the one note it already gets, saying that they are never for code, commits, documents or messages to others; with nothing chosen, nothing.
  Proof: src/preload/own.test.ts the tone is said only when it is chosen
  Proof: src/main/agent.test.ts how to speak goes once, after the rest
  Proof: src/main/workspaces.test.ts a new or reopened work is told about lessons only with a real file
- **W1899** The system shall keep up to forty looks with a name, and one more shall not be saved and shall say so; a look, saved, copied or brought, shall have no tone nor words of the person, and wearing one shall leave theirs as they are; what is not a style shall change nothing and say so. MCP's `set_atril` shall take the choices, never what Claude is told.
  Proof: src/main/ui.test.ts up to forty looks are kept with their names
  Proof: src/renderer/settings/personal.test.tsx a style is saved, worn, taken away and gone back from
  Proof: src/renderer/settings/personal.test.tsx a style is shared without what is only of its person
  Proof: src/main/mcp/door.test.ts another ai changes the look, never what claude is told

## Approach

One table (`src/preload/own.ts`) names every choice; the first value is how Atril comes and is not stored. From it come the cleaning of `ui.json`, the marks on the page (`data-own-…`) that the styles read, the settings screen and the MCP parameter. Rejected: a setting apart for each, with its own code in five places.

Risk: a colour with poor contrast — the accents are few and fixed, checked in both sides.

## Checklist

- [x] the choices, the tone and the styles · Closes: W1895, W1896, W1897, W1898, W1899
  Evidence: own.test.ts, personal.test.tsx, ui.test.ts, agent.test.ts and tune.test.ts green; driven in the app · Mutation: App.tsx 93.2% (137/147), kinds.ts 91.7% (22/24), found.ts 99.0% (100/101), tools.ts 100.0% (0/0), qa-ask.ts 98.4% (60/61), files.ts 97.6% (41/42), QaWorks.tsx 98.1% (156/159), given.ts 100.0% (0/0), Personal.tsx 98.0% (395/403), Settings.tsx 100.0% (17/17), agent.ts 100.0% (29/29), chat.ts 100.0% (1/1), changes.ts 100.0% (8/8), notices.ts 100.0% (4/4), qa.ts 97.2% (104/107), tune.ts 100.0% (1/1), ui.ts 100.0% (73/73), workspaces.ts 100.0% (6/6), Again.tsx 100.0% (2/2), Chat.tsx 85.2% (23/27), Find.tsx 100.0% (7/7), Markdown.tsx 98.5% (67/68), Seen.tsx 100.0% (2/2), Code.tsx 100.0% (9/9), Composer.tsx 97.7% (130/133), Mentions.tsx 97.8% (91/93), Rail.tsx 100.0% (26/26), StateLabel.tsx 100.0% (19/19), Workspace.tsx 93.5% (29/31), WorkspaceList.tsx 100.0% (30/30), BotCorner.tsx 100.0% (47/47), Halves.tsx 100.0% (6/6), WorkTrees.tsx 100.0% (32/32), Works.tsx 100.0% (17/17), FlowPanel.tsx 97.9% (47/48), TestsTab.tsx 100.0% (11/11), Libretto.tsx 98.6% (68/69), mention.ts 100.0% (6/6), items.ts 100.0% (8/8), QaRun.tsx 100.0% (39/39), QaScreen.tsx 96.8% (151/156), Sample.tsx 100.0% (80/80), ui.tsx 100.0% (38/38), own.ts 100.0% (73/73); survivors justified in the allowlist
