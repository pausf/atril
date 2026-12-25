# automations

Targets: automations

## Verification criteria

- **AU18** Where there are bots, the form of a check (`repo` or `stuck`) shall offer «Avisar a un bot», none to begin with, and, with one, what to ask it, 1 to 2000 characters, required; main shall keep both with the automation and refuse them in an `ask`. Naming a bot, changing it or what is asked shall leave the automation off, and its label shall be «Usa el plan de tu bot» instead of «Gratis»; one whose bot is gone shall go on checking and say so in the run that would have told it. Its run shall offer «Ver al bot», which opens the conversation. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a bot is named with what it is asked
  Proof: src/renderer/automations/automations.test.tsx an automation names a bot
