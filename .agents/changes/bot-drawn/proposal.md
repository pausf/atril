# bot-drawn

Tracker: none
Targets: bots
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «el tema de los bots, de estos que vamos a crear, que se pueda subir una imagen, que puedas utilizar las imágenes que hay o que puedas generar una imagen.» (Pau, 27 Dec 2026)
> Shown the sketch of the three ways, with Claude drawing four flat faces from a phrase; then «adelante con todo».

## Reading

«Editar» on a bot offers three ways to give it a face: one of Atril's characters, a picture of the person's, or one that Claude draws from a phrase.

## Decision log

### Session 2026-12-27
- Q: who generates the picture? → A: Claude, that the person already has, drawing flat shapes; no image service, no other account, no photographs (assumed; shown in the sketch)
- Q: how does a drawing by an AI get in without bringing code? → A: Claude answers a list of shapes, not a document: ellipses and paths, each with its colour. The window paints them on a canvas and keeps a small picture, as with one's own (assumed)
- Q: which model? → A: Sonnet, only when the button is pressed, four faces in one question (assumed)
- Q: where is a picture dropped? → A: anywhere on the dialog (assumed)
- Q: can another AI ask for drawings through MCP? → A: no: what comes back is for the window to paint, and `dress_bot` already takes any picture (assumed)

After the cold reading, all (assumed):
- Q: which canvas? → A: 100 by 100, `0,0` at the top left; an ellipse by its centre; each shape over the ones before
- Q: a shape with both a path and numbers? → A: the path counts and the numbers are left behind
- Q: «Volver a intentar» with the phrase changed since? → A: asks for what the box says now
- Q: and closing the dialog meanwhile? → A: the question goes on and its answer is lost; one at a time for all of Atril, so another one asked before it ends is told that it is already drawing

## Outcomes

The person opens «Editar», chooses «Dibújalo», writes «un búho con gafas», and in a while sees four; presses one and the bot wears it; or asks for another four. Or drops a picture on the dialog. Or takes a character, as today.

## Scope boundaries

In: the three ways, dropping a picture, the drawing.

Out: realistic pictures; touching up a drawing; keeping the ones not chosen after the dialog closes; faces anywhere else than on bots; sending the face to OpenBot.

## Constraints

- One-shot questions go through `oneShot` (W1691): no tools, no MCP, the phrase on stdin.
- What is kept does not change: `{ character, colour, image? }`, the image as BT15 limits it.
- No quota is spent but on a press.

## Prior decisions

- Claude draws with shapes and never with a document (SVG, HTML): there is nothing to clean, since nothing that could run can be said (27 Dec 2026).

- «Drawing one's own character», out of scope in bot-faces, comes in as what Claude draws; there is still no editor (27 Dec 2026).
- With bots, looking spends nothing: only a message sent and a drawing asked for do (27 Dec 2026).

## Task breakdown

- The three ways, and dropping a picture.
- Main asks Claude and lets through only shapes.
- The window paints them and one is chosen.

## Verification criteria

- **BT12** (amended) «Editar» on a bot shall open a dialog with its face, large, and under it the three ways of BT19; in «Personajes», twelve characters and eight colours to choose from, each group a radio group, a button «Ponerle uno al azar» that chooses among them, and the face shall change as they are chosen. A bot with nothing kept shall wear a character and a colour worked out from its id, the same ones always, and twenty bots shall not all wear the same. What is kept is `{ character, colour, image? }` in `bots.json`: main shall take only one of the twelve with one of the eight, with or without the image of BT15, and answer an error to anything else, keeping what there was; an icon kept by an earlier Atril shall count as nothing kept. There is no way back to «nothing kept»: what is worked out is shown chosen, and saving without touching it keeps nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot gets its face
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT15** (amended) When the person picks an image file in «Tu imagen», or drops one anywhere on the dialog (text dropped on a box goes to it, as ever), the window shall crop it to a centred square of 128 × 128 and show it as the bot's face, over the character and colour, that stay kept; one dropped shall bring «Tu imagen» to the front. «Quitar la imagen», there in the three ways while the face is a picture, shall bring them back, and so shall choosing a character or a colour, none of which is marked meanwhile. A picture read after something else was chosen shall change nothing. «Guardar» shall send it as a `data:` address. If the file cannot be read as an image, then the dialog shall say so and keep the face it had. Main shall take only `image/png` or `image/webp` in base64, 100,000 characters at most. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx a bot wears an image of its own
  Proof: src/renderer/bots/edit.test.tsx an image is dropped on the dialog
  Proof: src/renderer/bots/edit.test.tsx the last thing chosen is what is worn
  Proof: src/main/bots.test.ts the face of a bot is kept
- **BT19** Under the large face, the dialog shall have three ways, one at a time: «Personajes», «Tu imagen» and «Dibújalo». It shall open on «Tu imagen» when the bot wears a picture, else on «Personajes»; going from one to another shall change neither the face nor what was written or drawn in them. Ceiling: one test holds a case per clause.
  Proof: src/renderer/bots/edit.test.tsx three ways to a face
- **BT20** With nothing but spaces in the box of the phrase, «Dibujar» shall be off and Enter shall do nothing, nor save the dialog. When the person presses it with a phrase written, or Enter in its box, main shall ask Claude once (Sonnet, W1691), the phrase on its standard input and never among its arguments, for four faces, each a list of shapes on a canvas of 100 by 100 with `0,0` at the top left: an ellipse (`x`, `y` of its centre, `rx`, `ry`) or a path (`d`), with a `fill`. Main shall refuse a phrase that is empty once trimmed, passes 200 characters or carries a NUL, and a second question while one is under way, from any bot, also when its dialog was closed. Ceiling: one test holds a case per clause.
  Proof: src/main/bots-draw.test.ts Claude is asked for four faces
- **BT21** Main shall let through only the faces whose every shape has a colour `#rrggbb` and either four finite numbers between −100 and 200, the two radii over 0, or a path of 2,000 characters at most made of path letters and numbers, that counts alone when both come; with 1 to 60 shapes; and nothing else of what came, four at most. If none is left, or Claude fails, does not answer in 120 s or is not on this Mac, then the answer shall be an error in words; with it, and with a refusal of BT20, «Volver a intentar» shall ask for the phrase that is in the box. Ceiling: one test holds a case per clause.
  Proof: src/main/bots-draw.test.ts only shapes come through
  Proof: src/main/bots-draw.test.ts a drawing that fails says why
- **BT22** While Claude draws, «Dibújalo» shall say so and its button shall be off, with the focus in the box of the phrase; then it shall show the faces painted by the window, each shape over the ones before, as pictures of 128 × 128, in a radio group, and choosing one shall make it the bot's face (BT15), the button saying «Otras cuatro» until the phrase changes. New ones shall take the place of those before, and the face chosen shall stay. If it fails, it shall say why, keeping what was drawn. Nothing shall be asked by opening the dialog, by changing the way or by writing. Ceiling: one test holds a case per clause; that the faces are good to look at is not checked.
  Proof: src/renderer/bots/edit.test.tsx Claude draws a face
  Proof: src/renderer/bots/crop.test.ts shapes are painted in order

## Approach

Durable decisions as above. `src/main/bots-draw.ts`: `createDrawer({ run })` in the shape of `createRefiner`, with `claudeFailure`. `startBots` already has `run`: it serves `atril:bots:draw`; `src/main/index.ts` does not change. The types `Shape` and `DrawnFaces` live in `src/preload/bot-faces.ts`. The window: `paint(shapes)` beside `crop`, on the same canvas; `src/renderer/bots/DrawFace.tsx` holds the third way, always mounted and hidden so that it keeps what was drawn. `EditBot` gets the switch (`.seg`) and the drop.

Alternatives: an SVG cleaned with a list of allowed tags (a cleaner is a thing to get wrong); an image service (another account and another bill); Haiku (cheaper, and worse with coordinates; one word to change).

Risks: the faces may be ugly: only a real Claude tells, and it is declared as not checked. Rollback: revert; a face kept is a picture like any other.

## Checklist

- [x] the three ways, dropping a picture, and Claude drawing four of which one is worn · Closes: BT12, BT15, BT19, BT20, BT21, BT22
  Evidence: bots-draw.test and draw.test green, seen red first; driven in the real app with stand-ins of OpenBot and Claude · Mutation: bots-draw.ts 96.4% (163/169), bots.ts 100.0% (4/4), tools.ts 100.0% (0/0), DrawFace.tsx 98.6% (72/73), EditBot.tsx 98.7% (78/79), crop.ts 100.0% (18/18); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reviewer ran every proof, all green, and found four faults, fixed: the dialog swallowed any drop, text included; nothing proved that main serves the drawing; a picture slow to read replaced what was chosen after it; the character under a picture showed as chosen, and pressing it did nothing. A question of the reviewer was a fifth: the button pressed went off and the focus left the dialog.
