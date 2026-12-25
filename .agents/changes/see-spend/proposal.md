# see-spend

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> mostrar abajo cuánto yo he gastado en tokens, de una forma, un diseño un poco que se entienda.

## Reading

Shown first in the local sketch.

- The strip at the bottom says what is LEFT of the 5-hour window and of the week, with when each refills, and today's tokens.
- Pressing today's tokens opens a card: today or this week, what they went on (going over the conversation, reading new
  things, writing), and per work, each opening its work.
- The money is what they would cost at API prices, said as such; it is not a bill.
- Amber at 25 % left and red at 10 %, always with the words. It extends today's footer (W20) and the cost reading (W93);
  tokens per day need the time of each message, which the transcripts carry. No Claude call.

## Decision log

### Session 2026-12-24
- Q: «today or this week»: the calendar week, the plan's week, or the last 7 days? → A: the last 7 local calendar days, today included, labelled «7 días»: it never empties on a Monday (assumed). If wrong: another first day in one line.
- Q: Which conversations count? → A: only the works Atril opened, said in the card; Claude used outside Atril is not read, though it does count in the plan's percentage (assumed). If wrong: a sweep of `~/.claude/projects`.
- Q: A work closed today? → A: its days are written to its history line, so today's figure stays (assumed). A review and a forgotten work leave no history line (W95) and their tokens go with them; the ceiling, named: a line of their own if it is ever missed (assumed).
- Q: Used or left? → A: left, as in the sketch: it is the question a person asks of it (assumed).
- Q: The table has no Claude Opus 5.6 nor Sonnet 5.6, the models in use? → A: added at their published price, with the table's date: Opus 5.6 at 4 / 20 $ per million and cache read 0.20, Sonnet 5.6 at 2 / 10 and 0.10 (assumed).
- Q: (spec-reviewer) The tutorial speaks of the bars → A: W1153 is amended with the new text.
- Q: (spec-reviewer) Two boxes by layer? → A: one box; main's days alone show nothing to anybody.
- Q: (spec-reviewer) `index.ts` has one line left → A: the two `atril:cost:*` handlers move to `serveSpend` with the new one.

## Outcomes

- The strip at the bottom says how much is left of the 5 hours and of the week, and today's tokens in the works.
- Pressing today's tokens opens a card: today or 7 days, on what they went, by work, and what they would cost loose.

## Scope boundaries

**In:** `Footer.tsx`, a new `src/renderer/Spend.tsx`, `src/main/cost.ts`, `src/main/history.ts`, `src/main/prices.ts`, a new `src/main/spend.ts`, `CostApi`, styles, texts, the tutorial's quota step if its text names the bars.
**Out:** Claude used outside Atril; a budget or a stop at a figure; alerts; a chart per day; the money anywhere but the card (W94 and W96 stand); Codex.

## Constraints

- No Claude call. No conversation text leaves `cost.ts`, only counts.
- `src/main/index.ts` stays at or under 1106 lines. Colours only as tokens; texts through `t()`.
- Nothing is told by colour alone; the card works with the keyboard.

## Prior decisions

- W93: one message counts once by id, priced message by message. This change adds its day, from the line's `timestamp`.
- Money is an equivalent at API prices, never a bill, and always said so.

## Task breakdown

- The strip and its card, with the days behind them.

## Verification criteria

- **W1516** Main shall count each message of W93 in the local calendar day of the `timestamp` of its first line, a message without a readable one in no day; and per work and day hold the tokens re-read (cache read), read new (input and cache write) and written (output), and their price, by W93's rules, over the messages whose model has one.
  Proof: src/main/spend.test.ts each message counts in its own day by what it was
- **W1517** When the window asks for the spending, main shall answer two spans, today and the last 7 local calendar days with today, each with those three counts, the price (null when no message in it has one), whether some message had none, and its works from most to least tokens, those with none left out: the live ones by id, and each closed one on its own, by the change, else the branch, of its history line. When a work is closed, its history line shall carry its days of the last 7; a line without them (from an older Atril) adds nothing.
  Proof: src/main/spend.test.ts today and the week add up the open works and the closed ones
- **W1518** While the quota is known, the footer shall show for «Ahora» (the 5 hours) and «Semana» a meter (`role="meter"`, 0 to 100) with what is left, 100 less what is used and never under 0, as «Queda {n} %», «Solo queda {n} %» at 25 or less (class `low`) and «¡Queda {n} %!» at 10 or less (class `bad`), and when it refills, as «se recarga {hoy 17:20 | mañana 09:00 | el jueves 12:00}», which at a window of 1100 px or less is only in the meter's title; the age of old data (W37) and the error with its button (W20) stay as they are.
  Proof: src/renderer/footer.test.ts the strip says what is left and when it refills
- **W1519** The footer shall show a button «Hoy {n} tokens» with today's tokens shortened to one decimal («4,2 M», «720 mil»), read on mounting and every 60 s, also while the quota shows its error, and not shown before the first answer. When pressed, a dialog «En qué se han ido los tokens» shall open above it, read again, with «Hoy» and «7 días» («Hoy» first), the total, the price as «{usd} $ si los pagaras sueltos; con tu plan ya están pagados», without it when there is none, and with «sin contar los modelos que no sé cuánto cuestan» when part had none; the three counts named «Repasar la conversación», «Leer cosas nuevas» and «Escribir», each with a sentence of what it is; the works with their tokens, the first five and «El resto» for the others; and that only Atril's works count. Escape, a press outside or the button again shall close it, Escape returning the focus to the button. With no tokens in the span it shall say «Nada todavía».
  Proof: src/renderer/footer.test.ts the card tells what the tokens went on
- **W1520** When a live work's name in the card is pressed, Atril shall open that work and close the card; a closed work, and one no longer in the sidebar, shall be plain text.
  Proof: src/renderer/footer.test.ts a work in the card opens it

- **W1521** The price table shall hold `claude-opus-5-6` (4 / 20 $, cache read 0.20) and `claude-sonnet-5-6` (2 / 10 $, cache read 0.10), with its date.
  Proof: src/main/cost.test.ts usage is totalled once per message and priced by model
- **W1153** (amended) While the footer shows the quota's error (`.foot-err`), the tutorial's quota step shall read «Abajo va tu cuota de Claude de las últimas 5 horas y 7 días. Ahora no puedo leerla: la línea dice por qué y su botón lo arregla.»; otherwise «Abajo ves cuánto te queda de Claude ahora y esta semana, y cuándo se recarga. Pulsa los tokens de hoy para ver en qué se han ido.».
  Proof: src/renderer/tutorial.test.ts the quota step says why when the quota cannot be read

## Approach

### Summary

`cost.ts` already holds one entry per message; it gains the day. `spend.ts` adds up days from the same readings and from the history, on demand. The footer swaps used bars for what is left and gains the button and its card.

### Technical context

TypeScript, React 19, vitest. `createCost` keeps byte offsets per file, so asking every minute reads only what is new. History lines are JSON; a new optional field `days` needs no migration. About nine files.

### The approach

- `cost.ts`: `messages` entries gain `day: string | null` (`YYYY-MM-DD`, local), kept from the first line of the id. `daysOf(work)` gives `Record<day, DaySpend>`, `DaySpend = { reread, fresh, written, usd: number | null, unpriced: boolean }`; `createCost` exposes `daysFor(session)`. The price of one message is one function shared with `total`.
- `history.ts`: the entry adds `days` limited to the last 7, when there are any.
- `spend.ts`: `spendOf(cost, now?)` and `serveSpend(ipcMain, cost)` for `atril:cost:spend`.
- `Spend.tsx`: button and dialog, plain `useState`; `Intl.NumberFormat(locale, { notation: 'compact' })` for the figures. `Footer` takes `works` and `onOpen`.
- At 1100 px or less the refill times go to the meter's title, so the strip stays on one line.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Reading all of `~/.claude/projects` | It would count private work outside Atril, and thousands of files. |
| A ledger file written every minute | A second truth beside the transcripts; the history line already exists at the only moment they are lost. |
| Pushing the spending from main | A minute's delay is fine; a poll is one line. |

### Risks

| Risk | What catches it |
|---|---|
| A message whose lines cross midnight counted twice | One entry per id; W1516's test. |
| The first reading of long transcripts is slow | Same queue and offsets as W93, already paid at start. |

### Validation and rollback

Tests red first; driven in the real app with seeded transcripts at 1440, 1240 and 900 px, both themes. One revert; an unknown `days` field is ignored by older versions.

### Complexity deliberately kept

None.

## Checklist

- [x] the strip says what is left and its card what the tokens went on · Closes: W1516, W1517, W1518, W1519, W1520, W1521, W1153
  Evidence: spend.test.ts, cost.test.ts, footer.test.ts and tutorial.test.ts green; driven in the real app and recorded · Mutation: Spend.tsx 99.2% (127/128, floor 80), Footer.tsx 100% (38/38), spend.ts 100% (47/47), cost.ts 94.4% (68/72), history.ts 94.4% (17/18), Tour.tsx 100% (5/5), survivors in the allowlist; prices.ts 0% (0/3), constants read at load, each broken by hand and seen red; one line of wiring in main and one in the preload, no unit test

## Review findings

One cold reviewer, 2026-12-24: every cited proof passed; 1 should-fix and 3 nits.

- A turn cut short leaves a message with no tokens and no model, and the card then said that a model was missing from the
  money. Fixed: nothing used costs nothing.
- Escape said to the palette also closed the card. Fixed: only the card's own Escape closes it.
- Neither the refill text hidden at little width nor the window's question had a test. Both have one now.
- Found, not fixed: a conversation of a closed work resumed by hand inside another work counts twice in the 7 days, because the
  history keeps the sums and not the messages. ponytail: keep the transcript's path in the history line if it is ever seen.
- The mutation run found keys other than Escape, going back to today, and hand-written history lines without a test. They have
  one. Guards that React and the browser already give are gone.
