# Bots with a face

Queued: 2026-12-25

## The ask

«el diseño de los bots tiene que ser imagenes oficiales es decir , los bots tiene que tener avatares divertidos.. busc en internet como son los oiciales»

## The reading

Each bot in Atril wears a character instead of an initial or a line icon: in the bar, in its chat and in «Edit bot».

## Facts looked up

- OpenBot draws its bots with the public package `@norbert_bodziony/bloub`: 14 shapes, 16 faces, any colour, in two styles.
- **Flat style: MIT** (Copyright 2026 Jérémy Perret). It can ship in Atril with its notice.
- **Plush style, its images and the OpenBot face: PolyForm Noncommercial**, Synthetify Labs. Never in Atril without their written licence.
- OpenBot's local API gives a bot's id, name and routines, not its avatar. Atril cannot know which one the person chose there.
- The package draws with SolidJS; Atril is React. Only still data is needed: one path for the body and two for the eyes.

## Decision log

### Session 2026-12-25
- Q: which style? → A: flat, the only one with a free licence (assumed)
- Q: how is the same one as in OpenBot had? → A: the person picks it, or uploads an image of their own (assumed)
- Q: and a bot nobody touched? → A: a character and a colour worked out from its id, always the same (assumed)
- Q: does it move? → A: blinks at rest, looks around while working, hops when it needs you, sleeps when off; still under reduced motion (assumed)
