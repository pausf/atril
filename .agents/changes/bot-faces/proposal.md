# Bots with a face

Tracker: none
Targets: bots
Queued: 2026-12-25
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

In: twelve characters, eight colours, an image of one's own, three states, and one asleep where OpenBot does not answer or is not there. Out: the plush characters, drawing one's own character, moving images, sending the face to OpenBot, faces elsewhere than on bots.

## Constraints

- Colours only as tokens in `:root`; the same in every theme, on which the white eyes read at 3:1 at least.
- The page's policy lets images in only from `data:`.
- Under reduced motion nothing moves.

## Prior decisions

- The characters are the flat ones of `@norbert_bodziony/bloub` (MIT, Copyright 2026 Jérémy Perret), worked out again as still paths from their measures, with its licence beside them. The package is not a dependency: it draws with SolidJS. Its plush and `openbot` parts are noncommercial: nothing of them comes in.
- An image of one's own is kept in `bots.json` as a `data:` address, made 128 × 128 in the window before it is sent. Ceiling: 100,000 characters each; a file each if there are ever hundreds of bots.

## Task breakdown

- the faces, chosen and kept
- an image of one's own
- how it is, on its face

## Verification criteria

- **BT12** (amended) «Editar» on a bot shall open a dialog with its face, large, and under it twelve characters and eight colours to choose from, each group a radio group, and the face shall change as they are chosen. A bot with no choice kept shall wear a character and a colour worked out from its id, the same ones always. Main shall keep the choice in `bots.json`, take only one of the twelve with one of the eight, or none, and answer an error to anything else, keeping what there was; an icon kept by an earlier Atril shall count as no choice. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot gets its face
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT15** When the person picks an image file in that dialog, the window shall crop it to a centred square of 128 × 128 and show it as the bot's face; «Guardar» shall send it as a `data:` address, and choosing a character or a colour shall leave it. If the file cannot be read as an image, then the dialog shall say so and keep the face it had. Main shall take only `image/png` or `image/webp` in base64, 100,000 characters at most.
  Proof: src/renderer/bots/edit.test.tsx a bot wears an image of its own
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT16** The face shall show how the bot is: `waits` when something waits for the person, else `busy` while a turn is queued or running, else `awake`; it shall be hidden from a screen reader, since the words beside it say the same. Where OpenBot is missing or does not let Atril in, one asleep shall be over the explanation. While reduced motion is asked for, no face shall move.
  Proof: src/renderer/bots/face.test.tsx a face says how its bot is
- **BT17** Every character shall have its own drawing and every colour its token, on which the white eyes read at 3:1 at least; the licence of the drawings shall be beside them.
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

- [ ] every bot with its face, chosen, put in or worked out, saying how it is · Closes: BT12, BT15, BT16, BT17
