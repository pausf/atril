# Batuta as the other pages

Targets: bots
Durable decisions: none

## The ask

> Oye en la batuta RB debería tener lo del menú abajo y los bots tb .. el diseño de toda la otra páginas sabes ?

## Reading

With the dock chosen, Batuta already has the menu and the bots below, but its own group of bots is still there, so each bot is twice, and it reaches the edges while every other section is a sheet that floats.

## Decision log

### Session 2026-12-30
- Q: which of the two groups of bots goes? → A: Batuta's; the one below is the same on every page (assumed)
- Q: pressing a bot below while in Batuta → A: its conversation opens in Batuta, as it does today with Batuta's own faces, and does not take the person to «Bots» (assumed)

## Outcomes

With the dock, Batuta is one more page: a sheet with air around it, the menu below and the bots below, once.

## Scope boundaries

In: Batuta with the dock chosen. Out: the usual look, where nothing changes; what is inside the columns; «What matters», that stays at the left of the box; the phone.

## Constraints

No function of today is lost: talking to a bot without leaving Batuta stays.

## Prior decisions

BT27 and BT28 stay whole in the usual look.

## Task breakdown

- One group of bots, that talks inside Batuta; and the sheet.

## Verification criteria

- **BT27** (amended) While Batuta is open without the dock and OpenBot answers with one bot or more, Batuta shall have its own group of bots, as it has today; with the dock it shall not, and the bots' bar (W1881) is the only one.
  Proof: src/renderer/batuta/bots.test.tsx with the dock the bots are once and talk inside batuta
- **BT39** While the dock is chosen and Batuta is on screen, pressing a bot of the bots' bar shall open its conversation as BT28 does, without leaving Batuta. Its button shall say it is pressed while it is open, and that bot shall not leave the bar meanwhile, even if others wait. Pressing it again, or Escape on it, shall close it; «Talk» in its bubble opens it and, if it is open, leaves it open. When it is closed, the focus shall go to its button, or, if it is no longer in the bar, to the bar's last button. Leaving Batuta closes it, and on any other section no button of the bar shall say it is pressed.
  Proof: src/renderer/batuta/bots.test.tsx with the dock the bots are once and talk inside batuta
  Proof: src/renderer/batuta/bots.test.tsx with the dock a bot is closed from its button
- **BT40** While the dock is chosen, Batuta shall be a sheet with the margin, border, corners and background of the other sections.
  Proof: src/renderer/batuta/bots.test.tsx with the dock batuta is a sheet like the others

## Approach

`App` keeps the bot open in Batuta (`talkTo: string | null`) and hands it to `BotCorner` (`open`) and, only with the dock, to `Batuta`, whose panel then reads and writes it instead of a state of its own: one place says which is open, so there is nothing to keep in step. It is emptied on leaving Batuta. `close` looks for the button in the group that there is. The sheet: `.batuta` leaves the exceptions of `.docked .shell > :not(…)`.

| Considered | Why it lost |
|---|---|
| Taking the person to «Bots» | It loses what BT28 gives: talking while seeing every project |
| Hiding the dock's group in Batuta | The bots would move from place to place between pages |

Risks: the threads are drawn by measured positions, and the margin moves them: seen in the real app at 1440 and 1000 px, in both themes. Rollback: revert.

## Checklist

- [x] one group of bots that talks inside Batuta, on a sheet like the others · Closes: BT27, BT39, BT40
  Evidence: src/renderer/batuta and src/renderer/dock green; driven in the app at 1440 and 1000 px, light and dark · Mutation: App.tsx 91.7% (33/36), bots.ts 99.3% (133/134), tools.ts 100.0% (0/0), Routines.tsx 100.0% (0/0), Templates.tsx 100.0% (151/151), When.tsx 100.0% (80/80), Batuta.tsx 100.0% (17/17), panel.ts 97.6% (120/123), NewBot.tsx 100.0% (88/88), BotCorner.tsx 100.0% (44/44), bot-templates.ts 100.0% (211/211); survivors justified in the allowlist
