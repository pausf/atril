# The baton over the box

Targets: workspaces
Durable decisions: none

## The ask

«Que encima del escribir al agente se vea la batuta» · «Las líneas de la batuta en Desktop que sea como lo has hecho en la web» · «La batuta se mueva en la dirección sabes ?» · «Que los mensajes del bocadillo no se muevan. Ahora mismo están siguiendo la línea y es un poco difícil de leer.»

## Decision log

### Session 2026-12-30
- Q: where does it point when nobody is written to? → A: at the project the box would write to, which is always one unless it is all of them: then, up (assumed)
- Q: does it move when a message leaves? → A: it points at who gets it and beats once (assumed)

- Q: and when it is for all of them? → A: «Cuando vas avisar a todos los agentes vamos hacer una animación chula ya que la batuta no puede señalar a todos» · «Que hagas como un movimiento de los oesquetradores de música de verdad es decir lo dirdctoriess con su batuta»

## Outcomes

In Batuta, over the box, a baton in a disc from which every thread leaves, dotted; it turns to whom the person writes to. What one agent tells another can be read without following it with the eyes.

## Scope boundaries

In: the desktop. Out: the phone, and ten projects at once.

## Constraints

Only `transform` and `opacity` move, but for the dots of a line, as before.

## Prior decisions

Everything else of Batuta stays as it was (the person, 30 Dec).

## Task breakdown

- the baton and its threads
- the message that stays still

## Verification criteria

- **W1874** Over Batuta's box, in its middle, a baton shall stand in a disc, drawn with the threads (W1817) and hidden from a screen reader, turned to the foot of the column of the project the box writes to; straight up when that is none, several or one with no thread. While a message runs to one project it shall be turned to that one and beat once, and then go back; to several, on screen or not, it shall conduct a bar of four (down, left, right, up) with its tip drawing it, and the dots shall leave with the last beat. It shall follow the last message to leave and the window's size, and turn at once and not beat for who prefers less motion. One test holds a case per clause.
  Proof: src/renderer/batuta/threads.test.tsx the baton points at whom it is written to
- **W1817** (amended) From the baton (W1874) a dotted thread shall go to the foot of each project's column that is on screen, brighter to those chosen, and on from there to each small card (W1844) in sight and from each to what is over the first of them; with no card, straight to it; and in a column scrolled past that, to the column's top. Those of a project shall have the colour of a failure if one of its works has stopped so, else of a question, else of a permission; when a message leaves, a dot shall run along the thread of each on screen that gets it, once. They shall be hidden from a screen reader, take no press, follow the columns as they scroll or resize, and stand still for who prefers less motion. Ceiling: jsdom has no layout; the paths are proved from given boxes and the look by the photos.
  Proof: src/renderer/batuta/threads.test.tsx a thread goes to each project
  Proof: src/renderer/batuta/threads.test.tsx a dot runs once to each that gets it
  Proof: src/renderer/batuta/threads.test.tsx with less motion nothing runs
  Proof: src/renderer/batuta/threads.test.tsx a thread goes on to each small card
  Proof: src/renderer/batuta/threads.test.tsx what a project gains is watched too
- **W1847** (amended) The dotted line shall go between the sides of the two cards that face each other; in one column, over the two when they are side by side, and otherwise out by the right, along the gap and back; and past other columns, by the gaps between them and over their names, so that it crosses no words. Of a card that its column cuts, it shall go to the part in sight; with one of the two out of sight there shall be no line. It shall draw itself from who tells to who is told, and fade when it goes; its dots shall run towards who is told, and in its middle, over the cards, what is told shall stand still until the line goes, but between two of one project, whose card already says it, and several between the same two one under the other, each in its place: short and with no word cut: the `brief` of who tells it, else the text; whole up to 56 characters, else its first sentences that fit and have 15 or more, else its first words and «…». It shall be hidden from a screen reader, which reads the text in the card, and stand still, with nothing over it, for who prefers less motion. Ceiling: jsdom has no layout; the paths are proved from given boxes and the look by the photos.
  Proof: src/renderer/batuta/talks.test.tsx a dashed line goes from one to the other
  Proof: src/renderer/batuta/talks.test.tsx what goes along the line is short and whole
  Proof: src/renderer/batuta/talks.test.tsx what two tell each other stands one under the other, and none moves
  Proof: src/main/mcp/tools.test.ts another ai writes to a subagent

## Approach

The disc is an empty box in the footer, so it has its room; `Threads` measures it like it did the form and draws the baton in the same picture. The angle is `atan2` to the foot it already knows.

| Considered | Why it lost |
|---|---|
| a component of its own in the footer | it would need the threads' measures passed up and down |

## Checklist

- [x] the baton over the box, with dotted threads · Closes: W1874, W1817
  Evidence: threads.test.tsx, touch.test.tsx and talks.test.tsx red first, now green; driven in the real app on video · Mutation: Threads.tsx 93.9% (153/163); survivors justified in the allowlist
- [x] what is told stands still · Closes: W1847
  Evidence: threads.test.tsx, touch.test.tsx and talks.test.tsx red first, now green; driven in the real app on video · Mutation: Threads.tsx 93.9% (153/163); survivors justified in the allowlist
