# Bots with a face

Tracker: none
Targets: bots
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> el diseño de los bots tiene que ser imagenes oficiales es decir , los bots tiene que tener avatares divertidos.. busc en internet como son los oiciales

## Decision log

### Session 2026-12-25
- Q: the official ones, or drawn for Atril? → A: «o o avatares usa lo de openbot». The flat ones, MIT; the plush ones and OpenBot's own face are PolyForm Noncommercial and stay out
- Q: which one does a bot wear in OpenBot? → A: its local API does not tell, so it is chosen in Atril (assumed)
- Q: a bot nobody touched? → A: a character and a colour worked out from its id, always the same (assumed)
- Q: the icons of BT12, in Atril since today? → A: they go; a bot that had one gets its character (assumed)
- Q: the person wants the one it wears in OpenBot? → A: they put in an image of their own (assumed)

## Outcomes

Each bot in Atril is somebody: a character with a colour, in the sidebar, in the list, at the head of its conversation and in «Editar». It shows how the bot is without reading: blinking when free, looking around while it works, hopping when it needs the person.

## Scope boundaries

In: twelve characters, eight colours, an image of one's own, three states, and one asleep where OpenBot is missing, off or does not answer. Out: the plush characters, drawing one's own character, moving images, sending the face to OpenBot, faces elsewhere than on bots.

## Constraints

- Colours only as tokens in `:root`; the same in every theme, on which the white eyes read at 3:1 at least.
- The page's policy lets images in only from `data:`.
- Under reduced motion nothing moves.
- The eight colours are Atril's (the package has its own, some too light for white eyes): blue #3b82e0, orange #d9741a, green #1f9d63, pink #d646a5, violet #8b5cf6, red #e0483f, teal #16958a, brown #8b5e3c.

## Prior decisions

- The characters are the flat ones of `@norbert_bodziony/bloub` (MIT, Copyright 2026 Jérémy Perret), worked out again as still paths from their measures, with its licence beside them. The package is not a dependency: it draws with SolidJS. Its plush and `openbot` parts are noncommercial: nothing of them comes in.
- An image of one's own is kept in `bots.json` as a `data:` address, made 128 × 128 in the window before it is sent. Ceiling: 100,000 characters each; a file each if there are ever hundreds of bots.

## Task breakdown

- the faces, chosen and kept
- an image of one's own
- how it is, on its face

## Verification criteria

- **BT12** (amended) «Editar» on a bot shall open a dialog with its face, large, and under it twelve characters and eight colours to choose from, each group a radio group, a button «Ponerle uno al azar» that chooses among them, and the face shall change as they are chosen. A bot with nothing kept shall wear a character and a colour worked out from its id, the same ones always, and twenty bots shall not all wear the same. What is kept is `{ character, colour, image? }` in `bots.json`: main shall take only one of the twelve with one of the eight, with or without the image of BT15, and answer an error to anything else, keeping what there was; an icon kept by an earlier Atril shall count as nothing kept. There is no way back to «nothing kept»: what is worked out is shown chosen, and saving without touching it keeps nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot gets its face
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT15** When the person picks an image file in that dialog, the window shall crop it to a centred square of 128 × 128 and show it as the bot's face, over the character and colour, that stay kept; «Quitar la imagen» shall bring them back, and so shall choosing a character or a colour. «Guardar» shall send it as a `data:` address. If the file cannot be read as an image, then the dialog shall say so and keep the face it had. Main shall take only `image/png` or `image/webp` in base64, 100,000 characters at most. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot wears an image of its own
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT16** The face shall show how the bot is: `waits` when something waits for the person, else `busy` while a turn is queued or running, else `awake`, with its own eyes in each and its own movement: a blink while `awake`, eyes that look around while `busy`, a hop of the whole face while `waits`. An image shall hop as a face does and show nothing else. It shall be hidden from a screen reader, since the words beside it say the same. Where OpenBot is missing, off or does not answer, a cloud in grey shall sleep over the explanation. While reduced motion is asked for, nothing of it shall move. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/face.test.tsx a face says how its bot is
  Proof: src/renderer/bots/face.test.tsx nobody home sleeps
- **BT17** Every character shall have its own drawing and every colour its token (`--face-blue`, `orange`, `green`, `pink`, `violet`, `red`, `teal`, `brown`), on which the white eyes read at 3:1 at least; the licence of the drawings shall be beside them. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/face.test.tsx the characters are told apart

## Approach

### Summary
`src/preload/bot-faces.ts` takes the place of `bot-icons.ts`: the names, the type, `faceOf(id)` and `isFace(raw)`, shared by main and window. `BotFace.tsx` draws. `Bot.icon` becomes `Bot.face`, always present.

### Technical context
React 19, plain CSS, vitest. Blast radius: `src/main/bots.ts`, `src/main/index.ts` (one channel's name), `src/preload/{api,index}.ts`, `src/renderer/bots/*`, `mockApi.ts`, `styles.css`, the Spanish texts.

### The approach
`bot-shapes.json` holds, for each character, one path in a 100 × 100 box, the width of its rounded stroke and how far down its eyes sit; and for each state, its two eyes (place, turn, size). Colour comes from `var(--face-<name>)`. The movement is CSS on the eyes and the whole. `shrink(file)` in the window: `createImageBitmap`, a 128 canvas, `toDataURL('image/webp')`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| The package itself | Brings SolidJS and an engine for a still drawing |
| Twelve characters of our own | Drawn and set aside: he prefers OpenBot's |
| Keeping the icons beside the characters | Two ways to look like something; he asked for characters |
| Keeping the image as a file | One more path to guard for what fits in 20 KB |

### Risks

| Risk | What catches it |
|---|---|
| A hostile image | Drawn again on a canvas; main takes two types in base64; the policy lets no address out |
| Movement that tires | Only small, slow, and none under reduced motion |

### Validation and rollback
`pnpm check`, mutation of the changed files, and the real app against the stand-in OpenBot. One revert; a `faces` key an older Atril ignores.

### Complexity deliberately kept
None.

## Checklist

- [x] every bot with its character and colour, chosen or worked out · Closes: BT12, BT17
  Evidence: typecheck, lint, both test projects and the anchors green; driven in the real app at 1240 and 900 px, both themes, and recorded · Mutation: bots.ts 100.0% (29/29), bot-faces.ts 100.0% (41/41), BotFace.tsx 100.0% (32/32), Bots.tsx 100.0% (13/13), EditBot.tsx 98.9% (92/93), crop.ts 100.0% (9/9); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] how it is, on its face · waits on box 1 · Closes: BT16
  Evidence: typecheck, lint, both test projects and the anchors green; driven in the real app at 1240 and 900 px, both themes, and recorded · Mutation: bots.ts 100.0% (29/29), bot-faces.ts 100.0% (41/41), BotFace.tsx 100.0% (32/32), Bots.tsx 100.0% (13/13), EditBot.tsx 98.9% (92/93), crop.ts 100.0% (9/9); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] an image of one's own · waits on box 1 · Closes: BT15
  Evidence: typecheck, lint, both test projects and the anchors green; driven in the real app at 1240 and 900 px, both themes, and recorded · Mutation: bots.ts 100.0% (29/29), bot-faces.ts 100.0% (41/41), BotFace.tsx 100.0% (32/32), Bots.tsx 100.0% (13/13), EditBot.tsx 98.9% (92/93), crop.ts 100.0% (9/9); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reader ran the six proofs (green) and found two nits, both fixed: the two pickers did not answer to the arrows (now native radios), and the user map still said «icon».
