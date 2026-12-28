# bot-new, mobile

Targets: mobile

## Outcomes

- A bot is asked for from the phone.

## Scope boundaries

- In: asking for one and seeing what is left. Out: its label once made, that is changed on the Mac.

## Constraints

- What the person wrote does not leave the Mac but to their own phone, encrypted, and to who comes in by the door of the MCP.

## Prior decisions

- The one that waits is kept by main: whoever asks for it, there is one.

## Task breakdown

- The operations and what is seen of them.

## Verification criteria

- **PH63** While there are bots or OpenBot is installed on the Mac, the row of faces shall end in «New», alone when there is nobody else, that opens BT25's dialog as a sheet from below; once asked for, OpenBot shall open on the Mac and the sheet say what is left to do there, without saying that anything was copied on the phone, and «Forget it». A bot's label shall be under its name in its conversation. `now` shall say whether one can be asked for and which one waits.
  Proof: src/renderer/phone/bot.test.tsx a bot is asked for from the phone
  Proof: src/main/phone/ops.test.ts a new bot goes through the window's door
