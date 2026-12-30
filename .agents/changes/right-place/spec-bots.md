# Bots that stay

Targets: bots

## Outcomes

- One answer that fails does not take the other bots off the screen.

## Scope boundaries

In: what each look asks bot by bot. Out: OpenBot closed or away, that goes on saying so.

## Constraints

- No more requests than today.

## Prior decisions

- **Only the list of bots decides who there is**, 2026-12-30.

## Task breakdown

- each bot by itself

## Verification criteria

- **BT32** If what a bot waits for, or what came of a message to it, cannot be read in a look, then that bot shall keep what was known of it, the others shall be read as always, and the next look shall ask again; one never read well is listed as waiting for nothing. If what a look found cannot be written, it shall be shown and told all the same, once. When the list of bots or Atril's own record of them cannot be read, or OpenBot is away, it goes on as BT1 and BT4 say. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts one answer that fails hides no bot
  Proof: src/main/bots.test.ts a write that fails in a look hides no bot and loses no notice
